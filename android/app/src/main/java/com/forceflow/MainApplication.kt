package com.forceflow

import android.app.Application
import android.webkit.CookieManager
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeHost
import com.facebook.react.ReactPackage
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.load
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.defaults.DefaultReactNativeHost
import com.facebook.react.modules.network.OkHttpClientProvider
import com.forceflow.checkout.CheckoutWatchPackage
import com.forceflow.checkout.LoudBell
import com.forceflow.security.DeviceSecurityPackage
import com.forceflow.security.NoCookieJarContainer
import okhttp3.ConnectionSpec
import java.io.OutputStream
import java.io.PrintStream
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader

class MainApplication : Application(), ReactApplication {

  override val reactNativeHost: ReactNativeHost =
      object : DefaultReactNativeHost(this) {
        override fun getPackages(): List<ReactPackage> =
            PackageList(this).packages.apply {
              // Root / Frida / debugger checks and the overlay warning (security retest A1, A2).
              add(DeviceSecurityPackage())
              // Auto check-out from the phone while a check-in is open (7.5.0).
              add(CheckoutWatchPackage())
            }

        override fun getJSMainModuleName(): String = "index"

        override fun getUseDeveloperSupport(): Boolean = BuildConfig.DEBUG

        override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
        override val isHermesEnabled: Boolean = BuildConfig.IS_HERMES_ENABLED
      }

  override val reactHost: ReactHost
    get() = getDefaultReactHost(applicationContext, reactNativeHost)

  override fun onCreate() {
    super.onCreate()
    silenceStandardStreams()
    secureNetworking()
    SoLoader.init(this, OpenSourceMergedSoMapping)
    // Before any push is shown: the server's important pushes use this channel (7.5.0).
    try {
      LoudBell.createChannel(this)
    } catch (_: Exception) {}
    if (BuildConfig.IS_NEW_ARCHITECTURE_ENABLED) {
      // If you opted-in for the New Architecture, we load the native entry point for this app.
      load()
    }
  }

  /**
   * Release: printStackTrace() and println() write to System.err / System.out,
   * which Android copies into the device log. R8 strips such calls where it
   * can (proguard-rules.pro), but not inside every library, so in a release
   * build both streams go nowhere (security retest A3: no stack traces in logs).
   */
  private fun silenceStandardStreams() {
    if (BuildConfig.DEBUG) return
    val nowhere = PrintStream(object : OutputStream() {
      override fun write(b: Int) {}
      override fun write(b: ByteArray, off: Int, len: Int) {}
    })
    System.setErr(nowhere)
    System.setOut(nowhere)
  }

  /**
   * Every request the app makes (fetch, images) goes through this OkHttp client.
   *  - TLS 1.2+ with strong ciphers only (security retest A6). The server
   *    already accepts only TLS 1.2 (ECDHE-ECDSA-AES-GCM) and TLS 1.3.
   *  - No cookies at all (A12): the app signs every call with its
   *    Authorization header; a Set-Cookie is ignored, and none is sent.
   *    Cookies saved by older versions are deleted.
   */
  private fun secureNetworking() {
    OkHttpClientProvider.setOkHttpClientFactory {
      OkHttpClientProvider.createClientBuilder(this)
        .connectionSpecs(listOf(ConnectionSpec.RESTRICTED_TLS))
        .cookieJar(NoCookieJarContainer())
        .build()
    }
    try {
      CookieManager.getInstance().removeAllCookies(null)
    } catch (_: Exception) {
      // No WebView on this device: nothing was stored.
    }
  }
}
