package com.forceflow.checkout

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject

/**
 * JS side of the auto check-out (src/utils/checkoutWatch.ts):
 *   configure(url, auth, deviceId)  how to reach the server (encrypted)
 *   start(rule, label, centre)      a check-in reply's auto_checkout_rule
 *   stop(kind)                      the user checked out themselves
 *   clear()                         logout: stop and forget everything
 *   flush()                         send what waits for the network
 *   isIgnoringBatteryOptimizations / requestIgnoreBatteryOptimizations
 *   openQuestions() / answer(kind, id, stillHere)   the "Still there?" popup
 * and the events "CheckoutWatchClosed" (the phone checked someone out) and
 * "CheckoutWatchQuestion" (a "Still there?" question opened or closed).
 */
class CheckoutWatchModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  init {
    CheckoutWatchService.onQuestion = { kind, id, label, answerMinutes, open ->
      if (context.hasActiveReactInstance()) {
        context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit(QUESTION_EVENT, question(kind, id, label, answerMinutes, open))
      }
    }
    CheckoutWatchService.onCheckedOut = { kind, id ->
      if (context.hasActiveReactInstance()) {
        context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit(
            CLOSED_EVENT,
            Arguments.createMap().apply {
              putString("kind", kind)
              putString("id", id)
            },
          )
      }
    }
  }

  override fun getName() = NAME

  @ReactMethod
  fun configure(url: String, auth: String, deviceId: String) {
    if (url.isBlank() || auth.isBlank()) return
    val state =
      CheckoutStore.update(context) { it.config = CheckoutStore.Config(url, auth, deviceId) }
    // Something waiting from before (e.g. the app was closed while offline).
    if (state.queue.isNotEmpty() || state.watches.isNotEmpty()) CheckoutWatchService.sync(context)
  }

  @ReactMethod
  fun start(ruleJson: String, label: String, centre: String?, promise: Promise) {
    try {
      val rule = JSONObject(ruleJson)
      val kind = rule.optString("kind")
      val watch =
        Watch.fromRule(
          rule, label, centre, SystemClock.elapsedRealtime(), CheckoutWatchService.bootCount(context),
        )
      // A new check-in of a kind replaces the old one (one open at a time).
      val removed = mutableListOf<Watch>()
      val state =
        CheckoutStore.update(context) { s ->
          removed.addAll(s.watches.filter { it.kind == kind })
          s.watches.removeAll(removed)
          if (watch != null && hasLocationPermission()) s.watches.add(watch)
        }
      removed.forEach { CheckoutWatchService.cancelAlarm(context, it) }
      val watching = state.watches.any { it.kind == kind }
      when {
        state.watches.isNotEmpty() || state.queue.isNotEmpty() -> {
          if (!CheckoutWatchService.sync(context) && watching) {
            // Could not start the service: don't keep a watch nothing runs.
            CheckoutStore.update(context) { s -> s.watches.removeAll { it.kind == kind } }
            promise.resolve(false)
            return
          }
        }
        else -> CheckoutWatchService.stop(context)
      }
      promise.resolve(watching)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun stop(kind: String) {
    val removed = mutableListOf<Watch>()
    val state =
      CheckoutStore.update(context) { s ->
        removed.addAll(s.watches.filter { it.kind == kind })
        s.watches.removeAll(removed)
      }
    removed.forEach { CheckoutWatchService.cancelAlarm(context, it) }
    if (removed.isEmpty()) return
    if (state.watches.isEmpty() && state.queue.isEmpty()) {
      CheckoutWatchService.stop(context)
    } else {
      CheckoutWatchService.sync(context)
    }
  }

  @ReactMethod
  fun clear() {
    CheckoutStore.load(context).watches.forEach { CheckoutWatchService.cancelAlarm(context, it) }
    CheckoutWatchService.stop(context)
    CheckoutStore.clear(context)
  }

  @ReactMethod
  fun flush() {
    val state = CheckoutStore.load(context)
    if (state.config != null && state.queue.isNotEmpty()) CheckoutWatchService.sync(context)
  }

  @ReactMethod
  fun isIgnoringBatteryOptimizations(promise: Promise) {
    val power = context.getSystemService(PowerManager::class.java)
    promise.resolve(power?.isIgnoringBatteryOptimizations(context.packageName) ?: true)
  }

  /** Android's own "Let app always run in background?" dialog. */
  @SuppressLint("BatteryLife")
  @ReactMethod
  fun requestIgnoreBatteryOptimizations() {
    val ask =
      Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${context.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(ask)
    } catch (_: Exception) {
      try {
        context.startActivity(
          Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
      } catch (_: Exception) {}
    }
  }

  /** "Still there?" questions waiting for an answer (the app was opened from one). */
  @ReactMethod
  fun openQuestions(promise: Promise) {
    val list = Arguments.createArray()
    CheckoutStore.load(context).watches.filter { it.asking }.forEach {
      list.pushMap(question(it.kind, it.id, it.label, it.answerMinutes, true))
    }
    promise.resolve(list)
  }

  /**
   * The popup's I'm still here (stillHere true) or Check out now. Resolves
   * "done", "gone" (no such question is open any more) or "failed". Works when
   * the phone has stopped the service: the saved question is answered and the
   * service started again (the app is open, so Android allows it).
   */
  @ReactMethod
  fun answer(kind: String, id: String, stillHere: Boolean, promise: Promise) {
    val action =
      if (stillHere) CheckoutWatchService.ACTION_STILL_HERE else CheckoutWatchService.ACTION_CHECK_OUT_NOW
    android.os.Handler(android.os.Looper.getMainLooper()).post {
      try {
        val reply: (CheckoutActions.Answer) -> Unit = { result ->
          promise.resolve(if (result == CheckoutActions.Answer.DONE) "done" else "gone")
        }
        val service = CheckoutWatchService.instance?.get()
        if (service != null) {
          service.answer(action, kind, id, reply)
        } else {
          CheckoutActions.answer(context, action, kind, id, null, reply)
        }
      } catch (_: Exception) {
        promise.resolve("failed")
      }
    }
  }

  private fun question(kind: String, id: String, label: String, answerMinutes: Int, open: Boolean) =
    Arguments.createMap().apply {
      putString("kind", kind)
      putString("id", id)
      putString("label", label)
      putInt("answerMinutes", answerMinutes)
      putBoolean("open", open)
    }

  private fun hasLocationPermission() =
    ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) ==
      PackageManager.PERMISSION_GRANTED ||
      ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) ==
      PackageManager.PERMISSION_GRANTED

  companion object {
    const val NAME = "CheckoutWatch"
    const val CLOSED_EVENT = "CheckoutWatchClosed"
    const val QUESTION_EVENT = "CheckoutWatchQuestion"
  }
}
