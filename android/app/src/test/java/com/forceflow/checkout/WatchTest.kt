package com.forceflow.checkout

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The auto check-out rules from "App change: location and time on every check-out" (7.5.0). */
class WatchTest {
  // The store: check-in point. 0.001° of latitude is about 111 m.
  private val lat = 23.0225
  private val lon = 72.5714
  private val base = 1_000_000L
  private val min = 60_000L

  private fun storeRule(radius: Int = 200, outside: Int = 10, maxAcc: Int = 100) =
    JSONObject()
      .put("kind", "store_visit").put("id", "PST-1").put("server_time", "2026-12-27 11:05:32")
      .put("mode", "on_leaving").put("radius_m", radius).put("outside_minutes", outside)
      .put("reading_minutes", 3).put("max_accuracy_m", maxAcc)

  private fun watch(rule: JSONObject = storeRule()) =
    Watch.fromRule(rule, "Shop", "$lat,$lon", base, 7)!!

  /** A reading `metresNorth` from the store, `minutes` after check-in. */
  private fun at(minutes: Long, metresNorth: Double, acc: Float = 10f, mock: Boolean = false) =
    Reading(lat + metresNorth / 111_195.0, lon, acc, base + minutes * min, 1_766_000_000_000L + minutes * min, mock)

  @Test fun modeNoneStartsNothing() {
    assertNull(Watch.fromRule(JSONObject().put("kind", "activity").put("id", "A").put("mode", "none"), "", null, base, 7))
  }

  @Test fun numbersComeFromTheRule() {
    val w = watch(storeRule(radius = 300, outside = 5))
    assertEquals(300, w.radiusM)
    assertEquals(5, w.outsideMinutes)
    assertEquals(3 * min, w.readingIntervalMs)
  }

  @Test fun leavesAfterTenMinutesOutsideWithTheTimeOfTheFirstOutsideReading() {
    val w = watch()
    assertTrue(w.onReading(at(3, 20.0)) is Watch.Verdict.Wait)
    assertTrue(w.onReading(at(6, 340.0)) is Watch.Verdict.Wait) // first outside
    assertTrue(w.onReading(at(9, 600.0)) is Watch.Verdict.Wait)
    assertTrue(w.onReading(at(12, 800.0)) is Watch.Verdict.Wait)
    val v = w.onReading(at(16, 900.0))
    assertTrue(v is Watch.Verdict.Leave)
    v as Watch.Verdict.Leave
    assertEquals(base + 6 * min, v.reading.elapsedMs)
    assertEquals(340.0, v.distanceM, 2.0)
    val body = w.payload(Watch.REASON_LEFT, v.reading, v.distanceM)
    assertEquals(6 * min, body.getLong("elapsed_ms"))
    assertEquals("left_outlet", body.getString("reason"))
    assertEquals("PST-1", body.getString("checkin_id"))
    assertFalse(body.getBoolean("mock_location"))
    assertFalse(body.has("gps_gaps"))
  }

  @Test fun comingBackInsideCancels() {
    val w = watch()
    w.onReading(at(3, 300.0))
    w.onReading(at(6, 300.0))
    w.onReading(at(8, 50.0)) // back in
    assertTrue(w.onReading(at(14, 300.0)) is Watch.Verdict.Wait) // a new 10 minutes starts here
    assertTrue(w.onReading(at(20, 300.0)) is Watch.Verdict.Wait)
    assertTrue(w.onReading(at(24, 300.0)) is Watch.Verdict.Leave)
  }

  @Test fun theReadingsAccuracyIsAllowedFor() {
    val w = watch()
    // 250 m away but ±80 m: could be inside, so not outside.
    w.onReading(at(3, 250.0, acc = 80f))
    assertNull(w.firstOutside)
    w.onReading(at(4, 350.0, acc = 80f))
    assertNotNull(w.firstOutside)
  }

