package com.forceflow.checkout

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.location.Location
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import com.forceflow.R
import com.google.android.gms.location.LocationServices
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors

/**
 * What the auto check-out does with the saved state (CheckoutStore), whether
 * or not CheckoutWatchService is running. Phones like Xiaomi, Oppo, Vivo and
 * Realme stop background services; the "Still there?" question is saved, so
 * an answer from the popup or the notice must still be applied and sent
 * (7.5.0 code check, 29 Dec 2026, point 2). Everything here works from a
 * Context: the service, the notice buttons and the app's popup all use it.
 */
object CheckoutActions {
  const val ENDPOINT_CHECK_OUT = "auto_check_out"
  const val ENDPOINT_STILL_HERE = "still_here"

  const val CHANNEL_WATCH = "checkout_watch"
  const val CHANNEL_DONE = "checkout_done"
  const val CHANNEL_ASK = "checkout_ask"

  /** The app opens the check-out of the check-in named in this link (point 1). */
  const val TAP_SCHEME = "forceflow-checkout"

  /** A last fix this recent is "the location at the tap". */
  private const val TAP_FIX_MS = 5 * 60_000L

  private val main = Handler(Looper.getMainLooper())
  private val io = Executors.newSingleThreadExecutor()

  enum class Answer { DONE, GONE }

  // ── the queue ─────────────────────────────────────────────────────────────

  fun queueItem(w: Watch, endpoint: String, payload: JSONObject): JSONObject =
    JSONObject()
      .put("qid", UUID.randomUUID().toString())
      .put("endpoint", endpoint)
      .put("payload", payload).put("label", w.label).put("kind", w.kind)

  /** Inside CheckoutStore.update: the phone closes the check-in. */
  fun leave(s: CheckoutStore.State, w: Watch, v: Watch.Verdict.Leave) {
    s.watches.remove(w)
    s.queue.add(
      queueItem(w, ENDPOINT_CHECK_OUT, w.payload(Watch.REASON_LEFT, v.reading, v.distanceM, v.answer)),
    )
  }

  /** After leave(): alarms, the question, and "You were checked out" at the time of leaving. */
  fun afterLeave(context: Context, w: Watch, v: Watch.Verdict.Leave) {
    CheckoutWatchService.cancelAlarm(context, w)
    withdrawQuestion(context, w)
    leftNotice(context, w, v.reading)
  }

  fun ask(context: Context, w: Watch) {
    notifications(context).notify(questionId(w.kind, w.id), questionNotification(context, w))
    CheckoutWatchService.onQuestion?.invoke(w.kind, w.id, w.label, w.answerMinutes, true)
  }

  fun withdrawQuestion(context: Context, w: Watch) {
    CheckoutWatchService.cancelAnswerAlarm(context, w)
    notifications(context).cancel(questionId(w.kind, w.id))
    CheckoutWatchService.onQuestion?.invoke(w.kind, w.id, w.label, 0, false)
  }

  /** Questions not answered in time: checked out. True when something changed. */
  fun answersDue(context: Context): Boolean {
    val now = SystemClock.elapsedRealtime()
    val left = mutableListOf<Pair<Watch, Watch.Verdict.Leave>>()
    CheckoutStore.update(context) { s ->
      s.watches.toList().forEach { w -> w.answerDue(now)?.let { left.add(w to it) } }
      left.forEach { (w, v) -> leave(s, w, v) }
    }
    left.forEach { (w, v) -> afterLeave(context, w, v) }
    return left.isNotEmpty()
  }

  // ── "I'm still here" / "Check out now" ────────────────────────────────────

  /**
   * Applies an answer to the saved question and gets it sent, with or without
   * the service. `fix` is the service's last reading, if it is running.
   * GONE: no such question is open any more (answered, back inside, closed).
   * Runs `done` on the main thread.
   */
  fun answer(
    context: Context,
    action: String,
    kind: String,
    id: String,
    fix: Reading?,
    done: (Answer) -> Unit,
  ) {
    val app = context.applicationContext
    val tapped = SystemClock.elapsedRealtime()
    fun apply(reading: Reading?) {
      val result = applyAnswer(app, action, kind, id, tapped, reading)
      if (result == Answer.DONE) kick(app)
      done(result)
    }
    if (action == CheckoutWatchService.ACTION_CHECK_OUT_NOW) {
      // The time and place are those of the first outside reading: no fix needed.
      apply(null)
    } else if (fix != null && tapped - fix.elapsedMs <= TAP_FIX_MS) {
      apply(fix)
    } else {
      lastFix(app, ::apply)
    }
  }

