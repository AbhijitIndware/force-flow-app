package com.forceflow.security

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.lang.ref.WeakReference
import java.util.UUID
import kotlin.concurrent.thread
import kotlin.system.exitProcess

/**
 * JS side of the runtime protection (A1) and the overlay warning (A2):
 *   DeviceSecurity.check()      the integrity checks, e.g. right before login
 *   DeviceSecurity.exitApp()    close the app after the "not supported" message
 *   DeviceSecurity.newDeviceId() a random id for this install (A11)
 *   DeviceSecurity.setSecureScreen(on) block screenshots on a sensitive screen
 * and the "DeviceSecurityOverlay" event when a touch arrives while another
 * app draws over this one.
 */
class DeviceSecurityModule(context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  init {
    current = WeakReference(context)
  }

  override fun getName() = NAME

  @ReactMethod
  fun check(promise: Promise) {
    thread(name = "device-integrity") {
      try {
        val r = DeviceIntegrity.check()
        val map = Arguments.createMap().apply {
          putBoolean("compromised", r.compromised)
          putBoolean("rooted", r.rooted)
          putBoolean("frida", r.frida)
          putBoolean("hooked", r.hooked)
          putBoolean("debugger", r.debugger)
          putBoolean("emulator", r.emulator)
          putArray("reasons", Arguments.fromList(r.reasons))
        }
        promise.resolve(map)
      } catch (e: Exception) {
        promise.reject("E_CHECK", "Device check failed")
      }
    }
  }

  @ReactMethod
  fun exitApp() {
    currentActivity?.finishAndRemoveTask()
    exitProcess(0)
  }

  @ReactMethod
  fun setSecureScreen(enabled: Boolean) {
    ScreenPrivacy.setSensitive(currentActivity, enabled)
  }

  @ReactMethod
  fun newDeviceId(promise: Promise) {
    promise.resolve(UUID.randomUUID().toString())
  }

  companion object {
    const val NAME = "DeviceSecurity"
    const val OVERLAY_EVENT = "DeviceSecurityOverlay"
    private var current: WeakReference<ReactApplicationContext>? = null

    /** From MainActivity: a touch came while another app drew over ours. */
    fun emitOverlay() {
      val ctx = current?.get() ?: return
      if (!ctx.hasActiveReactInstance()) return
      ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(OVERLAY_EVENT, null)
    }
  }
}
