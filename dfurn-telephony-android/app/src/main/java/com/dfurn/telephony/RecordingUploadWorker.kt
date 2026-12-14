package com.dfurn.telephony

import android.content.Context
import android.util.Log
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.io.File
import java.util.concurrent.TimeUnit

/**
 * Durable background worker backed by Android WorkManager.
 * Staged audio files are persisted inside filesDir/pending_uploads so uploads
 * and Gemini verbatim transcriptions survive app termination, network drops,
 * Doze mode, or transient AI service errors.
 */
class RecordingUploadWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    companion object {
        private const val TAG = "DfurnUploadWorker"
        private const val RETRY_PREFS = "dfurn_upload_retry_state"

        private const val KEY_STAGED_PATH = "stagedPath"
        private const val KEY_PHONE = "phoneNumber"
        private const val KEY_DURATION = "durationSeconds"
        private const val KEY_REP_NAME = "repName"
        private const val KEY_START_MS = "callStartTime"
        private const val KEY_END_MS = "callEndTime"
        private const val KEY_LEAD_ID = "leadId"
        private const val KEY_COMPANY = "companyName"
        private const val KEY_SESSION_ID = "existingSessionId"

        fun enqueue(
            context: Context,
            sourceFile: File,
            phoneNumber: String,
            durationSeconds: Int,
            repName: String,
            callStartTime: Long,
            callEndTime: Long,
            leadId: String?,
            companyName: String?,
            existingSessionId: String? = null
        ) {
            if (!sourceFile.exists() || sourceFile.length() < 512L) return

            val appCtx = context.applicationContext
            val stageDir = File(appCtx.filesDir, "pending_uploads")
            if (!stageDir.exists()) stageDir.mkdirs()

            val ext = sourceFile.extension.ifBlank { "m4a" }
            val safeDigits = phoneNumber.replace("\\D".toRegex(), "").takeLast(10).ifBlank { "rec" }
            val stagedFile = File(stageDir, "up_${safeDigits}_${System.currentTimeMillis()}.$ext")

            try {
                sourceFile.copyTo(stagedFile, overwrite = true)
                val isAppCacheTemp = sourceFile.absolutePath.startsWith(appCtx.cacheDir.absolutePath) &&
                    (sourceFile.name.startsWith("picked_rec_") ||
                        sourceFile.name.startsWith("shared_call_") ||
                        sourceFile.name.startsWith("dfurn_memo_") ||
                        sourceFile.name.startsWith("ms_"))
                if (isAppCacheTemp && stagedFile.exists() && stagedFile.length() >= 512L) {
                    sourceFile.delete()
                }
            } catch (e: Exception) {
                Log.w(TAG, "Staging copy warning, using original path: ${e.message}")
            }

            val targetFile = if (stagedFile.exists() && stagedFile.length() >= 512L) stagedFile else sourceFile

            val input = Data.Builder()
                .putString(KEY_STAGED_PATH, targetFile.absolutePath)
                .putString(KEY_PHONE, phoneNumber)
                .putInt(KEY_DURATION, durationSeconds)
                .putString(KEY_REP_NAME, repName)
                .putLong(KEY_START_MS, callStartTime)
                .putLong(KEY_END_MS, callEndTime)
                .putString(KEY_LEAD_ID, leadId ?: "")
                .putString(KEY_COMPANY, companyName ?: phoneNumber)
                .putString(KEY_SESSION_ID, existingSessionId ?: "")
                .build()

            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val workRequest = OneTimeWorkRequestBuilder<RecordingUploadWorker>()
                .setInputData(input)
                .setConstraints(constraints)
                .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 20, TimeUnit.SECONDS)
                .build()

