package com.dfurn.telephony.data.sync

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.dfurn.telephony.CrashReporter
import com.dfurn.telephony.SupabaseCloudClient
import com.dfurn.telephony.data.local.DfurnDatabase
import com.dfurn.telephony.data.local.PendingMutationEntity
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class MutationSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    companion object {
        private const val UNIQUE_WORK_NAME = "dfurn_offline_mutation_sync"

        suspend fun enqueueMutation(
            context: Context,
            type: String,
            leadId: String,
            payload: JSONObject
        ) {
            val db = DfurnDatabase.getInstance(context.applicationContext)
            db.pendingMutationDao().enqueue(
                PendingMutationEntity(
                    type = type,
                    leadId = leadId,
                    payloadJson = payload.toString()
                )
            )
            scheduleFlush(context.applicationContext)
        }

        fun scheduleFlush(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = OneTimeWorkRequestBuilder<MutationSyncWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
                UNIQUE_WORK_NAME,
                ExistingWorkPolicy.REPLACE,
                req
            )
        }
    }

    override suspend fun doWork(): Result {
        SupabaseCloudClient.init(applicationContext)
        val dao = DfurnDatabase.getInstance(applicationContext).pendingMutationDao()
        val pending = dao.getPending()
        if (pending.isEmpty()) return Result.success()

        var anyRetryableFailure = false
        for (item in pending) {
            val payload = try { JSONObject(item.payloadJson) } catch (_: Exception) {
                dao.deleteById(item.id)
                continue
            }
            val res: kotlin.Result<Any> = when (item.type) {
                "STATUS_UPDATE" -> SupabaseCloudClient.updateLeadStatus(
                    leadId = item.leadId,
                    newStatus = payload.optString("status"),
                    changedBy = payload.optString("changedBy", "Field Agent"),
                    userRole = payload.optString("userRole", "SALES"),
                    note = payload.optString("note").takeIf { it.isNotBlank() },
                    nextFollowUpAt = payload.optString("nextFollowUpAt").takeIf { it.isNotBlank() },
                    contactChannel = payload.optString("contactChannel").takeIf { it.isNotBlank() }
                )
                "ADD_NOTE" -> SupabaseCloudClient.addPersistentNote(
                    leadId = item.leadId,
                    note = payload.optString("note"),
                    changedBy = payload.optString("changedBy", "Field Agent"),
                    userRole = payload.optString("userRole", "SALES")
                )
                "TOGGLE_DNC" -> SupabaseCloudClient.toggleDoNotCall(
                    leadId = item.leadId,
                    doNotCall = payload.optBoolean("doNotCall", true),
                    reason = payload.optString("reason", "USER_OPT_OUT"),
                    changedBy = payload.optString("changedBy", "Field Agent"),
                    userRole = payload.optString("userRole", "SALES")
                )
                "SUBMIT_DISPOSITION" -> SupabaseCloudClient.submitCallDispositionDirect(
                    sessionId = payload.optString("sessionId").takeIf { it.isNotBlank() },
                    phoneNumber = payload.optString("phoneNumber").takeIf { it.isNotBlank() },
                    outcome = payload.optString("outcome"),
                    quickNotes = payload.optString("quickNotes").takeIf { it.isNotBlank() }
                )
                "LOG_OUTREACH" -> SupabaseCloudClient.logOutreach(
                    leadId = item.leadId,
                    channel = payload.optString("channel", "WHATSAPP"),
                    recipientPhone = payload.optString("recipientPhone"),
                    messageContent = payload.optString("messageContent"),
                    templateType = payload.optString("templateType", "CUSTOM"),
                    repName = payload.optString("repName", "Field Sales Rep")
                )
                else -> {
                    dao.deleteById(item.id)
                    continue
                }
            }

            if (res.isSuccess) {
                dao.deleteById(item.id)
            } else {
                val msg = res.exceptionOrNull()?.message ?: ""
                if (msg.contains("UNAUTHORIZED_401")) {
                    return Result.failure()
                }
                if (item.attempts >= 5 || msg.contains("HTTP 400") || msg.contains("HTTP 403") || msg.contains("HTTP 404")) {
                    CrashReporter.recordNonFatal("offline_sync_drop_${item.type}", Exception(msg))
                    dao.deleteById(item.id)
                } else {
                    dao.incrementAttempts(item.id)
                    anyRetryableFailure = true
                }
            }
        }

        return if (anyRetryableFailure) Result.retry() else Result.success()
    }
}
