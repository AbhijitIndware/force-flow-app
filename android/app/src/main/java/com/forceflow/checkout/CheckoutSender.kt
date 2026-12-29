package com.forceflow.checkout

import okhttp3.ConnectionSpec
import okhttp3.CookieJar
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Sends one auto check-out (or "I'm still here") to the server, with the same Authorization and
 * X-Device-Id headers as every other call, strong TLS only and no cookies
 * (security retest A6, A11, A12).
 */
object CheckoutSender {
  sealed class Result {
    /** Saved (or already closed: the server answers success to a repeat). */
    data class Sent(val checkOutTime: String?) : Result()

    /** Refused: don't send it again (bad kind, not found, not yours, 4xx...). */
    data class Dropped(val code: String?) : Result()

    /** Network error or HTTP 5xx: keep it in the queue. */
    object Retry : Result()
  }

  private val client: OkHttpClient by lazy {
    OkHttpClient.Builder()
      .connectionSpecs(listOf(ConnectionSpec.RESTRICTED_TLS))
      .cookieJar(CookieJar.NO_COOKIES)
      .connectTimeout(20, TimeUnit.SECONDS)
      .readTimeout(30, TimeUnit.SECONDS)
      .writeTimeout(30, TimeUnit.SECONDS)
      .build()
  }

  private val JSON = "application/json; charset=utf-8".toMediaType()

  /** Blocking: call off the main thread. */
  fun send(config: CheckoutStore.Config, url: String, payload: JSONObject): Result {
    val request =
      Request.Builder()
        .url(url)
        .post(payload.toString().toRequestBody(JSON))
        .header("Authorization", config.auth)
        .header("X-Device-Id", config.deviceId)
        .header("Accept", "application/json")
        .build()
    return try {
      client.newCall(request).execute().use { response ->
        if (response.code >= 500) return Result.Retry
        val text = response.body?.string().orEmpty()
        val body =
          try {
            JSONObject(text)
          } catch (_: Exception) {
            JSONObject()
          }
        // Frappe wraps a method's return value in "message".
        val reply = body.optJSONObject("message") ?: body
        when {
          response.isSuccessful && reply.optBoolean("success") ->
            Result.Sent(reply.optString("check_out_time").ifEmpty { null })
          else -> Result.Dropped(reply.optString("code").ifEmpty { "http_${response.code}" })
        }
      }
    } catch (_: Exception) {
      Result.Retry
    }
  }
}
