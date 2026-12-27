package com.forceflow.security

import android.os.Build
import android.os.Debug
import com.forceflow.BuildConfig
import java.io.File
import java.net.InetSocketAddress
import java.net.Socket

/**
 * Runtime protection (security retest CT-2, A1): root, Frida / objection, a
 * hooking framework (Xposed / LSPosed), an attached debugger, and an emulator.
 *
 * Run when the app opens (MainActivity) and right before login
 * (DeviceSecurityModule, from the login screen). Not while the app is in use,
 * so a check never closes it in the middle of an order or a check-in.
 *
 * Every signal here must be something a stock phone never shows: a false
 * "rooted" or "emulator" locks a field user out. Weak hints (test-keys, a
 * "generic" fingerprint, GLib thread names) are deliberately left out.
 *
 * Off in debug builds, and when SECURITY_CHECKS is false (build.gradle).
 */
object DeviceIntegrity {

  data class Result(
    val rooted: Boolean,
    val frida: Boolean,
    val hooked: Boolean,
    val debugger: Boolean,
    val emulator: Boolean,
  ) {
    val compromised: Boolean get() = rooted || frida || hooked || debugger || emulator

    /** Short words for the message; never paths or other detail. */
    val reasons: List<String>
      get() = buildList {
        if (rooted) add("rooted device")
        if (frida) add("Frida / objection")
        if (hooked) add("app-hooking framework")
        if (debugger) add("debugger attached")
        if (emulator) add("emulator")
      }
  }

  private val CLEAN = Result(false, false, false, false, false)

  val enabled: Boolean get() = !BuildConfig.DEBUG && BuildConfig.SECURITY_CHECKS

  /** Runs every check. Takes up to ~0.4 s (the Frida port probe): not on the UI thread. */
  fun check(): Result {
    if (!enabled) return CLEAN
    return Result(
      rooted = isRooted(),
      frida = isFridaPresent(),
      hooked = isHookFrameworkPresent(),
      debugger = isDebuggerAttached(),
      emulator = isEmulator(),
    )
  }

  // ── Root ──────────────────────────────────────────────────────────────────

  private fun isRooted(): Boolean {
    val suPaths = listOf(
      "/system/bin/su", "/system/xbin/su", "/sbin/su", "/su/bin/su",
      "/system/sd/xbin/su", "/system/bin/failsafe/su", "/data/local/su",
      "/data/local/bin/su", "/data/local/xbin/su", "/vendor/bin/su",
      "/system/app/Superuser.apk", "/system/app/SuperSU",
      "/sbin/.magisk", "/data/adb/magisk", "/data/adb/modules",
      "/cache/.disable_magisk", "/dev/.magisk.unblock",
    )
    if (suPaths.any { File(it).exists() }) return true

    // su anywhere on PATH.
    val path = System.getenv("PATH").orEmpty().split(':')
    if (path.any { it.isNotBlank() && File(it, "su").exists() }) return true

    // Not used: Build.TAGS "test-keys". Some stock budget phones ship with
    // it, and on its own it says nothing about root.

    // Magisk's mount, seen from inside this process.
    return readLines("/proc/self/mounts").any { it.contains("magisk", ignoreCase = true) }
  }

  // ── Frida / objection ─────────────────────────────────────────────────────

  private fun isFridaPresent(): Boolean {
    // Gadget or agent libraries mapped into this process.
    val maps = readLines("/proc/self/maps")
    if (maps.any { l ->
        val s = l.lowercase()
        s.contains("frida") || s.contains("gum-js") || s.contains("libgadget") ||
          s.contains("linjector")
      }) return true

    // Threads Frida starts inside the process it attaches to. (Not the
    // generic GLib names gmain / gdbus: other native libraries use them too.)
    val fridaThreads = setOf("gum-js-loop", "pool-frida", "frida-main-loop")
    val tasks = File("/proc/self/task").listFiles().orEmpty()
    if (tasks.any { t ->
        val name = readText(File(t, "comm")).trim()
        name in fridaThreads || name.startsWith("pool-frida") || name.startsWith("frida")
      }) return true

    // frida-server's files.
    val files = listOf(
      "/data/local/tmp/frida-server", "/data/local/tmp/re.frida.server",
      "/data/local/tmp/frida", "/system/bin/frida-server", "/system/xbin/frida-server",
    )
    if (files.any { File(it).exists() }) return true

    return isFridaPortOpen()
  }

  /**
   * Something listening on frida-server's default port, 27042. Android 10+
   * stops apps reading /proc/net/tcp, so try to connect instead (on its own
   * thread: sockets aren't allowed on the main one), giving up after 400 ms.
   */
  private fun isFridaPortOpen(): Boolean {
    var open = false
    val probe = Thread {
      open = listOf("127.0.0.1", "::1").any { host ->
        try {
          Socket().use { it.connect(InetSocketAddress(host, 27042), 150) }
          true
        } catch (_: Exception) {
          false
        }
      }
    }
    probe.start()
    probe.join(400)
    return open
  }

  // ── Xposed / LSPosed / Substrate ──────────────────────────────────────────

  private fun isHookFrameworkPresent(): Boolean {
    val classes = listOf(
      "de.robv.android.xposed.XposedBridge",
      "de.robv.android.xposed.XposedHelpers",
      "org.lsposed.lspd.core.Main",
      "com.saurik.substrate.MS",
    )
    if (classes.any { name ->
        try {
          Class.forName(name)
          true
        } catch (_: Throwable) {
          false
        }
      }) return true

    // Xposed puts its bridge on the call stack of every app it loads into.
    val stack = Throwable().stackTrace
    if (stack.any { it.className.contains("xposed", ignoreCase = true) }) return true

    return readLines("/proc/self/maps").any { l ->
      val s = l.lowercase()
      s.contains("xposed") || s.contains("lsposed") || s.contains("substrate") ||
        s.contains("riru") || s.contains("zygisk")
    }
  }

  // ── Debugger ──────────────────────────────────────────────────────────────

  private fun isDebuggerAttached(): Boolean {
    if (Debug.isDebuggerConnected() || Debug.waitingForDebugger()) return true
    // A native tracer (gdb, strace, frida's ptrace injection).
    val tracer = readLines("/proc/self/status")
      .firstOrNull { it.startsWith("TracerPid:") }
      ?.substringAfter(':')?.trim()?.toIntOrNull() ?: 0
    return tracer != 0
  }

  // ── Emulator ──────────────────────────────────────────────────────────────

  private fun isEmulator(): Boolean {
    val fp = Build.FINGERPRINT.orEmpty()
    val model = Build.MODEL.orEmpty()
    val hw = Build.HARDWARE.orEmpty()
    val product = Build.PRODUCT.orEmpty()
    // Not a bare "generic" fingerprint: some vendor builds use it. Real
    // emulators also report ranchu / goldfish hardware or an SDK product.
    return fp.contains("emulator") || fp.contains("sdk_gphone") ||
      model.contains("Emulator") || model.contains("Android SDK built for") ||
      hw == "goldfish" || hw == "ranchu" ||
      product.contains("sdk_gphone") || product == "sdk" || product.contains("vbox") ||
      Build.MANUFACTURER.orEmpty().contains("Genymotion")
  }

  // ── helpers ───────────────────────────────────────────────────────────────

  private fun readLines(path: String): List<String> =
    try {
      File(path).readLines()
    } catch (_: Exception) {
      emptyList()
    }

  private fun readText(file: File): String =
    try {
      file.readText()
    } catch (_: Exception) {
      ""
    }
}