            val uniqueKey = "upload_${safeDigits}_${callEndTime}_${targetFile.name.hashCode()}"
            WorkManager.getInstance(appCtx).enqueueUniqueWork(
                uniqueKey,
                ExistingWorkPolicy.KEEP,
                workRequest
            )
            Log.i(TAG, "Enqueued durable background upload for ${targetFile.name} ($phoneNumber)")
        }
    }

    override suspend fun doWork(): Result {
        SupabaseCloudClient.init(applicationContext)
        val stagedPath = inputData.getString(KEY_STAGED_PATH) ?: return Result.failure()
        val file = File(stagedPath)
        if (!file.exists() || file.length() < 512L) {
            return Result.success()
        }

        val phone = inputData.getString(KEY_PHONE) ?: ""
        val duration = inputData.getInt(KEY_DURATION, 0)
        val repName = inputData.getString(KEY_REP_NAME) ?: "Field Agent"
        val startMs = inputData.getLong(KEY_START_MS, 0L)
        val endMs = inputData.getLong(KEY_END_MS, 0L)
        val leadId = inputData.getString(KEY_LEAD_ID)?.takeIf { it.isNotBlank() }
        val company = inputData.getString(KEY_COMPANY)?.takeIf { it.isNotBlank() } ?: phone

        val retryPrefs = applicationContext.getSharedPreferences(RETRY_PREFS, Context.MODE_PRIVATE)
        val retryKeySession = "sess_${file.name}"
        val retryKeyUrl = "url_${file.name}"

        val priorSessionId = inputData.getString(KEY_SESSION_ID)?.takeIf { it.isNotBlank() }
            ?: retryPrefs.getString(retryKeySession, null)?.takeIf { it.isNotBlank() }
        val priorStorageUrl = retryPrefs.getString(retryKeyUrl, null)?.takeIf { it.startsWith("http") || it.startsWith("/api/telephony/media") }

        val res = SupabaseCloudClient.processAndSaveRecording(
            context = applicationContext,
            audioFile = file,
            phoneNumber = phone,
            knownLeadId = leadId,
            companyName = company,
            contactPerson = null,
            durationSeconds = duration,
            repName = repName,
            callStartTime = startMs,
            callEndTime = endMs,
            existingSessionId = priorSessionId,
            preUploadedRecordingUrl = priorStorageUrl
        )

        val detail = res.getOrNull()
        if (detail != null) {
            val uploadedToCloud = !detail.recordingUrl.isNullOrBlank() && (detail.recordingUrl.startsWith("http") || detail.recordingUrl.startsWith("/api/telephony/media"))
            val transcriptReady = !detail.transcription.isNullOrBlank() &&
                !detail.transcription.contains("Pending retry:", ignoreCase = true)

            if (detail.id.isNotBlank()) {
                retryPrefs.edit().putString(retryKeySession, detail.id).apply()
            }
            if (uploadedToCloud && detail.recordingUrl != null) {
                retryPrefs.edit().putString(retryKeyUrl, detail.recordingUrl).apply()
            }

            if (uploadedToCloud && transcriptReady) {
                Log.i(TAG, "Durable worker completed cleanly for $phone (session=${detail.id})")
                retryPrefs.edit().remove(retryKeySession).remove(retryKeyUrl).apply()
                if (file.absolutePath.contains("pending_uploads")) {
                    file.delete()
                }
                ActivityLogger.logEvent(
                    context = applicationContext,
                    eventType = "CALL_TRANSCRIBED",
                    description = "Backend call audio processed for $phone",
                    leadId = leadId,
                    leadName = company
                )
                return Result.success()
            }

            if (runAttemptCount < 8) {
                Log.w(TAG, "Scheduling retry attempt=${runAttemptCount + 1} (cloud=$uploadedToCloud, gemini=$transcriptReady)")
                return Result.retry()
            }

            CrashReporter.recordNonFatal(
                "recording_upload_exhausted",
                Exception("Upload exhausted after 8 attempts (cloud=$uploadedToCloud, gemini=$transcriptReady)")
            )
            return Result.failure()
        }

        val err = res.exceptionOrNull()
        return if (runAttemptCount < 8) {
            Log.w(TAG, "Worker error on attempt ${runAttemptCount + 1}: ${err?.message}")
            Result.retry()
        } else {
            if (err != null) CrashReporter.recordNonFatal("recording_upload_failed", err)
            Result.failure()
        }
    }
}