  private fun applyAnswer(
    context: Context,
    action: String,
    kind: String,
    id: String,
    tapped: Long,
    reading: Reading?,
  ): Answer {
    var found: Watch? = null
    var leave: Watch.Verdict.Leave? = null
    CheckoutStore.update(context) { s ->
      val w = s.watches.firstOrNull { it.kind == kind && it.id == id && it.asking } ?: return@update
      found = w
      if (action == CheckoutWatchService.ACTION_CHECK_OUT_NOW) {
        leave = w.checkOutNow()?.also { leave(s, w, it) }
      } else {
        w.stillHere()
        // Kept on the check-in for HR, with where the phone was at the tap.
        s.queue.add(queueItem(w, ENDPOINT_STILL_HERE, w.stillHerePayload(tapped, reading)))
      }
    }
    val w = found
    if (w == null) {
      // An old notice: take it away.
      notifications(context).cancel(questionId(kind, id))
      return Answer.GONE
    }
    val v = leave
    if (v != null) afterLeave(context, w, v) else withdrawQuestion(context, w)
    return Answer.DONE
  }

  /** The phone's last fix, if from the past few minutes (quick: no new reading). */
  private fun lastFix(context: Context, done: (Reading?) -> Unit) {
    var finished = false
    fun finish(r: Reading?) {
      if (finished) return
      finished = true
      done(r)
    }
    main.postDelayed({ finish(null) }, 3_000)
    try {
      LocationServices.getFusedLocationProviderClient(context).lastLocation
        .addOnSuccessListener { last ->
          val fresh =
            last != null &&
              SystemClock.elapsedRealtime() - last.elapsedRealtimeNanos / 1_000_000 <= TAP_FIX_MS
          finish(if (fresh) last!!.toReading() else null)
        }
        .addOnFailureListener { finish(null) }
    } catch (_: SecurityException) {
      finish(null)
    }
  }

  /**
   * After a change: the running service takes it from here. Without one, it
   * is started again from the saved watch (when Android allows it), and what
   * waits is sent from here, so an answer is never lost.
   */
  fun kick(context: Context) {
    val service = CheckoutWatchService.instance?.get()
    if (service != null) {
      main.post { service.refresh() }
      return
    }
    CheckoutWatchService.sync(context)
    sendInBackground(context, null)
  }

  // ── sending ───────────────────────────────────────────────────────────────

  class Sent(val item: JSONObject, val checkOutTime: String?)

  class SendResult(
    val sent: List<Sent>,
    val closedElsewhere: List<Pair<String, String>>,
    val retryLater: Boolean,
  )

  /**
   * Sends what is waiting, oldest first; stops at the first network error.
   * One sender at a time (service or not), so nothing is sent twice.
   */
  @Synchronized
  fun sendQueue(context: Context): SendResult {
    val sent = mutableListOf<Sent>()
    val closed = mutableListOf<Pair<String, String>>()
    var retryLater = false
    while (true) {
      val state = CheckoutStore.load(context)
      val config = state.config ?: break
      val item = state.queue.firstOrNull() ?: break
      val qid = item.optString("qid")
      val payload = item.getJSONObject("payload")
      val stillHere = item.optString("endpoint") == ENDPOINT_STILL_HERE
      val url = if (stillHere) CheckoutWatchService.stillHereUrl(config.url) else config.url
      when (val result = CheckoutSender.send(config, url, payload)) {
        is CheckoutSender.Result.Sent -> {
          removeFromQueue(context, qid)
          if (!stillHere) sent.add(Sent(item, result.checkOutTime))
        }
        is CheckoutSender.Result.Dropped -> {
          removeFromQueue(context, qid)
          // Checked out already (by the person, or the server): close it here too.
          if (stillHere && result.code == "already_checked_out") {
            closed.add(payload.optString("kind") to payload.optString("checkin_id"))
          }
        }
        CheckoutSender.Result.Retry -> {
          // Sent later from the queue (auto_check_out says so with queued).
          if (!stillHere) {
            CheckoutStore.update(context) { s ->
              s.queue.firstOrNull { it.optString("qid") == qid }
                ?.getJSONObject("payload")?.put("queued", true)
            }
          }
          retryLater = true
          break
        }
      }
    }
    return SendResult(sent, closed, retryLater)
  }

  /** sendQueue off the main thread, then its notices; `done` on the main thread. */
  fun sendInBackground(context: Context, done: ((SendResult) -> Unit)?) {
    val app = context.applicationContext
    io.execute {
      val result =
        try {
          sendQueue(app)
        } catch (_: Exception) {
          SendResult(emptyList(), emptyList(), true)
        }
      main.post {
        afterSend(app, result)
        done?.invoke(result)
      }
    }
  }

  /** On the main thread, after sendQueue. */
  fun afterSend(context: Context, result: SendResult) {
    result.sent.forEach { checkedOut(context, it.item, it.checkOutTime) }
    result.closedElsewhere.forEach { (kind, id) -> closedElsewhere(context, kind, id) }
  }

  private fun removeFromQueue(context: Context, qid: String) {
    CheckoutStore.update(context) { s -> s.queue.removeAll { it.optString("qid") == qid } }
  }

