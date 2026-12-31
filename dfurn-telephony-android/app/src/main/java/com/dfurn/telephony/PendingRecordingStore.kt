package com.dfurn.telephony

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class PendingRecordingRequest(
    val phoneNumber: String,
    val leadId: String?,
    val companyName: String?,
    val durationSeconds: Int,
    val callStartTime: Long,
    val callEndTime: Long,
    val createdAt: Long
)

/**
 * Persists connected calls whose audio recording could not be auto-detected
 * so the user is cleanly prompted to select/attach the recording manually.
 */
object PendingRecordingStore {
    private const val PREF_NAME = "dfurn_pending_recordings"
    private const val KEY_QUEUE = "queue_json"

    @Synchronized
    fun enqueue(
        context: Context,
        phoneNumber: String,
        leadId: String?,
        companyName: String?,
        durationSeconds: Int,
        callStartTime: Long,
        callEndTime: Long
    ) {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val arr = try {
            JSONArray(prefs.getString(KEY_QUEUE, "[]") ?: "[]")
        } catch (_: Exception) {
            JSONArray()
        }

        val cleanDigits = phoneNumber.replace("\\D".toRegex(), "").takeLast(10)
        // Deduplicate very recent entries for the same phone within 30s
        val filtered = JSONArray()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val existingDigits = obj.optString("phoneNumber").replace("\\D".toRegex(), "").takeLast(10)
            val existingEnd = obj.optLong("callEndTime", 0L)
            if (existingDigits == cleanDigits && kotlin.math.abs(existingEnd - callEndTime) < 30_000L) {
                continue
            }
            filtered.put(obj)
        }

        val entry = JSONObject().apply {
            put("phoneNumber", phoneNumber)
            put("leadId", leadId ?: "")
            put("companyName", companyName ?: "")
            put("durationSeconds", durationSeconds)
            put("callStartTime", callStartTime)
            put("callEndTime", callEndTime)
            put("createdAt", System.currentTimeMillis())
        }
        filtered.put(entry)
        prefs.edit().putString(KEY_QUEUE, filtered.toString()).apply()
    }

    @Synchronized
    fun peekLatest(context: Context): PendingRecordingRequest? {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val arr = try {
            JSONArray(prefs.getString(KEY_QUEUE, "[]") ?: "[]")
        } catch (_: Exception) {
            return null
        }
        if (arr.length() == 0) return null
        val obj = arr.optJSONObject(arr.length() - 1) ?: return null
        return PendingRecordingRequest(
            phoneNumber = obj.optString("phoneNumber"),
            leadId = obj.optString("leadId").takeIf { it.isNotBlank() },
            companyName = obj.optString("companyName").takeIf { it.isNotBlank() },
            durationSeconds = obj.optInt("durationSeconds", 0),
            callStartTime = obj.optLong("callStartTime", 0L),
            callEndTime = obj.optLong("callEndTime", 0L),
            createdAt = obj.optLong("createdAt", 0L)
        )
    }

    @Synchronized
    fun remove(context: Context, phoneNumber: String, callEndTime: Long) {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val arr = try {
            JSONArray(prefs.getString(KEY_QUEUE, "[]") ?: "[]")
        } catch (_: Exception) {
            return
        }
        val cleanDigits = phoneNumber.replace("\\D".toRegex(), "").takeLast(10)
        val kept = JSONArray()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val d = obj.optString("phoneNumber").replace("\\D".toRegex(), "").takeLast(10)
            val end = obj.optLong("callEndTime", 0L)
            if (d == cleanDigits && (callEndTime == 0L || end == callEndTime)) {
                continue
            }
            kept.put(obj)
        }
        prefs.edit().putString(KEY_QUEUE, kept.toString()).apply()
    }
}
