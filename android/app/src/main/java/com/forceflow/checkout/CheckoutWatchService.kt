package com.forceflow.checkout

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.location.Location
import android.net.ConnectivityManager
import android.net.Network
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.forceflow.R
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.tasks.CancellationTokenSource
import java.lang.ref.WeakReference

/**
 * Auto check-out from the phone (app 7.5.0). Runs only while a check-in is
 * open, as a foreground service with a notification ("Visit in progress at
 * <store>"). It is started from the check-in screen while the app is open, so
 * the normal "while using the app" location permission is enough.
 *
 *   on_leaving (store visit, activity): a fused-location reading every
 *     reading_minutes; see Watch.onReading for the rule. Before checking out it
 *     asks "Still at <place>?" (notification with I'm still here / Check out
 *     now, and a popup when the app is open), ringing the loud bell when the
 *     rule says loud_bell.
 *   at_end (promoter shift, RSM day): no readings during the day; an alarm at
 *     end_time takes one reading.
 *
 * An auto check-out is sent at once, or kept (encrypted, CheckoutStore) and
 * sent when the network is back, with its original elapsed time. A manual
 * check-out stops the watch; when nothing is left the service stops.
 *
 * The question, the answers and the sending are in CheckoutActions, which
 * also works when the phone has stopped this service.
 */
class CheckoutWatchService : Service() {
  private lateinit var fused: FusedLocationProviderClient
  private val main = Handler(Looper.getMainLooper())
  private var requestedIntervalMs = 0L
  private var flushing = false
  private var networkCallback: ConnectivityManager.NetworkCallback? = null

  private val locationCallback =
    object : LocationCallback() {
      override fun onLocationResult(result: LocationResult) {
        result.locations.forEach(::onFix)
      }
    }

  private val retryFlush = Runnable { flush() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = WeakReference(this)
    fused = LocationServices.getFusedLocationProviderClient(this)
    createChannels(this)
    registerNetworkCallback()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (!enterForeground()) {
      stopSelf()
      return START_NOT_STICKY
    }
    when (intent?.action) {
      ACTION_AT_END -> atEnd()
      ACTION_ANSWER_DUE -> {
        CheckoutActions.answersDue(this)
        sync()
      }
      else -> sync()
    }
    return START_STICKY
  }

  override fun onDestroy() {
    running = false
    if (instance?.get() === this) instance = null
    fused.removeLocationUpdates(locationCallback)
    main.removeCallbacksAndMessages(null)
    networkCallback?.let {
      try {
        getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(it)
      } catch (_: Exception) {}
    }
    super.onDestroy()
  }

  private fun enterForeground(): Boolean =
    try {
      ServiceCompat.startForeground(
        this,
        NOTIFICATION_ID,
        watchNotification(CheckoutStore.load(this)),
        ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION,
      )
      running = true
      true
    } catch (_: Exception) {
      // No location permission (Android 14 refuses a location service then).
      false
    }

  // ── what to watch ─────────────────────────────────────────────────────────

  /** Something changed in the saved state (an answer, a stop): follow it. */
  fun refresh() = sync()

  /** Re-reads the open check-ins and sets up readings and alarms for them. */
  private fun sync() {
    val boot = bootCount(this)
    val state = CheckoutStore.update(this) { s -> s.watches.removeAll { it.bootCount != boot } }
    if (state.watches.isEmpty() && state.queue.isEmpty()) {
      stopWatching()
      return
    }
    notificationManager().notify(NOTIFICATION_ID, watchNotification(state))

    val interval =
      state.watches.filter { it.mode == Watch.MODE_ON_LEAVING }
        .minOfOrNull { it.readingIntervalMs } ?: 0L
    if (interval != requestedIntervalMs) {
      fused.removeLocationUpdates(locationCallback)
      requestedIntervalMs = 0L
      if (interval > 0) requestReadings(interval)
    }

    main.removeCallbacks(atEndCheck)
    val nextEnd =
      state.watches.filter { it.mode == Watch.MODE_AT_END }.mapNotNull { w ->
        w.endElapsedMs?.also { scheduleAlarm(this, w) }
      }.minOrNull()
    if (nextEnd != null) {
      // Also a timer, in case the alarm is late; whichever comes first acts.
      main.postDelayed(atEndCheck, (nextEnd - SystemClock.elapsedRealtime()).coerceAtLeast(0))
    }

    // "Still there?" waiting for an answer: the same alarm + timer for its deadline.
    main.removeCallbacks(answerCheck)
    val nextAnswer =
      state.watches.mapNotNull { w -> w.answerDeadlineMs?.also { scheduleAnswerAlarm(this, w) } }.minOrNull()
    if (nextAnswer != null) {
      main.postDelayed(answerCheck, (nextAnswer - SystemClock.elapsedRealtime()).coerceAtLeast(0))
    }

    if (state.queue.isNotEmpty()) flush()
  }

