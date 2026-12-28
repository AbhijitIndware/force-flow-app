package com.forceflow.checkout

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Alarms and notification buttons for the auto check-out, handed to the
 * running service:
 *   AT_END          end of shift / day (rule B): one reading
 *   ANSWER_DUE      "Still there?" not answered in time: check out
 *   STILL_HERE / CHECK_OUT_NOW   the buttons on the question
 * If the service is no longer running (app force-stopped, battery saver),
 * nothing happens here: the server closes the check-in as it does today.
 */
class CheckoutAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (val action = intent.action) {
      CheckoutWatchService.ACTION_STILL_HERE, CheckoutWatchService.ACTION_CHECK_OUT_NOW -> {
        val service = CheckoutWatchService.instance?.get() ?: return
        val kind = intent.getStringExtra(CheckoutWatchService.EXTRA_KIND) ?: return
        val id = intent.getStringExtra(CheckoutWatchService.EXTRA_ID) ?: return
        service.answer(action, kind, id)
      }
      else -> {
        if (!CheckoutWatchService.running) return
        try {
          context.startService(Intent(context, CheckoutWatchService::class.java).setAction(action))
        } catch (_: Exception) {}
      }
    }
  }
}
