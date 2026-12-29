package com.forceflow.checkout

import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/** One location fix. elapsedMs is SystemClock.elapsedRealtime time: phone clock changes don't move it. */
data class Reading(
  val lat: Double,
  val lon: Double,
  val accuracyM: Float,
  val elapsedMs: Long,
  val timeMs: Long,
  val mock: Boolean,
) {
  fun toJson(): JSONObject =
    JSONObject()
      .put("lat", lat).put("lon", lon).put("acc", accuracyM.toDouble())
      .put("elapsed", elapsedMs).put("time", timeMs).put("mock", mock)

  companion object {
    fun fromJson(j: JSONObject) =
      Reading(
        j.getDouble("lat"), j.getDouble("lon"), j.getDouble("acc").toFloat(),
        j.getLong("elapsed"), j.getLong("time"), j.optBoolean("mock"),
      )
  }
}

/**
 * One open check-in, watched under the rule the server sent with the check-in
 * reply (`auto_checkout_rule`). Nothing here is hard-coded: distance, minutes,
 * reading interval and accuracy all come from the rule.
 *
 *   on_leaving (store visit, activity): once the user has been more than
 *     radius_m from the check-in point for ask_after_minutes without a break,
 *     ask "Still at <place>?". "I'm still here" counts again from zero; back
 *     inside withdraws the question; "Check out now", or no answer within
 *     answer_minutes, checks out. The time is always the first outside reading.
 *   at_end (promoter shift, RSM day): no readings during the day; one reading
 *     at end_time.
 */