  /** The server says it is already checked out: stop watching it. */
  private fun closedElsewhere(context: Context, kind: String, id: String) {
    val removed = mutableListOf<Watch>()
    CheckoutStore.update(context) { s ->
      removed.addAll(s.watches.filter { it.kind == kind && it.id == id })
      s.watches.removeAll(removed)
    }
    removed.forEach {
      CheckoutWatchService.cancelAlarm(context, it)
      withdrawQuestion(context, it)
    }
    CheckoutWatchService.onCheckedOut?.invoke(kind, id)
  }

  private fun checkedOut(context: Context, item: JSONObject, time: String?) {
    val payload = item.getJSONObject("payload")
    // Left the place: already told when the phone decided (leftNotice).
    if (payload.optString("reason") == Watch.REASON_END) {
      val at = time?.take(5)?.let { " at $it" } ?: ""
      notice(
        context,
        noticeId(payload.optString("kind"), payload.optString("checkin_id")),
        CHANNEL_DONE,
        "Checked out automatically",
        "Your day ended. You were checked out$at.",
      )
    }
    CheckoutWatchService.onCheckedOut?.invoke(payload.optString("kind"), payload.optString("checkin_id"))
  }

  // ── notices ───────────────────────────────────────────────────────────────

  fun notifications(context: Context): NotificationManager =
    context.getSystemService(NotificationManager::class.java)

  fun questionId(kind: String, id: String) = (kind + id + "ask").hashCode()

  private fun noticeId(kind: String, id: String) = (kind + id).hashCode()

  /** "You were checked out from <store> at <time>." The time is when the user went outside. */
  private fun leftNotice(context: Context, w: Watch, first: Reading) {
    val at = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(first.timeMs))
    val place = if (w.label.isNotEmpty()) " from ${w.label}" else ""
    notice(
      context,
      noticeId(w.kind, w.id),
      if (w.loudBell) LoudBell.CHANNEL_ID else CHANNEL_DONE,
      "Checked out automatically",
      "You were checked out$place at $at.",
    )
  }

  private fun notice(context: Context, id: Int, channel: String, title: String, text: String) {
    notifications(context).notify(
      id,
      NotificationCompat.Builder(context, channel)
        .setSmallIcon(R.drawable.ic_notification)
        .setContentTitle(title)
        .setContentText(text)
        .setStyle(NotificationCompat.BigTextStyle().bigText(text))
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setContentIntent(openAppIntent(context))
        .setAutoCancel(true)
        .build(),
    )
  }

  private fun questionNotification(context: Context, w: Watch): Notification {
    val place = w.label.ifEmpty { if (w.kind == "activity") "the activity place" else "the store" }
    val text =
      "You seem to have left. If you don't answer in ${w.answerMinutes} minutes, you will be checked out."
    return NotificationCompat.Builder(context, if (w.loudBell) LoudBell.CHANNEL_ID else CHANNEL_ASK)
      .setSmallIcon(R.drawable.ic_notification)
      .setContentTitle("Still at $place?")
      .setContentText(text)
      .setStyle(NotificationCompat.BigTextStyle().bigText(text))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      // The popup shows in the app.
      .setContentIntent(openAppIntent(context))
      .setAutoCancel(false)
      .addAction(0, "I'm still here", answerIntent(context, CheckoutWatchService.ACTION_STILL_HERE, w))
      .addAction(0, "Check out now", answerIntent(context, CheckoutWatchService.ACTION_CHECK_OUT_NOW, w))
      .build()
  }

  /** I'm still here / Check out now on the question (CheckoutAlarmReceiver). */
  private fun answerIntent(context: Context, action: String, w: Watch): PendingIntent =
    PendingIntent.getBroadcast(
      context,
      (w.kind + w.id + action).hashCode(),
      Intent(context, CheckoutAlarmReceiver::class.java)
        .setAction(action)
        .putExtra(CheckoutWatchService.EXTRA_KIND, w.kind)
        .putExtra(CheckoutWatchService.EXTRA_ID, w.id),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

  fun openAppIntent(context: Context): PendingIntent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    return PendingIntent.getActivity(
      context, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }

  /**
   * The ongoing notice ("Visit in progress at <store>"): opens the app at the
   * check-out of that check-in (point 1). The app's own launch screen, with
   * forceflow-checkout://open?kind=..&id=.. as its data; there is no intent
   * filter, so no other app's link opens it.
   */
  fun checkoutTapIntent(context: Context, w: Watch): PendingIntent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    launch
      .setAction(Intent.ACTION_VIEW)
      .setData(
        Uri.Builder()
          .scheme(TAP_SCHEME)
          .authority("open")
          .appendQueryParameter("kind", w.kind)
          .appendQueryParameter("id", w.id)
          .build(),
      )
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      (w.kind + w.id + "tap").hashCode(),
      launch,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }
}

fun Location.toReading() =
  Reading(
    latitude,
    longitude,
    if (hasAccuracy()) accuracy else Float.MAX_VALUE,
    elapsedRealtimeNanos / 1_000_000,
    time,
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) isMock else @Suppress("DEPRECATION") isFromMockProvider,
  )
