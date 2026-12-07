package com.dfurn.telephony

import android.content.Context
import android.os.Build
import android.telephony.SmsManager
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

object AutoSmsManager {
    private const val TAG = "DfurnAutoSms"

    const val DEFAULT_CLEAN_MESSAGE =
        "Hello, we tried reaching you from D'furn Modular Systems regarding your business enquiry but could not connect. Please let us know a convenient time to speak, or view our company profile at https://dfurn.in. Regards, D'furn Modular Systems."

    fun sendMissedCallSms(context: Context, rawPhone: String, manualOverride: Boolean = false): Boolean {
        val prefs = context.getSharedPreferences("dfurn_telephony_prefs", Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean("auto_sms_enabled", true)
        if (!enabled && !manualOverride) {
            Log.d(TAG, "Auto-SMS is disabled in preferences.")
            return false
        }

        val cleanNumber = rawPhone.replace("[^0-9+]".toRegex(), "").trim()
        if (cleanNumber.length < 10) {
            Log.w(TAG, "Cannot send SMS: invalid phone number: $rawPhone")
            return false
        }

        return try {
            val customMessage = prefs.getString("auto_sms_template", DEFAULT_CLEAN_MESSAGE) ?: DEFAULT_CLEAN_MESSAGE
            val smsManager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                context.getSystemService(SmsManager::class.java) ?: @Suppress("DEPRECATION") SmsManager.getDefault()
            } else {
                @Suppress("DEPRECATION")
                SmsManager.getDefault()
            }

            val parts = smsManager.divideMessage(customMessage)
            smsManager.sendMultipartTextMessage(cleanNumber, null, parts, null, null)

            Log.i(TAG, "Auto-SMS successfully dispatched to $cleanNumber")
            TelephonyService.log("Auto-SMS sent to $cleanNumber")

            val session = AuthSessionManager.getSession(context)
            val repName = session?.name ?: "Field Sales Rep"

            CoroutineScope(Dispatchers.IO).launch {
                ApiClient.logOutreach(
                    leadId = "PHONE-$cleanNumber",
                    channel = "SMS",
                    recipientPhone = cleanNumber,
                    messageContent = customMessage,
                    templateType = "MISSED_CALL_AUTO_SMS",
                    repName = repName
                )
            }
            ActivityLogger.logEvent(
                context = context,
                eventType = "SMS_SENT",
                description = "Dispatched missed-call auto-SMS to $cleanNumber"
            )

            true
        } catch (e: SecurityException) {
            Log.e(TAG, "SEND_SMS permission not granted", e)
            TelephonyService.log("ERROR: SEND_SMS permission denied")
            false
        } catch (e: Exception) {
            Log.e(TAG, "Failed to send Auto-SMS to $cleanNumber", e)
            TelephonyService.log("ERROR sending Auto-SMS: ${e.message}")
            false
        }
    }
}
