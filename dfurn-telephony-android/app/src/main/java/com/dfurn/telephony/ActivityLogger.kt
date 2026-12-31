package com.dfurn.telephony

import android.content.Context
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * Fires non-blocking, DB-backed telemetry events for every meaningful Lead Manager action.
 * Automatically captures active user/employee info and latest GPS coordinates.
 */
object ActivityLogger {
    private const val TAG = "DfurnActivityLog"
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    fun logEvent(
        context: Context,
        eventType: String,
        description: String,
        leadId: String? = null,
        leadName: String? = null,
        metadata: JSONObject? = null
    ) {
        val session = AuthSessionManager.getSession(context)
        val empName = session?.name ?: "Field Agent"
        val empId = session?.employeeId
        val userId = session?.userId
        val coords = LocationTracker.lastCoordinates

        scope.launch {
            try {
                SupabaseCloudClient.insertActivityLog(
                    userId = userId,
                    employeeId = empId,
                    employeeName = empName,
                    eventType = eventType,
                    leadId = leadId,
                    leadName = leadName,
                    description = description,
                    metadata = metadata,
                    lat = coords?.first,
                    lng = coords?.second
                )
            } catch (e: Exception) {
                Log.w(TAG, "Activity log failed ($eventType): ${e.message}")
            }
        }
    }
}