  @Test fun vagueReadingsAreIgnored() {
    val w = watch()
    w.onReading(at(3, 900.0, acc = 500f))
    assertNull(w.firstOutside)
  }

  @Test fun aGpsGapIsRecordedAndStopsACheckOutOnOldReadings() {
    val w = watch()
    w.onReading(at(3, 300.0)) // outside
    // nothing for 20 minutes
    w.onReading(at(23, 300.0))
    assertEquals(1, w.gaps.size)
    assertEquals(3 * min, w.gaps[0][0])
    assertEquals(23 * min, w.gaps[0][1])
    assertEquals(base + 23 * min, w.firstOutside!!.elapsedMs) // starts again after the gap
    val v = w.onReading(at(33, 300.0)) as Watch.Verdict.Leave
    val gaps = w.payload(Watch.REASON_LEFT, v.reading, v.distanceM).getJSONArray("gps_gaps")
    assertEquals(3 * min, gaps.getJSONObject(0).getLong("from_ms"))
  }

  @Test fun fakeGpsIsFlagged() {
    val w = watch()
    w.onReading(at(3, 20.0, mock = true))
    w.onReading(at(6, 300.0))
    val v = w.onReading(at(16, 300.0)) as Watch.Verdict.Leave
    assertTrue(w.payload(Watch.REASON_LEFT, v.reading, v.distanceM).getBoolean("mock_location"))
  }

  @Test fun noCheckInPointMeansTheFirstReadingIsTheCentre() {
    val w = Watch.fromRule(storeRule(), "Shop", null, base, 7)!!
    w.onReading(at(1, 1000.0))
    assertEquals(lat + 1000.0 / 111_195.0, w.centerLat!!, 1e-9)
  }

  @Test fun atEndUsesTheServerClockDifference() {
    val rule =
      JSONObject().put("kind", "promoter_shift").put("id", "PAL-9")
        .put("server_time", "2026-12-27 09:51:04").put("mode", "at_end")
        .put("end_time", "2026-12-27 20:00:00")
    val w = Watch.fromRule(rule, "Shop", "$lat,$lon", base, 7)!!
    val tenHoursEightMinutes = ((10 * 60 + 8) * 60 + 56) * 1000L
    assertEquals(base + tenHoursEightMinutes, w.endElapsedMs)
    val r = at(608, 5000.0)
    val body = w.payload(Watch.REASON_END, r, w.distanceFromCentre(r))
    assertEquals("shift_end", body.getString("reason"))
    assertEquals(5000.0, body.getDouble("distance_m"), 5.0)
  }

  @Test fun survivesBeingSavedAndLoaded() {
    val w = watch()
    w.onReading(at(3, 300.0))
    w.onReading(at(30, 300.0))
    val back = Watch.fromJson(w.toJson())
    assertEquals(w.firstOutside, back.firstOutside)
    assertEquals(w.gaps.size, back.gaps.size)
    assertEquals(w.centerLat, back.centerLat)
    assertEquals(w.radiusM, back.radiusM)
  }

  // ── "Still there?" (28 Dec 2026 note) ────────────────────────────────────

  /** Today's server rule: ask after 10 min outside, check out after 10 min with no answer. */
  private fun askingRule(ask: Int = 10, answer: Int = 10) =
    JSONObject()
      .put("kind", "store_visit").put("id", "PST-2").put("server_time", "2026-12-28 11:05:32")
      .put("mode", "on_leaving").put("radius_m", 200)
      .put("ask_after_minutes", ask).put("outside_minutes", 99).put("answer_minutes", answer)
      .put("reading_minutes", 3).put("max_accuracy_m", 100).put("loud_bell", true)

  private fun asked(): Watch {
    val w = watch(askingRule())
    w.onReading(at(3, 20.0))
    w.onReading(at(6, 340.0)) // first outside
    assertTrue(w.onReading(at(16, 400.0)) is Watch.Verdict.Ask)
    return w
  }

