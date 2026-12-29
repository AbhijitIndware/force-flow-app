package com.forceflow.security

import android.app.Activity
import android.os.Build
import android.view.WindowManager

/**
 * When the window gets FLAG_SECURE (no screenshots, no screen recording, a
 * blank preview in recent apps):
 *
 *  - Sensitive screens (login, forgot password, profile, store / distributor
 *    forms with PAN and GST): always, while that screen is shown. JS turns it
 *    on and off through DeviceSecurity.setSecureScreen().
 *  - Every other screen on Android 12 and older: only while the app is in the
 *    background, so recents shows no preview (A2). Android 13+ uses
 *    setRecentsScreenshotEnabled(false) instead (MainActivity).
 *
 * The rest of the app keeps screenshots.
 */
object ScreenPrivacy {
  @Volatile private var sensitiveScreen = false
  @Volatile private var inBackground = false

  fun setSensitive(activity: Activity?, sensitive: Boolean) {
    sensitiveScreen = sensitive
    activity?.runOnUiThread { apply(activity) }
  }

  fun onResume(activity: Activity) {
    inBackground = false
    apply(activity)
  }

  fun onPause(activity: Activity) {
    inBackground = true
    apply(activity)
  }

  private fun apply(activity: Activity) {
    val secure =
      sensitiveScreen ||
        (inBackground && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU)
    val flag = WindowManager.LayoutParams.FLAG_SECURE
    val window = activity.window ?: return
    val isSet = window.attributes.flags and flag != 0
    if (secure && !isSet) window.addFlags(flag)
    if (!secure && isSet) window.clearFlags(flag)
  }
}
