package com.dfurn.telephony

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

object AutoSmsManager {
    private const val TAG = "DfurnAutoSms"

    const val DEFAULT_CLEAN_MESSAGE =
        "Hello, we tried reaching you from D'furn Modular Systems regarding your business enquiry but could not connect. Please let us know a convenient time to speak, or view our company profile at https://dfurn.in. Regards, D'furn Modular Systems."

    fun buildSmsIntent(context: Context, rawPhone: String, targetName: String? = null): Intent? {
        val cleanNumber = rawPhone.replace("[^0-9+]".toRegex(), "").trim()
        if (cleanNumber.length < 10) return null

        val template = AuthSessionManager.getAutoSmsTemplate(context)
        val body = template.replace("{name}", targetName?.takeIf { it.isNotBlank() } ?: "there")

        return Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$cleanNumber")).apply {
            putExtra("sms_body", body)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
    }

    fun sendMissedCallSms(
        context: Context,
        rawPhone: String,
        manualOverride: Boolean = false,
        targetName: String? = null
    ): Boolean {
        val prefs = context.getSharedPreferences("dfurn_telephony_prefs", Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean("auto_sms_enabled", true)
        if (!enabled && !manualOverride) {
            Log.d(TAG, "Missed-call SMS prompt is disabled in preferences.")
            return false
        }

        val cleanNumber = rawPhone.replace("[^0-9+]".toRegex(), "").trim()
        if (cleanNumber.length < 10) {
            Log.w(TAG, "Cannot prepare SMS: invalid phone number: $rawPhone")
            return false
        }

        val smsIntent = buildSmsIntent(context, cleanNumber, targetName) ?: return false
        val bodyText = smsIntent.getStringExtra("sms_body") ?: DEFAULT_CLEAN_MESSAGE

        return try {
            if (manualOverride) {
                context.startActivity(smsIntent)
                logOutreachAndActivity(context, cleanNumber, bodyText, "Opened SMS composer for $cleanNumber")
            } else {
                val pending = PendingIntent.getActivity(
                    context,
                    cleanNumber.hashCode(),
                    smsIntent,
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
                )
                val label = targetName?.takeIf { it.isNotBlank() } ?: cleanNumber
                val noti = NotificationCompat.Builder(context, DfurnApp.ALERTS_CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.sym_call_outgoing)
                    .setContentTitle("Send Missed-Call SMS to $label")
                    .setContentText("Tap to open Messages with your D'furn follow-up template.")
                    .setContentIntent(pending)
                    .setAutoCancel(true)
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .build()
                val mgr = context.getSystemService(NotificationManager::class.java)
                mgr.notify((System.currentTimeMillis() % 10000).toInt() + 7000, noti)
                ActivityLogger.logEvent(
                    context = context,
                    eventType = "SMS_PROMPT_READY",
                    description = "Prepared missed-call SMS notification for $cleanNumber"
                )
            }
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to prepare SMS for $cleanNumber", e)
            TelephonyService.log("ERROR opening SMS composer: ${e.message}")
            false
        }
    }

    private fun logOutreachAndActivity(
        context: Context,
        cleanNumber: String,
        messageContent: String,
        activityDescription: String
    ) {
        val session = AuthSessionManager.getSession(context)
        val repName = session?.name ?: "Field Sales Rep"
        CoroutineScope(Dispatchers.IO).launch {
            ApiClient.logOutreach(
                leadId = "PHONE-$cleanNumber",
                channel = "SMS",
                recipientPhone = cleanNumber,
                messageContent = messageContent,
                templateType = "MISSED_CALL_SMS",
                repName = repName
            )
        }
        ActivityLogger.logEvent(
            context = context,
            eventType = "SMS_OPENED",
            description = activityDescription
        )
    }
}