  @Test fun askAfterMinutesWinsOverTheOldName() {
    val w = watch(askingRule(ask = 5, answer = 7))
    assertEquals(5, w.outsideMinutes)
    assertEquals(7, w.answerMinutes)
    assertTrue(w.loudBell)
  }

  @Test fun asksFirstThenNoAnswerChecksOutAtTheFirstOutsideReading() {
    val w = asked()
    assertTrue(w.asking)
    assertEquals(base + 26 * min, w.answerDeadlineMs)
    // Still outside, still within the answer time: nothing more.
    assertTrue(w.onReading(at(19, 500.0)) is Watch.Verdict.Wait)
    assertNull(w.answerDue(base + 25 * min))
    val v = w.answerDue(base + 26 * min)!!
    assertEquals(Watch.ANSWER_NONE, v.answer)
    assertEquals(base + 6 * min, v.reading.elapsedMs)
    val body = w.payload(Watch.REASON_LEFT, v.reading, v.distanceM, v.answer)
    assertEquals("no_answer", body.getString("answer"))
    assertEquals(6 * min, body.getLong("elapsed_ms"))
  }

  @Test fun aReadingAfterTheDeadlineChecksOutToo() {
    val w = asked()
    val v = w.onReading(at(27, 30.0)) // back, but too late
    assertTrue(v is Watch.Verdict.Leave)
    assertEquals(Watch.ANSWER_NONE, (v as Watch.Verdict.Leave).answer)
  }

  @Test fun checkOutNowUsesTheFirstOutsideReading() {
    val w = asked()
    val v = w.checkOutNow()!!
    assertEquals(Watch.ANSWER_NOW, v.answer)
    assertEquals(base + 6 * min, v.reading.elapsedMs)
    assertEquals(340.0, v.distanceM, 2.0)
  }

  @Test fun backInsideWithdrawsTheQuestion() {
    val w = asked()
    assertTrue(w.onReading(at(19, 30.0)) is Watch.Verdict.Back)
    assertFalse(w.asking)
    assertNull(w.answerDue(base + 60 * min))
    assertNull(w.checkOutNow())
  }

  @Test fun stillHereCountsAgainFromZero() {
    val w = asked()
    w.stillHere()
    assertFalse(w.asking)
    val body = w.stillHerePayload(base + 17 * min, at(17, 450.0))
    assertEquals(17 * min, body.getLong("elapsed_ms"))
    assertEquals(450.0, body.getDouble("distance_m"), 2.0)
    assertEquals("PST-2", body.getString("checkin_id"))
    // Still outside: a new first outside reading, asked again only 10 minutes after it.
    assertTrue(w.onReading(at(19, 450.0)) is Watch.Verdict.Wait)
    assertTrue(w.onReading(at(28, 450.0)) is Watch.Verdict.Wait)
    assertTrue(w.onReading(at(29, 450.0)) is Watch.Verdict.Ask)
    assertEquals(base + 19 * min, w.firstOutside!!.elapsedMs)
  }

  @Test fun stillHereWithoutALocation() {
    val w = asked()
    w.stillHere()
    val body = w.stillHerePayload(base + 17 * min, null)
    assertFalse(body.has("location"))
    assertFalse(body.has("distance_m"))
  }

  @Test fun aGpsGapWhileAskingKeepsTheTimeOfLeaving() {
    val w = asked()
    val v = w.onReading(at(40, 500.0)) as Watch.Verdict.Leave
    assertEquals(1, w.gaps.size)
    assertEquals(base + 6 * min, v.reading.elapsedMs)
    assertTrue(w.payload(Watch.REASON_LEFT, v.reading, v.distanceM, v.answer).has("gps_gaps"))
  }

  @Test fun theQuestionSurvivesARestartOfTheService() {
    val w = asked()
    val back = Watch.fromJson(w.toJson())
    assertTrue(back.asking)
    assertEquals(w.answerDeadlineMs, back.answerDeadlineMs)
    assertTrue(back.loudBell)
    assertEquals(10, back.answerMinutes)
  }
}
