package com.forceflow

import android.app.AlertDialog
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import androidx.activity.OnBackPressedCallback
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.forceflow.security.DeviceIntegrity
import com.forceflow.security.DeviceSecurityModule
import com.zoontek.rnbootsplash.RNBootSplash
import kotlin.concurrent.thread
import kotlin.system.exitProcess

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "ForceFlow"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  /**
   * targetSdk 36 (Android 16) no longer calls onBackPressed(), which is the
   * only path React Native 0.79 listens on — so React Navigation never saw
   * the press and the app closed. Route back through the dispatcher instead;
   * JS calls invokeDefaultOnBackPressed() when nothing on its side handles it.
   */
  private val backCallback = object : OnBackPressedCallback(true) {
    override fun handleOnBackPressed() {
      if (!reactActivityDelegate.onBackPressed()) {
        invokeDefaultOnBackPressed()
      }
    }
  }

  override fun invokeDefaultOnBackPressed() {
    // Step aside so the dispatcher falls through to the system default
    // (leave the app) instead of looping back into backCallback.
    backCallback.isEnabled = false
    onBackPressedDispatcher.onBackPressed()
    backCallback.isEnabled = true
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    RNBootSplash.init(this, R.style.BootTheme)
    // react-native-screens < 4.16 must not restore Fragment state on activity recreation.
    super.onCreate(null)
    onBackPressedDispatcher.addCallback(this, backCallback)
    resizeForKeyboard()

    // Tapjacking/overlay protection. `filterTouchesWhenObscured` is a
    // View property — applying it to the root decor view covers all
    // touch targets within this single Activity.
    window.decorView.setFilterTouchesWhenObscured(true)
    // Android 12+: hide other apps' overlay windows while ours is shown.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      window.setHideOverlayWindows(true)
    }

    // Recent-apps list (A2): never show this app's screen there (e.g. the
    // login page with a typed password). Android 13+ has a switch for it;
    // older versions get FLAG_SECURE while in the background (onPause), so
    // screenshots still work while the app is open.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      setRecentsScreenshotEnabled(false)
    }

    // Runtime protection (A1): root, Frida / objection, Xposed, debugger.
    runIntegrityCheck()
  }

  override fun onResume() {
    super.onResume()
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }
    // Frida can attach to the app once it is running: check again on every
    // return, and every few seconds while it is open.
    runIntegrityCheck()
    handler.removeCallbacks(periodicCheck)
    handler.postDelayed(periodicCheck, CHECK_INTERVAL_MS)
  }

  override fun onPause() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }
    handler.removeCallbacks(periodicCheck)
    super.onPause()
  }

  /**
   * A2: filterTouchesWhenObscured (set above) drops a touch that arrives
   * while another app draws over this one; tell JS too, so the login screen
   * can say why the tap did nothing.
   */
  override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
    val obscured =
      ev.flags and MotionEvent.FLAG_WINDOW_IS_OBSCURED != 0 ||
        (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
          ev.flags and MotionEvent.FLAG_WINDOW_IS_PARTIALLY_OBSCURED != 0)
    if (obscured && ev.actionMasked == MotionEvent.ACTION_DOWN) {
      val now = SystemClock.uptimeMillis()
      if (now - lastOverlayEvent > 3000) {
        lastOverlayEvent = now
        DeviceSecurityModule.emitOverlay()
      }
    }
    return super.dispatchTouchEvent(ev)
  }

  private val handler = Handler(Looper.getMainLooper())
  private var lastOverlayEvent = 0L
  private var blocked = false
  private val periodicCheck = object : Runnable {
    override fun run() {
      runIntegrityCheck()
      handler.postDelayed(this, CHECK_INTERVAL_MS)
    }
  }

  /** The checks take a moment (Frida port probe): off the UI thread. */
  private fun runIntegrityCheck() {
    if (!DeviceIntegrity.enabled || blocked) return
    thread(name = "device-integrity") {
      val result = DeviceIntegrity.check()
      if (result.compromised) runOnUiThread { blockApp(result) }
    }
  }

  /** Says why, then closes the app: no login, no use. */
  private fun blockApp(result: DeviceIntegrity.Result) {
    if (blocked || isFinishing) return
    blocked = true
    handler.removeCallbacks(periodicCheck)
    AlertDialog.Builder(this)
      .setTitle("Device not supported")
      .setMessage(
        "ForceFlow cannot run on this device (" + result.reasons.joinToString(", ") + "). " +
          "This protects your account and the company's data. Use the app on a " +
          "phone that is not rooted and has no debugging or app-hooking tools.",
      )
      .setCancelable(false)
      .setPositiveButton("Close") { _, _ ->
        finishAndRemoveTask()
        exitProcess(0)
      }
      .show()
  }

  /**
   * Android 15+ forces edge-to-edge on apps targeting SDK 35+, and in that
   * mode `windowSoftInputMode="adjustResize"` no longer shrinks the window:
   * the keyboard is drawn over the React root, so inputs in the lower half of
   * a screen get hidden (worse with a large system font). Restore the old
   * behaviour by padding the content view by the keyboard's height; the root
   * view shrinks and ScrollViews bring the focused input back into view.
   * RN Modals are not affected: their dialog root already fits system windows.
   */
  private fun resizeForKeyboard() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return
    val content = findViewById<View>(android.R.id.content) ?: return
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val keyboardBottom = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
      if (view.paddingBottom != keyboardBottom) {
        view.setPadding(view.paddingLeft, view.paddingTop, view.paddingRight, keyboardBottom)
      }
      insets
    }
    ViewCompat.requestApplyInsets(content)
  }

  companion object {
    private const val CHECK_INTERVAL_MS = 15_000L
  }
}
