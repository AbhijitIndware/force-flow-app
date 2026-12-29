package com.forceflow.checkout

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Alarms and notice buttons for the auto check-out:
 *   AT_END          end of shift / day (rule B): one reading, by the service
 *   ANSWER_DUE      "Still there?" not answered in time: check out
 *   STILL_HERE / CHECK_OUT_NOW   the buttons on the question
 *
 * The answers and ANSWER_DUE work from the saved state even when the phone
 * has stopped the service (Xiaomi, Oppo, Vivo, Realme...): the answer is
 * applied, the service is started again when Android allows it, and what
 * waits is sent from here (goAsync keeps the receiver alive meanwhile).
 */
class CheckoutAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val service = CheckoutWatchService.instance?.get()
    when (val action = intent.action) {
      CheckoutWatchService.ACTION_STILL_HERE, CheckoutWatchService.ACTION_CHECK_OUT_NOW -> {
        val kind = intent.getStringExtra(CheckoutWatchService.EXTRA_KIND) ?: return
        val id = intent.getStringExtra(CheckoutWatchService.EXTRA_ID) ?: return
        if (service != null) {
          service.answer(action, kind, id) {}
          return
        }
        val pending = goAsync()
        CheckoutActions.answer(context, action, kind, id, null) { result ->
          if (result == CheckoutActions.Answer.DONE) {
            // kick() already started the sending: wait for it before finishing.
            CheckoutActions.sendInBackground(context) { pending.finish() }
          } else {
            pending.finish()
          }
        }
      }
      CheckoutWatchService.ACTION_ANSWER_DUE -> {
        if (service != null) {
          startService(context, action)
          return
        }
        if (CheckoutActions.answersDue(context)) {
          val pending = goAsync()
          CheckoutWatchService.sync(context)
          CheckoutActions.sendInBackground(context) { pending.finish() }
        }
      }
      else -> if (CheckoutWatchService.running) startService(context, action)
    }
  }

  private fun startService(context: Context, action: String?) {
    try {
      context.startService(Intent(context, CheckoutWatchService::class.java).setAction(action))
    } catch (_: Exception) {}
  }
}
