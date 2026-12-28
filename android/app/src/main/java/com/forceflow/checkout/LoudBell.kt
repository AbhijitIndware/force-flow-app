package com.forceflow.checkout

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ContentResolver
import android.content.Context
import android.media.AudioAttributes
import android.net.Uri
import com.forceflow.R

/**
 * The "Important notices" channel (app 7.5.0): a loud bell instead of the
 * normal sound. The server sends its important pushes with channel_id
 * "loud_bell" (Salesforce Settings > Loud Bell), and the phone's own
 * "Still there?" / "You were checked out" use it when the rule says so.
 *
 * It plays as a notification sound, so the ringer mode decides: on silent or
 * vibrate it only vibrates; it never uses the alarm volume. Android fixes a
 * channel's sound when it is first made: for a new sound, use a new id.
 */
object LoudBell {
  const val CHANNEL_ID = "loud_bell"

  fun createChannel(context: Context) {
    val sound =
      Uri.Builder()
        .scheme(ContentResolver.SCHEME_ANDROID_RESOURCE)
        .authority(context.packageName)
        .appendPath("raw")
        .appendPath(context.resources.getResourceEntryName(R.raw.bell))
        .build()
    val channel =
      NotificationChannel(CHANNEL_ID, "Important notices", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Check-out reminders, approvals and other notices that must not be missed."
        setSound(
          sound,
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build(),
        )
        enableVibration(true)
        vibrationPattern = longArrayOf(0, 400, 200, 400, 200, 400)
      }
    context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
  }
}