class Watch(
  val kind: String,
  val id: String,
  val mode: String,
  val label: String,
  /** elapsedRealtime when the check-in reply arrived; every elapsed_ms is measured from it. */
  val baseElapsedMs: Long,
  val bootCount: Int,
  val radiusM: Int,
  /** ask_after_minutes: outside this long without a break -> ask "Still there?". */
  val outsideMinutes: Int,
  val readingMinutes: Int,
  val maxAccuracyM: Int,
  /** at_end: elapsedRealtime of end_time. */
  val endElapsedMs: Long?,
  var centerLat: Double?,
  var centerLon: Double?,
  var firstOutside: Reading? = null,
  var lastGoodElapsedMs: Long = baseElapsedMs,
  val gaps: MutableList<LongArray> = mutableListOf(),
  var anyMock: Boolean = false,
  /** answer_minutes for the "Still there?" question; 0 = check out without asking. */
  val answerMinutes: Int = 0,
  /** Ring the loud bell for the question and the check-out notice. */
  val loudBell: Boolean = false,
  /** elapsedRealtime when "Still there?" was asked; null while not asking. */
  var askedAtElapsedMs: Long? = null,
) {
  sealed class Verdict {
    object Wait : Verdict()

    /** Outside for ask_after_minutes: ask "Still there?". */
    data class Ask(val reading: Reading, val distanceM: Double) : Verdict()

    /** Back inside before answering: the question goes away, nothing is sent. */
    object Back : Verdict()

    /** Check out: the time and place of the first outside reading. */
    data class Leave(val reading: Reading, val distanceM: Double, val answer: String? = null) : Verdict()
  }

  val asking: Boolean get() = askedAtElapsedMs != null

  /** When an unanswered question checks out (elapsedRealtime). */
  val answerDeadlineMs: Long? get() = askedAtElapsedMs?.let { it + answerMinutes * 60_000L }

  val readingIntervalMs: Long get() = readingMinutes.coerceAtLeast(1) * 60_000L

  /** Rule A. Called with every fix while the check-in is open. */
  fun onReading(r: Reading): Verdict {
    if (mode != MODE_ON_LEAVING) return Verdict.Wait
    // Too vague to say inside or outside: ignored, as if there were no reading.
    if (r.accuracyM > maxAccuracyM) return Verdict.Wait
    if (r.mock) anyMock = true

    // GPS off or no usable readings for 15 minutes: record the gap, and don't
    // check out on what was seen before it.
    if (r.elapsedMs - lastGoodElapsedMs >= GAP_MS) {
      gaps.add(longArrayOf(lastGoodElapsedMs - baseElapsedMs, r.elapsedMs - baseElapsedMs))
      // While asking, the first outside reading stays: it is the time of leaving.
      if (!asking) firstOutside = null
    }
    lastGoodElapsedMs = maxOf(lastGoodElapsedMs, r.elapsedMs)
    // The question was not answered in time: that decides it, whatever this reading says.
    answerDue(r.elapsedMs)?.let { return it }

    val cLat = centerLat
    val cLon = centerLon
    if (cLat == null || cLon == null) {
      // No check-in point was given: the first good reading is the centre.
      centerLat = r.lat
      centerLon = r.lon
      return Verdict.Wait
    }

    val d = metresBetween(cLat, cLon, r.lat, r.lon)
    when {
      // Outside even allowing for the reading's accuracy.
      d - r.accuracyM > radiusM -> {
        val first = firstOutside ?: r.also { firstOutside = it }
        if (!asking && r.elapsedMs - first.elapsedMs >= outsideMinutes * 60_000L) {
          val distance = metresBetween(cLat, cLon, first.lat, first.lon)
          if (answerMinutes <= 0) return Verdict.Leave(first, distance)
          askedAtElapsedMs = r.elapsedMs
          return Verdict.Ask(first, distance)
        }
      }
      // Back inside: cancel, and withdraw the question.
      d <= radiusM -> {
        firstOutside = null
        if (asking) {
          askedAtElapsedMs = null
          return Verdict.Back
        }
      }
      // On the edge, can't tell: changes nothing.
      else -> Unit
    }
    return Verdict.Wait
  }

  /** No answer within answer_minutes: check out (null when not asking or not yet). */
  fun answerDue(nowElapsedMs: Long): Verdict.Leave? {
    val deadline = answerDeadlineMs ?: return null
    if (nowElapsedMs < deadline) return null
    return leaveNow(ANSWER_NONE)
  }

  /** "Check out now" on the question. */
  fun checkOutNow(): Verdict.Leave? = if (asking) leaveNow(ANSWER_NOW) else null

  /** "I'm still here": stays checked in; counting starts again from zero. */
  fun stillHere() {
    askedAtElapsedMs = null
    firstOutside = null
  }

  private fun leaveNow(answer: String): Verdict.Leave? {
    val first = firstOutside ?: return null
    return Verdict.Leave(first, distanceFromCentre(first) ?: 0.0, answer)
  }

  /** The still_here request body; `r` is the reading at the tap, if any. */
  fun stillHerePayload(nowElapsedMs: Long, r: Reading?): JSONObject {
    val body = JSONObject().put("kind", kind).put("checkin_id", id)
    val elapsed = nowElapsedMs - baseElapsedMs
    if (elapsed > 0) body.put("elapsed_ms", elapsed)
    if (r != null) {
      body.put("location", "${r.lat},${r.lon}").put("accuracy_m", r.accuracyM.roundToInt())
      distanceFromCentre(r)?.let { body.put("distance_m", (it * 10).roundToInt() / 10.0) }
    }
    body.put("mock_location", r?.mock ?: false)
    return body
  }

  /** The auto_check_out request body. */
  fun payload(reason: String, r: Reading?, distanceM: Double?, answer: String? = null): JSONObject {
    val body = JSONObject().put("kind", kind).put("checkin_id", id).put("reason", reason)
    if (answer != null) body.put("answer", answer)
    if (r != null) {
      val elapsed = r.elapsedMs - baseElapsedMs
      if (elapsed > 0) body.put("elapsed_ms", elapsed)
      body
        .put("gps_time", formatLocal(r.timeMs))
        .put("location", "${r.lat},${r.lon}")
        .put("accuracy_m", r.accuracyM.roundToInt())
      if (distanceM != null) body.put("distance_m", (distanceM * 10).roundToInt() / 10.0)
    }
    body.put("mock_location", anyMock || (r?.mock ?: false))
    if (gaps.isNotEmpty()) {
      body.put(
        "gps_gaps",
        JSONArray(gaps.map { JSONObject().put("from_ms", it[0]).put("to_ms", it[1]) }),
      )
    }
    body.put("queued", false)
    return body
  }

  fun distanceFromCentre(r: Reading): Double? {
    val cLat = centerLat ?: return null
    val cLon = centerLon ?: return null
    return metresBetween(cLat, cLon, r.lat, r.lon)
  }

  fun toJson(): JSONObject =
    JSONObject()
      .put("kind", kind).put("id", id).put("mode", mode).put("label", label)
      .put("base", baseElapsedMs).put("boot", bootCount)
      .put("radius", radiusM).put("outside", outsideMinutes)
      .put("reading", readingMinutes).put("maxAcc", maxAccuracyM)
      .put("end", endElapsedMs ?: JSONObject.NULL)
      .put("cLat", centerLat ?: JSONObject.NULL).put("cLon", centerLon ?: JSONObject.NULL)
      .put("first", firstOutside?.toJson() ?: JSONObject.NULL)
      .put("lastGood", lastGoodElapsedMs)
      .put("gaps", JSONArray(gaps.map { JSONArray().put(it[0]).put(it[1]) }))
      .put("mock", anyMock)
      .put("answer", answerMinutes).put("bell", loudBell)
      .put("asked", askedAtElapsedMs ?: JSONObject.NULL)

  companion object {
    const val MODE_ON_LEAVING = "on_leaving"
    const val MODE_AT_END = "at_end"
    const val REASON_LEFT = "left_outlet"
    const val REASON_END = "shift_end"
    const val ANSWER_NONE = "no_answer"
    const val ANSWER_NOW = "check_out_now"

    /** No usable reading for this long counts as a GPS gap. */
    const val GAP_MS = 15 * 60_000L

    /**
     * From the check-in reply's auto_checkout_rule. Null for mode "none" or a
     * rule that can't be followed. `centre` is the "lat,lon" sent with the
     * check-in.
     */
    fun fromRule(
      rule: JSONObject,
      label: String,
      centre: String?,
      nowElapsedMs: Long,
      bootCount: Int,
    ): Watch? {
      val kind = rule.optString("kind")
      val id = rule.optString("id")
      val mode = rule.optString("mode")
      if (kind.isEmpty() || id.isEmpty()) return null
      val point = parsePoint(centre)
      return when (mode) {
        MODE_ON_LEAVING -> {
          val radius = rule.optInt("radius_m")
          // ask_after_minutes; outside_minutes is its 27 Dec name (same number).
          val outside = rule.optInt("ask_after_minutes", rule.optInt("outside_minutes"))
          if (radius <= 0 || outside <= 0) return null
          Watch(
            kind, id, mode, label, nowElapsedMs, bootCount,
            radius, outside,
            rule.optInt("reading_minutes", 3).coerceAtLeast(1),
            rule.optInt("max_accuracy_m", 100).coerceAtLeast(1),
            null, point?.first, point?.second,
            answerMinutes = rule.optInt("answer_minutes").coerceAtLeast(0),
            loudBell = rule.optBoolean("loud_bell"),
          )
        }
        MODE_AT_END -> {
          val server = parseServerTime(rule.optString("server_time")) ?: return null
          val end = parseServerTime(rule.optString("end_time")) ?: return null
          Watch(
            kind, id, mode, label, nowElapsedMs, bootCount,
            0, 0, 0, 0,
            nowElapsedMs + (end - server), point?.first, point?.second,
          )
        }
        else -> null
      }
    }

    fun fromJson(j: JSONObject): Watch {
      val gaps = j.optJSONArray("gaps")
      return Watch(
        j.getString("kind"), j.getString("id"), j.getString("mode"), j.optString("label"),
        j.getLong("base"), j.optInt("boot"),
        j.optInt("radius"), j.optInt("outside"), j.optInt("reading"), j.optInt("maxAcc"),
        if (j.isNull("end")) null else j.getLong("end"),
        if (j.isNull("cLat")) null else j.getDouble("cLat"),
        if (j.isNull("cLon")) null else j.getDouble("cLon"),
        j.optJSONObject("first")?.let(Reading::fromJson),
        j.optLong("lastGood", j.getLong("base")),
        if (gaps == null) mutableListOf()
        else (0 until gaps.length()).map {
          val g = gaps.getJSONArray(it)
          longArrayOf(g.getLong(0), g.getLong(1))
        }.toMutableList(),
        j.optBoolean("mock"),
        j.optInt("answer"),
        j.optBoolean("bell"),
        if (j.isNull("asked") || !j.has("asked")) null else j.getLong("asked"),
      )
    }

    fun parsePoint(value: String?): Pair<Double, Double>? {
      val parts = value?.split(",") ?: return null
      if (parts.size < 2) return null
      val lat = parts[0].trim().toDoubleOrNull() ?: return null
      val lon = parts[1].trim().toDoubleOrNull() ?: return null
      if (lat !in -90.0..90.0 || lon !in -180.0..180.0 || (lat == 0.0 && lon == 0.0)) return null
      return lat to lon
    }

    /** "2026-12-27 11:05:32" as ms. Only differences between two server times are used. */
    fun parseServerTime(value: String?): Long? {
      if (value.isNullOrBlank()) return null
      return try {
        SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US)
          .apply { timeZone = TimeZone.getTimeZone("UTC") }
          .parse(value.trim().take(19))?.time
      } catch (_: Exception) {
        null
      }
    }

    fun formatLocal(ms: Long): String =
      SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date(ms))

    fun metresBetween(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
      val rad = Math.PI / 180
      val dLat = (lat2 - lat1) * rad
      val dLon = (lon2 - lon1) * rad
      val h = sin(dLat / 2).pow(2) + cos(lat1 * rad) * cos(lat2 * rad) * sin(dLon / 2).pow(2)
      return 2 * 6_371_000.0 * asin(sqrt(h))
    }
  }
}
