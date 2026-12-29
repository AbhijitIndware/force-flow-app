package com.forceflow.checkout

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * What the auto check-out keeps between app restarts: how to reach the server
 * (URL, Authorization header, device id), the open check-ins being watched
 * and the auto check-outs waiting for the network.
 *
 * It holds the sign-in header, so the file is encrypted with an AES key that
 * lives in the Android Keystore and never leaves it (security retest A13: no
 * personal data or credentials in plain storage). It is in noBackupFilesDir
 * and is wiped at logout.
 */
object CheckoutStore {
  private const val KEY_ALIAS = "forceflow_checkout_watch"
  private const val FILE_NAME = "checkout_watch.bin"
  private const val GCM_TAG_BITS = 128

  data class Config(val url: String, val auth: String, val deviceId: String)

  data class State(
    var config: Config? = null,
    val watches: MutableList<Watch> = mutableListOf(),
    val queue: MutableList<JSONObject> = mutableListOf(),
  )

  @Synchronized
  fun load(context: Context): State {
    val file = file(context)
    if (!file.exists()) return State()
    return try {
      val json = JSONObject(String(decrypt(file.readBytes()), Charsets.UTF_8))
      State(
        config = json.optJSONObject("config")?.let {
          Config(it.getString("url"), it.getString("auth"), it.getString("deviceId"))
        },
        watches = json.optJSONArray("watches").objects().map(Watch::fromJson).toMutableList(),
        queue = json.optJSONArray("queue").objects().toMutableList(),
      )
    } catch (_: Exception) {
      // Unreadable (e.g. the key was reset): start clean.
      file.delete()
      State()
    }
  }

  @Synchronized
  fun save(context: Context, state: State) {
    val json = JSONObject()
    state.config?.let {
      json.put(
        "config",
        JSONObject().put("url", it.url).put("auth", it.auth).put("deviceId", it.deviceId),
      )
    }
    json.put("watches", JSONArray(state.watches.map { it.toJson() }))
    json.put("queue", JSONArray(state.queue))
    val tmp = File(context.noBackupFilesDir, "$FILE_NAME.tmp")
    tmp.writeBytes(encrypt(json.toString().toByteArray(Charsets.UTF_8)))
    tmp.renameTo(file(context))
  }

  @Synchronized
  fun clear(context: Context) {
    file(context).delete()
  }

  /** Changes the stored state in one step. */
  fun update(context: Context, change: (State) -> Unit): State =
    synchronized(this) {
      val state = load(context)
      change(state)
      save(context, state)
      state
    }

  private fun file(context: Context) = File(context.noBackupFilesDir, FILE_NAME)

  private fun JSONArray?.objects(): List<JSONObject> =
    if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }

  // ── encryption ────────────────────────────────────────────────────────────

  private fun key(): SecretKey {
    val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (keyStore.getEntry(KEY_ALIAS, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    generator.init(
      KeyGenParameterSpec.Builder(
        KEY_ALIAS,
        KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
      )
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .build(),
    )
    return generator.generateKey()
  }

  private fun encrypt(plain: ByteArray): ByteArray {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key())
    val iv = cipher.iv
    return byteArrayOf(iv.size.toByte()) + iv + cipher.doFinal(plain)
  }

  private fun decrypt(data: ByteArray): ByteArray {
    val ivLength = data[0].toInt()
    val iv = data.copyOfRange(1, 1 + ivLength)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(GCM_TAG_BITS, iv))
    return cipher.doFinal(data, 1 + ivLength, data.size - 1 - ivLength)
  }
}
