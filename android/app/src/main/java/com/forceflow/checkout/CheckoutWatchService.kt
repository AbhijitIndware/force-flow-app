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
import android.os.Build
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
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors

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
 */
class CheckoutWatchService : Service() {
  private lateinit var fused: FusedLocationProviderClient
  private val main = Handler(Looper.getMainLooper())
  private val io = Executors.newSingleThreadExecutor()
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
      ACTION_ANSWER_DUE -> answersDue()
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
    io.shutdown()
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
  private val answerCheck = Runnable { answersDue() }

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
      left.forEach { (w, v) -> leave(s, w, v) }
    }
    asked.forEach(::ask)
    back.forEach(::withdrawQuestion)
    left.forEach { (w, v) -> afterLeave(w, v) }
    if (asked.isNotEmpty() || back.isNotEmpty() || left.isNotEmpty()) sync()
  }

  /** Inside CheckoutStore.update: the check-in is closed by the phone. */
  private fun leave(s: CheckoutStore.State, w: Watch, v: Watch.Verdict.Leave) {
    s.watches.remove(w)
    s.queue.add(queueItem(w, ENDPOINT_CHECK_OUT, w.payload(Watch.REASON_LEFT, v.reading, v.distanceM, v.answer)))
  }

  private fun afterLeave(w: Watch, v: Watch.Verdict.Leave) {
    cancelAlarm(this, w)
    cancelAnswerAlarm(this, w)
    notificationManager().cancel(questionId(w.kind, w.id))
    onQuestion?.invoke(w.kind, w.id, w.label, 0, false)
    // Told at once (the check-out may wait for the network), at the time of leaving.
    leftNotice(w, v.reading)
  }

  // ── "Still at <place>?" ───────────────────────────────────────────────────

  private fun ask(w: Watch) {
    notificationManager().notify(questionId(w.kind, w.id), questionNotification(w))
    onQuestion?.invoke(w.kind, w.id, w.label, w.answerMinutes, true)
  }

  private fun withdrawQuestion(w: Watch) {
    cancelAnswerAlarm(this, w)
    notificationManager().cancel(questionId(w.kind, w.id))
    onQuestion?.invoke(w.kind, w.id, w.label, 0, false)
  }

  /** The answer time has passed for some questions: check those out. */
  private fun answersDue() {
    val now = SystemClock.elapsedRealtime()
    val left = mutableListOf<Pair<Watch, Watch.Verdict.Leave>>()
    CheckoutStore.update(this) { s ->
      s.watches.toList().forEach { w -> w.answerDue(now)?.let { left.add(w to it) } }
      left.forEach { (w, v) -> leave(s, w, v) }
    }
    left.forEach { (w, v) -> afterLeave(w, v) }
    sync()
  }

  /** I'm still here / Check out now, from the notification or the app's popup. */
  fun answer(action: String, kind: String, id: String): Boolean {
    var found: Watch? = null
    var leave: Watch.Verdict.Leave? = null
    CheckoutStore.update(this) { s ->
      val w = s.watches.firstOrNull { it.kind == kind && it.id == id && it.asking } ?: return@update
      found = w
      if (action == ACTION_CHECK_OUT_NOW) {
        leave = w.checkOutNow()?.also { leave(s, w, it) }
      } else {
        w.stillHere()
      }
    }
    val w = found ?: return false
    val v = leave
    if (v != null) {
      afterLeave(w, v)
      sync()
      return true
    }
    withdrawQuestion(w)
    // Kept on the check-in for HR, with where the phone was at the tap.
    val tapped = SystemClock.elapsedRealtime()
    readingForTap { reading ->
      CheckoutStore.update(this) { s ->
        s.queue.add(queueItem(w, ENDPOINT_STILL_HERE, w.stillHerePayload(tapped, reading)))
      }
      sync()
    }
    return true
  }

  /** The fix from the last reading interval, else one fresh fix (it may be none). */
  private fun readingForTap(done: (Reading?) -> Unit) {
    val last = lastReading
    if (last != null && SystemClock.elapsedRealtime() - last.elapsedMs <= 2 * 60_000) {
      done(last)
      return
    }
    oneReading(done)
  }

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
              queueItem(
                open, ENDPOINT_CHECK_OUT,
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

  private fun queueItem(w: Watch, endpoint: String, payload: JSONObject): JSONObject =
    JSONObject()
      .put("qid", UUID.randomUUID().toString())
      .put("endpoint", endpoint)
      .put("payload", payload).put("label", w.label).put("kind", w.kind)

  /** Sends what is waiting, oldest first. Stops at the first network error. */
  private fun flush() {
    if (flushing) return
    flushing = true
    main.removeCallbacks(retryFlush)
    io.execute {
      var retryLater = false
      while (true) {
        val state = CheckoutStore.load(this)
        val config = state.config ?: break
        val item = state.queue.firstOrNull() ?: break
        val qid = item.optString("qid")
        val payload = item.getJSONObject("payload")
        val stillHere = item.optString("endpoint") == ENDPOINT_STILL_HERE
        val url = if (stillHere) stillHereUrl(config.url) else config.url
        when (val result = CheckoutSender.send(config, url, payload)) {
          is CheckoutSender.Result.Sent -> {
            removeFromQueue(qid)
            if (!stillHere) main.post { checkedOut(item, result.checkOutTime) }
          }
          is CheckoutSender.Result.Dropped -> {
            removeFromQueue(qid)
            // Checked out already (by the person, or the server): close it here too.
            if (stillHere && result.code == "already_checked_out") {
              main.post { closedElsewhere(payload.optString("kind"), payload.optString("checkin_id")) }
            }
          }
          CheckoutSender.Result.Retry -> {
            // Sent later from the queue (auto_check_out says so with queued).
            if (!stillHere) {
              CheckoutStore.update(this) { s ->
                s.queue.firstOrNull { it.optString("qid") == qid }
                  ?.getJSONObject("payload")?.put("queued", true)
              }
            }
            retryLater = true
            break
          }
        }
      }
      main.post {
        flushing = false
        val state = CheckoutStore.load(this)
        when {
          state.watches.isEmpty() && state.queue.isEmpty() -> stopWatching()
          else -> {
            notificationManager().notify(NOTIFICATION_ID, watchNotification(state))
            if (retryLater) main.postDelayed(retryFlush, RETRY_MS)
          }
        }
      }
    }
  }

  private fun removeFromQueue(qid: String) {
    CheckoutStore.update(this) { s -> s.queue.removeAll { it.optString("qid") == qid } }
  }

  /** The server says it is already checked out: stop watching it. */
  private fun closedElsewhere(kind: String, id: String) {
    val removed = mutableListOf<Watch>()
    CheckoutStore.update(this) { s ->
      removed.addAll(s.watches.filter { it.kind == kind && it.id == id })
      s.watches.removeAll(removed)
    }
    removed.forEach {
      cancelAlarm(this, it)
      withdrawQuestion(it)
    }
    onCheckedOut?.invoke(kind, id)
    sync()
  }

  private fun checkedOut(item: JSONObject, time: String?) {
    val payload = item.getJSONObject("payload")
    // Left the place: already told when the phone decided (leftNotice).
    if (payload.optString("reason") == Watch.REASON_END) {
      val at = time?.take(5)?.let { " at $it" } ?: ""
      notice(
        noticeId(payload.optString("kind"), payload.optString("checkin_id")),
        CHANNEL_DONE,
        "Checked out automatically",
        "Your day ended. You were checked out$at.",
      )
    }
    onCheckedOut?.invoke(payload.optString("kind"), payload.optString("checkin_id"))
  }

  /** "You were checked out from <store> at <time>." The time is when the user went outside. */
  private fun leftNotice(w: Watch, first: Reading) {
    val at = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(first.timeMs))
    val place = if (w.label.isNotEmpty()) " from ${w.label}" else ""
    notice(
      noticeId(w.kind, w.id),
      if (w.loudBell) LoudBell.CHANNEL_ID else CHANNEL_DONE,
      "Checked out automatically",
      "You were checked out$place at $at.",
    )
  }

  private fun notice(id: Int, channel: String, title: String, text: String) {
    notificationManager().notify(
      id,
      NotificationCompat.Builder(this, channel)
        .setSmallIcon(R.drawable.ic_notification)
        .setContentTitle(title)
        .setContentText(text)
        .setStyle(NotificationCompat.BigTextStyle().bigText(text))
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setContentIntent(openAppIntent(this))
        .setAutoCancel(true)
        .build(),
    )
  }

  private fun questionNotification(w: Watch): Notification {
    val place = w.label.ifEmpty { if (w.kind == "activity") "the activity place" else "the store" }
    val text =
      "You seem to have left. If you don't answer in ${w.answerMinutes} minutes, you will be checked out."
    return NotificationCompat.Builder(this, if (w.loudBell) LoudBell.CHANNEL_ID else CHANNEL_ASK)
      .setSmallIcon(R.drawable.ic_notification)
      .setContentTitle("Still at $place?")
      .setContentText(text)
      .setStyle(NotificationCompat.BigTextStyle().bigText(text))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setContentIntent(openAppIntent(this))
      .setAutoCancel(false)
      .addAction(0, "I'm still here", answerIntent(this, ACTION_STILL_HERE, w))
      .addAction(0, "Check out now", answerIntent(this, ACTION_CHECK_OUT_NOW, w))
      .build()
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
      .setContentIntent(openAppIntent(this))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .build()
  }

  private fun Location.toReading() =
    Reading(
      latitude,
      longitude,
      if (hasAccuracy()) accuracy else Float.MAX_VALUE,
      elapsedRealtimeNanos / 1_000_000,
      time,
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) isMock else @Suppress("DEPRECATION") isFromMockProvider,
    )

  companion object {
    const val ACTION_SYNC = "com.forceflow.checkout.SYNC"
    const val ACTION_AT_END = "com.forceflow.checkout.AT_END"
    private const val CHANNEL_WATCH = "checkout_watch"
    private const val CHANNEL_DONE = "checkout_done"
    private const val CHANNEL_ASK = "checkout_ask"
    const val ACTION_ANSWER_DUE = "com.forceflow.checkout.ANSWER_DUE"
    const val ACTION_STILL_HERE = "com.forceflow.checkout.STILL_HERE"
    const val ACTION_CHECK_OUT_NOW = "com.forceflow.checkout.CHECK_OUT_NOW"
    const val EXTRA_KIND = "kind"
    const val EXTRA_ID = "id"
    private const val ENDPOINT_CHECK_OUT = "auto_check_out"
    private const val ENDPOINT_STILL_HERE = "still_here"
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
      checkOutUrl.substringBeforeLast('.') + "." + ENDPOINT_STILL_HERE

    private fun questionId(kind: String, id: String) = (kind + id + "ask").hashCode()

    private fun noticeId(kind: String, id: String) = (kind + id).hashCode()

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

    /** I'm still here / Check out now on the question: handled by the running service. */
    private fun answerIntent(context: Context, action: String, w: Watch): PendingIntent =
      PendingIntent.getBroadcast(
        context,
        (w.kind + w.id + action).hashCode(),
        Intent(context, CheckoutAlarmReceiver::class.java)
          .setAction(action)
          .putExtra(EXTRA_KIND, w.kind)
          .putExtra(EXTRA_ID, w.id),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )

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

    private fun openAppIntent(context: Context): PendingIntent? {
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
      return PendingIntent.getActivity(
        context, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )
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