  private val atEndCheck = Runnable { atEnd() }
  private val answerCheck = Runnable {
    CheckoutActions.answersDue(this)
    sync()
  }

  private fun requestReadings(intervalMs: Long) {
    val request =
      LocationRequest.create()
        .setPriority(LocationRequest.PRIORITY_HIGH_ACCURACY)
        .setInterval(intervalMs)
        .setFastestInterval(intervalMs)
    try {
      fused.requestLocationUpdates(request, locationCallback, Looper.getMainLooper())
      requestedIntervalMs = intervalMs
    } catch (_: SecurityException) {
      // Permission withdrawn: nothing to read. The server closes it as before.
    }
  }

  private fun stopWatching() {
    fused.removeLocationUpdates(locationCallback)
    requestedIntervalMs = 0L
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  // ── rule A: on_leaving ────────────────────────────────────────────────────

  private fun onFix(location: Location) {
    val reading = location.toReading()
    lastReading = reading
    val asked = mutableListOf<Watch>()
    val back = mutableListOf<Watch>()
    val left = mutableListOf<Pair<Watch, Watch.Verdict.Leave>>()
    CheckoutStore.update(this) { s ->
      s.watches.forEach { w ->
        when (val verdict = w.onReading(reading)) {
          is Watch.Verdict.Ask -> asked.add(w)
          is Watch.Verdict.Back -> back.add(w)
          is Watch.Verdict.Leave -> left.add(w to verdict)
          else -> Unit
        }
      }
      left.forEach { (w, v) -> CheckoutActions.leave(s, w, v) }
    }
    asked.forEach { CheckoutActions.ask(this, it) }
    back.forEach { CheckoutActions.withdrawQuestion(this, it) }
    left.forEach { (w, v) -> CheckoutActions.afterLeave(this, w, v) }
    if (asked.isNotEmpty() || back.isNotEmpty() || left.isNotEmpty()) sync()
  }

  /** I'm still here / Check out now while the service runs (see CheckoutActions.answer). */
  fun answer(action: String, kind: String, id: String, done: (CheckoutActions.Answer) -> Unit) =
    CheckoutActions.answer(this, action, kind, id, lastReading, done)

  private var lastReading: Reading? = null

  // ── rule B: at_end ────────────────────────────────────────────────────────

  private fun atEnd() {
    val now = SystemClock.elapsedRealtime()
    val due =
      CheckoutStore.load(this).watches.filter {
        it.mode == Watch.MODE_AT_END && (it.endElapsedMs ?: Long.MAX_VALUE) <= now + 60_000
      }
    if (due.isEmpty()) {
      sync()
      return
    }
    oneReading { reading ->
      CheckoutStore.update(this) { s ->
        due.forEach { w ->
          val open = s.watches.firstOrNull { it.kind == w.kind && it.id == w.id } ?: return@forEach
          s.watches.remove(open)
          // No reading at all: nothing to send; the server closes it at the end as before.
          if (reading != null) {
            s.queue.add(
              CheckoutActions.queueItem(
                open, CheckoutActions.ENDPOINT_CHECK_OUT,
                open.payload(Watch.REASON_END, reading, open.distanceFromCentre(reading)),
              ),
            )
          }
        }
      }
      due.forEach { cancelAlarm(this, it) }
      sync()
    }
  }

  /** One fresh fix (up to a minute), else the phone's last fix from the past 15 minutes. */
  private fun oneReading(done: (Reading?) -> Unit) {
    var finished = false
    val cancel = CancellationTokenSource()
    fun finish(location: Location?) {
      if (finished) return
      finished = true
      main.removeCallbacks(timeout)
      if (location != null) {
        done(location.toReading())
        return
      }
      try {
        fused.lastLocation
          .addOnSuccessListener { last ->
            val fresh =
              last != null &&
                SystemClock.elapsedRealtime() - last.elapsedRealtimeNanos / 1_000_000 <= 15 * 60_000
            done(if (fresh) last!!.toReading() else null)
          }
          .addOnFailureListener { done(null) }
      } catch (_: SecurityException) {
        done(null)
      }
    }
    timeout = Runnable {
      cancel.cancel()
      finish(null)
    }
    main.postDelayed(timeout, 60_000)
    try {
      fused.getCurrentLocation(LocationRequest.PRIORITY_HIGH_ACCURACY, cancel.token)
        .addOnSuccessListener { finish(it) }
        .addOnFailureListener { finish(null) }
    } catch (_: SecurityException) {
      finish(null)
    }
  }

  private var timeout = Runnable {}

  // ── sending ───────────────────────────────────────────────────────────────

  /** Sends what is waiting (CheckoutActions.sendQueue); retries in 5 minutes on a network error. */
  private fun flush() {
    if (flushing) return
    flushing = true
    main.removeCallbacks(retryFlush)
    CheckoutActions.sendInBackground(this) { result ->
      flushing = false
      if (instance?.get() !== this) return@sendInBackground
      val state = CheckoutStore.load(this)
      when {
        state.watches.isEmpty() && state.queue.isEmpty() -> stopWatching()
        else -> {
          if (result.closedElsewhere.isNotEmpty()) sync()
          notificationManager().notify(NOTIFICATION_ID, watchNotification(state))
          if (result.retryLater) main.postDelayed(retryFlush, RETRY_MS)
        }
      }
    }
  }

  private fun registerNetworkCallback() {
    val callback =
      object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
          main.post { if (CheckoutStore.load(this@CheckoutWatchService).queue.isNotEmpty()) flush() }
        }
      }
    try {
      getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(callback)
      networkCallback = callback
    } catch (_: Exception) {}
  }

  // ── notification ──────────────────────────────────────────────────────────

  private fun notificationManager() = getSystemService(NotificationManager::class.java)

  private fun watchNotification(state: CheckoutStore.State): Notification {
    val first = state.watches.firstOrNull()
    val (title, text) =
      when {
        first == null ->
          "Check-out waiting for the network" to "It will be sent when you are back online."
        else -> {
          val title =
            when (first.kind) {
              "store_visit" -> if (first.label.isNotEmpty()) "Visit in progress at ${first.label}" else "Visit in progress"
              "activity" -> if (first.label.isNotEmpty()) "Activity in progress: ${first.label}" else "Activity in progress"
              "promoter_shift" -> if (first.label.isNotEmpty()) "Shift in progress at ${first.label}" else "Shift in progress"
              else -> "Day attendance in progress"
            }
          val more = if (state.watches.size > 1) " (+${state.watches.size - 1} more)" else ""
          val text =
            if (first.mode == Watch.MODE_ON_LEAVING) {
              "Check out when you leave. If you forget, the app checks you out after you leave."
            } else {
              "Check out before you leave. If you forget, the app checks you out at the end of the day."
            }
          title + more to text
        }
      }
    return NotificationCompat.Builder(this, CHANNEL_WATCH)
      .setSmallIcon(R.drawable.ic_notification)
      .setContentTitle(title)
      .setContentText(text)
      .setStyle(NotificationCompat.BigTextStyle().bigText(text))
      // A tap opens the check-out of that check-in (only the app, while waiting to send).
      .setContentIntent(
        if (first != null) CheckoutActions.checkoutTapIntent(this, first)
        else CheckoutActions.openAppIntent(this),
      )
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .build()
  }

  companion object {
    const val ACTION_SYNC = "com.forceflow.checkout.SYNC"
    const val ACTION_AT_END = "com.forceflow.checkout.AT_END"
    private const val CHANNEL_WATCH = CheckoutActions.CHANNEL_WATCH
    private const val CHANNEL_DONE = CheckoutActions.CHANNEL_DONE
    private const val CHANNEL_ASK = CheckoutActions.CHANNEL_ASK
    const val ACTION_ANSWER_DUE = "com.forceflow.checkout.ANSWER_DUE"
    const val ACTION_STILL_HERE = "com.forceflow.checkout.STILL_HERE"
    const val ACTION_CHECK_OUT_NOW = "com.forceflow.checkout.CHECK_OUT_NOW"
    const val EXTRA_KIND = "kind"
    const val EXTRA_ID = "id"
    private const val NOTIFICATION_ID = 47_110
    private const val RETRY_MS = 5 * 60_000L

    @Volatile var running = false

    /** Set by CheckoutWatchModule: tells the app an auto check-out went through. */
    @Volatile var onCheckedOut: ((kind: String, id: String) -> Unit)? = null

    /** Set by CheckoutWatchModule: a "Still there?" question opened (true) or closed (false). */
    @Volatile
    var onQuestion: ((kind: String, id: String, label: String, answerMinutes: Int, open: Boolean) -> Unit)? = null

    /** The running service, for the notification buttons and the app's popup. */
    @Volatile var instance: WeakReference<CheckoutWatchService>? = null

    /** The still_here method next to auto_check_out (same module on the server). */
    fun stillHereUrl(checkOutUrl: String): String =
      checkOutUrl.substringBeforeLast('.') + "." + CheckoutActions.ENDPOINT_STILL_HERE

    fun bootCount(context: Context): Int =
      Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, 0)

    /** Starts (or refreshes) the service. Call while the app is open. */
    fun sync(context: Context): Boolean =
      try {
        ContextCompat.startForegroundService(
          context,
          Intent(context, CheckoutWatchService::class.java).setAction(ACTION_SYNC),
        )
        true
      } catch (_: Exception) {
        false
      }

    fun stop(context: Context) {
      context.stopService(Intent(context, CheckoutWatchService::class.java))
    }

    fun createChannels(context: Context) {
      val manager = context.getSystemService(NotificationManager::class.java)
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_WATCH, "Check-in in progress", NotificationManager.IMPORTANCE_LOW)
          .apply { description = "Shown while you are checked in, so the app can check you out when you leave." },
      )
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_DONE, "Automatic check-outs", NotificationManager.IMPORTANCE_DEFAULT)
          .apply { description = "When the app checked you out by itself." },
      )
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_ASK, "Still there?", NotificationManager.IMPORTANCE_HIGH)
          .apply { description = "Asks whether you are still at the place you checked in to." },
      )
      LoudBell.createChannel(context)
    }

    private fun answerAlarmIntent(context: Context, w: Watch, flags: Int): PendingIntent? =
      PendingIntent.getBroadcast(
        context,
        (w.kind + w.id + "answer").hashCode(),
        Intent(context, CheckoutAlarmReceiver::class.java).setAction(ACTION_ANSWER_DUE),
        PendingIntent.FLAG_IMMUTABLE or flags,
      )

    fun scheduleAnswerAlarm(context: Context, w: Watch) {
      val at = w.answerDeadlineMs ?: return
      val pi = answerAlarmIntent(context, w, PendingIntent.FLAG_UPDATE_CURRENT) ?: return
      context.getSystemService(AlarmManager::class.java)
        .setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, pi)
    }

    fun cancelAnswerAlarm(context: Context, w: Watch) {
      val pi = answerAlarmIntent(context, w, PendingIntent.FLAG_NO_CREATE) ?: return
      context.getSystemService(AlarmManager::class.java).cancel(pi)
      pi.cancel()
    }

    private fun alarmIntent(context: Context, w: Watch, flags: Int): PendingIntent? =
      PendingIntent.getBroadcast(
        context,
        (w.kind + w.id).hashCode(),
        Intent(context, CheckoutAlarmReceiver::class.java).setAction(ACTION_AT_END),
        PendingIntent.FLAG_IMMUTABLE or flags,
      )

    /** Inexact but allowed while idle: no exact-alarm permission is needed. Late is fine. */
    fun scheduleAlarm(context: Context, w: Watch) {
      val at = w.endElapsedMs ?: return
      val pi = alarmIntent(context, w, PendingIntent.FLAG_UPDATE_CURRENT) ?: return
      context.getSystemService(AlarmManager::class.java)
        .setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, pi)
    }

    fun cancelAlarm(context: Context, w: Watch) {
      if (w.mode != Watch.MODE_AT_END) return
      val pi = alarmIntent(context, w, PendingIntent.FLAG_NO_CREATE) ?: return
      context.getSystemService(AlarmManager::class.java).cancel(pi)
      pi.cancel()
    }
  }
}
