package com.dfurn.telephony

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.provider.CallLog
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/**
 * Pure DB-Native Field CRM Service:
 * Monitors calls in real time, starts & stops call audio capture synchronously
 * with call state transitions (OFFHOOK -> IDLE), silently processes recordings
 * in the backend, tracks manager GPS pings, and prompts only when manual attach is needed.
 */
class TelephonyService : Service() {

    companion object {
        const val TAG = "DfurnFieldService"
        const val CHANNEL_ID = "dfurn_telephony_channel"
        const val PROMPT_CHANNEL_ID = "dfurn_attach_prompt_channel"
        const val NOTIFICATION_ID = 1001

        const val ACTION_START = "com.dfurn.telephony.ACTION_START"
        const val ACTION_STOP = "com.dfurn.telephony.ACTION_STOP"
        const val ACTION_DIAL = "com.dfurn.telephony.ACTION_DIAL"
        const val ACTION_SET_DUTY = "com.dfurn.telephony.ACTION_SET_DUTY"

        @Volatile
        var isRunning: Boolean = false
            private set

        @Volatile
        var isStopping: Boolean = false

        var onLogEvent: ((message: String) -> Unit)? = null
        var onPendingRecordingNeeded: ((request: PendingRecordingRequest) -> Unit)? = null

        fun log(msg: String) {
            Log.i(TAG, msg)
            onLogEvent?.invoke(msg)
        }
    }

    private data class CallMetadataSnapshot(
        val phoneNumber: String,
        val leadId: String?,
        val companyName: String?
    )

    private val serviceScope = CoroutineScope(Dispatchers.Main + SupervisorJob())
    private var callStateTracker: CallStateTracker? = null
    private var recordingObserver: RecordingObserver? = null
    private var locationTracker: LocationTracker? = null
    private var overlayManager: OverlayManager? = null

    private var repName: String = "Field Agent"
    @Volatile private var activeCompanyName: String? = null
    @Volatile private var activeLeadId: String? = null

    private val callMetadataByEndTime = ConcurrentHashMap<Long, CallMetadataSnapshot>()

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        ApiClient.init(applicationContext)
        createNotificationChannels()
        loadSessionRepName()

        overlayManager = OverlayManager(this, serviceScope)

        callStateTracker = CallStateTracker(
            context = this,
            onIncomingRinging = { incomingNumber -> handleIncomingRinging(incomingNumber) },
            onCallEndedRealtime = { phoneNumber, _, _, _, callEndTime ->
                callMetadataByEndTime[callEndTime] = CallMetadataSnapshot(
                    phoneNumber = phoneNumber,
                    leadId = activeLeadId,
                    companyName = activeCompanyName
                )
            },
            onCallEnded = { phoneNumber, sessionId, durationSeconds, callStartTime, callEndTime ->
                handleCallEnded(phoneNumber, sessionId, durationSeconds, callStartTime, callEndTime)
            }
        )
        callStateTracker?.startListening()

        recordingObserver = RecordingObserver(
            context = applicationContext,
            scope = serviceScope,
            onRecordingFound = { file, phone, cloudSessId, duration, startTime, endTime, leadId, companyName ->
                handleRecordingFoundSilently(file, phone, cloudSessId, duration, startTime, endTime, leadId, companyName)
            },
            onRecordingNotFound = { phone, _, duration, startTime, endTime, leadId, companyName ->
                handleRecordingMissing(phone, duration, startTime, endTime, leadId, companyName)
            }
        )
        recordingObserver?.startWatching()

        locationTracker = LocationTracker(applicationContext, serviceScope)
        val session = AuthSessionManager.getSession(applicationContext)
        val allowDutyGps = session != null && !session.role.equals("SUPER_ADMIN", ignoreCase = true) && !session.employeeId.isNullOrBlank()
        if (allowDutyGps && AuthSessionManager.isOnDuty(applicationContext)) {
            locationTracker?.startTracking()
        }

        isStopping = false
        isRunning = true
        log(if (allowDutyGps && AuthSessionManager.isOnDuty(applicationContext)) "On Duty" else "Off Duty")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        loadSessionRepName()
        val action = intent?.action
        if (action == ACTION_STOP) {
            isStopping = true
            locationTracker?.stopTracking()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }

        isStopping = false
        val session = AuthSessionManager.getSession(applicationContext)
        val allowDutyGps = session != null && !session.role.equals("SUPER_ADMIN", ignoreCase = true) && !session.employeeId.isNullOrBlank()
        val onDutyNow = allowDutyGps && AuthSessionManager.isOnDuty(applicationContext)
        val notificationText = when {
            !allowDutyGps -> "Active ($repName)"
            onDutyNow -> "On Duty ($repName)"
            else -> "Off Duty ($repName)"
        }
        val notification = buildNotification(notificationText)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            var fgsTypes = ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            val hasLoc = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
            if (hasLoc) {
                fgsTypes = fgsTypes or ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
            }
            val hasPhone = ContextCompat.checkSelfPermission(this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED &&
                ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED
            if (hasPhone) {
                fgsTypes = fgsTypes or ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL
            }
            try {
                startForeground(NOTIFICATION_ID, notification, fgsTypes)
            } catch (_: SecurityException) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
            }
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        if (onDutyNow) {
            locationTracker?.startTracking()
        } else {
            locationTracker?.stopTracking()
        }

        if (action == ACTION_SET_DUTY) {
            val dutyActive = allowDutyGps && intent.getBooleanExtra("onDuty", AuthSessionManager.isOnDuty(applicationContext))
            if (dutyActive) {
                locationTracker?.startTracking()
                log("On Duty")
            } else {
                locationTracker?.stopTracking()
                log("Off Duty")
            }
            val notiMgr = getSystemService(NotificationManager::class.java)
            notiMgr.notify(
                NOTIFICATION_ID,
                buildNotification(if (dutyActive) "On Duty ($repName)" else "Off Duty ($repName)")
            )
        }

        if (action == ACTION_DIAL) {
            val number = intent.getStringExtra("number")
            val sessionId = intent.getStringExtra("sessionId")
            val company = intent.getStringExtra("company")
            val leadId = intent.getStringExtra("leadId")
            if (!number.isNullOrEmpty()) {
                initiateDial(number, sessionId, company, leadId)
            }
        }

        return START_STICKY
    }

    fun initiateDial(number: String, sessionId: String?, company: String? = null, leadId: String? = null) {
        activeCompanyName = company
        activeLeadId = leadId
        log("Dialing ${company ?: number} ($number)")
        callStateTracker?.setActiveSession(number, sessionId)

        ActivityLogger.logEvent(
            context = this,
            eventType = "CALL_INITIATED",
            description = "Initiated mobile call to ${company ?: number} ($number)",
            leadId = leadId,
            leadName = company
        )

        try {
            val cleanDigits = number.replace("[^0-9+]".toRegex(), "")
            val dialIntent = Intent(Intent.ACTION_CALL).apply {
                data = Uri.parse("tel:$cleanDigits")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            startActivity(dialIntent)
        } catch (e: SecurityException) {
            log("ERROR: CALL_PHONE permission not granted!")
        } catch (e: Exception) {
            log("ERROR launching dialer: ${e.message}")
        }
    }

    private fun handleIncomingRinging(incomingNumber: String) {
        log("Incoming call: $incomingNumber")
        serviceScope.launch(Dispatchers.IO) {
            val result = ApiClient.lookupLead(incomingNumber)
            if (result.found && !result.companyName.isNullOrBlank()) {
                activeCompanyName = result.companyName
                val title = result.businessTitle ?: "Commercial Lead"
                serviceScope.launch(Dispatchers.Main) {
                    overlayManager?.showIncomingCallerId(
                        companyName = result.companyName,
                        businessTitle = title,
                        contactPerson = result.contactPerson
                    )
                }
            }
        }
    }

    data class CallLogSnapshot(
        val phoneNumber: String,
        val durationSeconds: Int,
        val callTypeInt: Int,
        val callDateMillis: Long
    )

    private suspend fun resolveCallLogSnapshot(knownPhone: String): CallLogSnapshot? {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) {
            return null
        }

        val cleanPhone = knownPhone.replace("[^0-9]".toRegex(), "").takeLast(10)

        val waitIntervals = listOf(0L, 200L, 400L)
        for (waitMs in waitIntervals) {
            if (waitMs > 0L) delay(waitMs)
            try {
                val cursor = contentResolver.query(
                    CallLog.Calls.CONTENT_URI,
                    arrayOf(
                        CallLog.Calls.NUMBER,
                        CallLog.Calls.DURATION,
                        CallLog.Calls.TYPE,
                        CallLog.Calls.DATE
                    ),
                    null,
                    null,
                    "${CallLog.Calls.DATE} DESC"
                )

                cursor?.use {
                    var count = 0
                    while (it.moveToNext() && count < 5) {
                        count++
                        val number = it.getString(it.getColumnIndexOrThrow(CallLog.Calls.NUMBER)) ?: ""
                        val cleanLogNumber = number.replace("[^0-9]".toRegex(), "").takeLast(10)
                        val callDate = it.getLong(it.getColumnIndexOrThrow(CallLog.Calls.DATE))
                        val isRecent = (System.currentTimeMillis() - callDate) < 120_000

                        if (isRecent && cleanLogNumber.isNotEmpty() && (cleanPhone.isEmpty() || cleanLogNumber.endsWith(cleanPhone))) {
                            val duration = it.getInt(it.getColumnIndexOrThrow(CallLog.Calls.DURATION))
                            val type = it.getInt(it.getColumnIndexOrThrow(CallLog.Calls.TYPE))
                            return CallLogSnapshot(number, duration, type, callDate)
                        }
                    }
                }
            } catch (e: Exception) {
                Log.w(TAG, "CallLog query failed: ${e.message}")
            }
        }
        return null
    }

    private fun handleCallEnded(
        phoneNumber: String,
        sessionId: String?,
        durationSeconds: Int,
        callStartTime: Long = 0L,
        callEndTime: Long = 0L
    ) {
        val snapshotMeta = callMetadataByEndTime.remove(callEndTime)

        activeCompanyName = null
        activeLeadId = null

        serviceScope.launch(Dispatchers.IO) {
            val logSnapshot = resolveCallLogSnapshot(phoneNumber)
            val resolvedPhone = phoneNumber.ifBlank { logSnapshot?.phoneNumber ?: "" }
            val resolvedCompany = snapshotMeta?.companyName
            val resolvedLeadId = snapshotMeta?.leadId
            val actualDuration = logSnapshot?.durationSeconds
            val effectiveDuration = actualDuration ?: durationSeconds
            val isUnanswered = (actualDuration == 0) || (actualDuration == null && durationSeconds < 2)

            log("Call completed (${effectiveDuration}s). Synced.")

            serviceScope.launch(Dispatchers.Main) {
                overlayManager?.showPostCallHud(
                    phoneNumber = resolvedPhone,
                    sessionId = sessionId,
                    companyName = resolvedCompany,
                    durationSeconds = effectiveDuration
                )
            }

            updateDailyStats(effectiveDuration)

            if (resolvedPhone.isNotBlank()) {
                ActivityLogger.logEvent(
                    context = this@TelephonyService,
                    eventType = "CALL_ENDED",
                    description = "Call ${if (isUnanswered) "unanswered" else "connected ${effectiveDuration}s"} with $resolvedPhone",
                    leadId = resolvedLeadId,
                    leadName = resolvedCompany
                )

                if (isUnanswered) {
                    val lookup = ApiClient.lookupLead(resolvedPhone)
                    if (lookup.doNotCall) {
                        log("Skipped Auto-SMS for $resolvedPhone (DNC / Opted Out)")
                        ActivityLogger.logEvent(
                            context = this@TelephonyService,
                            eventType = "DNC_BLOCKED_AUTO_SMS",
                            description = "Blocked automated missed-call SMS to $resolvedPhone (DNC suppression active)",
                            leadId = resolvedLeadId,
                            leadName = resolvedCompany
                        )
                    } else {
                        AutoSmsManager.sendMissedCallSms(
                            context = this@TelephonyService,
                            rawPhone = resolvedPhone,
                            manualOverride = false,
                            targetName = resolvedCompany
                        )
                    }
                }

                val postLogRes = ApiClient.postCallLog(
                    phoneNumber = resolvedPhone,
                    durationSeconds = effectiveDuration,
                    callType = if (isUnanswered) "Unanswered" else "Outgoing",
                    repName = repName,
                    callStartTime = callStartTime,
                    callEndTime = callEndTime,
                    knownLeadId = resolvedLeadId,
                    knownCompanyName = resolvedCompany
                )
                val cloudSessionId = postLogRes.getOrNull()

                if (!isUnanswered && effectiveDuration > 0) {
                    Log.i(TAG, "Starting instant ODialer audio match for $resolvedPhone")
                    recordingObserver?.scanForRecentRecording(
                        phoneNumber = resolvedPhone,
                        sessionId = cloudSessionId ?: sessionId,
                        durationSeconds = effectiveDuration,
                        callStartTime = callStartTime,
                        callEndTime = callEndTime,
                        leadId = resolvedLeadId,
                        companyName = resolvedCompany
                    )
                }
            }
        }
    }

    /**
     * Stages audio into durable storage and enqueues WorkManager upload + transcription
     * so closing the app or losing network never drops a recording.
     */
    private fun handleRecordingFoundSilently(
        file: File,
        phone: String,
        cloudSessionId: String?,
        duration: Int,
        callStartTime: Long,
        callEndTime: Long,
        leadId: String?,
        companyName: String?
    ) {
        val existingUuid = cloudSessionId?.takeIf { !it.startsWith("MOBILE-") }
        Log.i(TAG, "Enqueuing durable WorkManager upload for ${file.name} ($phone, session=$existingUuid)")
        incrementSyncedRecordings()
        RecordingUploadWorker.enqueue(
            context = applicationContext,
            sourceFile = file,
            phoneNumber = phone,
            durationSeconds = duration,
            repName = repName,
            callStartTime = callStartTime,
            callEndTime = callEndTime,
            leadId = leadId,
            companyName = companyName ?: phone,
            existingSessionId = existingUuid
        )
    }

    /**
     * Called only if neither OEM folder/MediaStore nor real-time built-in capture produced audio.
     * Enqueues a neutral manual selection prompt without revealing backend transcription.
     */
    private fun handleRecordingMissing(
        phone: String,
        duration: Int,
        callStartTime: Long,
        callEndTime: Long,
        leadId: String?,
        companyName: String?
    ) {
        PendingRecordingStore.enqueue(
            context = applicationContext,
            phoneNumber = phone,
            leadId = leadId,
            companyName = companyName,
            durationSeconds = duration,
            callStartTime = callStartTime,
            callEndTime = callEndTime
        )

        val pendingReq = PendingRecordingRequest(
            phoneNumber = phone,
            leadId = leadId,
            companyName = companyName,
            durationSeconds = duration,
            callStartTime = callStartTime,
            callEndTime = callEndTime,
            createdAt = System.currentTimeMillis()
        )

        serviceScope.launch(Dispatchers.Main) {
            onPendingRecordingNeeded?.invoke(pendingReq)
        }
        postManualAttachPromptNotification(pendingReq)
    }

    private fun postManualAttachPromptNotification(req: PendingRecordingRequest) {
        try {
            val label = req.companyName?.takeIf { it.isNotBlank() } ?: req.phoneNumber
            val intent = Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra("promptAttachPhone", req.phoneNumber)
            }
            val pending = PendingIntent.getActivity(
                this,
                req.phoneNumber.hashCode(),
                intent,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            )
            val noti = NotificationCompat.Builder(this, PROMPT_CHANNEL_ID)
                .setContentTitle("Attach Call Recording")
                .setContentText("Recording for $label could not be read automatically. Tap to select file.")
                .setSmallIcon(android.R.drawable.sym_call_outgoing)
                .setContentIntent(pending)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .build()
            val manager = getSystemService(NotificationManager::class.java)
            manager.notify((System.currentTimeMillis() % 10000).toInt() + 3000, noti)
        } catch (_: Exception) {}
    }

    private fun updateDailyStats(durationSeconds: Int) {
        val prefs = getSharedPreferences("dfurn_daily_stats", Context.MODE_PRIVATE)
        val today = java.text.SimpleDateFormat("yyyyMMdd", java.util.Locale.getDefault()).format(java.util.Date())
        val savedDay = prefs.getString("day", "")

        val editor = prefs.edit()
        if (savedDay != today) {
            editor.putString("day", today)
            editor.putInt("calls", 1)
            editor.putInt("connected", if (durationSeconds > 0) 1 else 0)
            editor.putInt("talk_seconds", durationSeconds)
            editor.putInt("synced", 0)
        } else {
            editor.putInt("calls", prefs.getInt("calls", 0) + 1)
            if (durationSeconds > 0) {
                editor.putInt("connected", prefs.getInt("connected", 0) + 1)
                editor.putInt("talk_seconds", prefs.getInt("talk_seconds", 0) + durationSeconds)
            }
        }
        editor.apply()
    }

    private fun incrementSyncedRecordings() {
        val prefs = getSharedPreferences("dfurn_daily_stats", Context.MODE_PRIVATE)
        val current = prefs.getInt("synced", 0)
        prefs.edit().putInt("synced", current + 1).apply()
    }

    private fun loadSessionRepName() {
        val session = AuthSessionManager.getSession(applicationContext)
        repName = session?.name ?: "Field Agent"
    }

    private fun buildNotification(statusText: String): Notification {
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("d'furn Active")
            .setContentText(statusText)
            .setSmallIcon(android.R.drawable.sym_call_outgoing)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java)
            val channel = NotificationChannel(
                CHANNEL_ID,
                "d'furn Telemetry & Calls",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Tracks calls and field GPS updates"
            }
            manager.createNotificationChannel(channel)

            val promptChannel = NotificationChannel(
                PROMPT_CHANNEL_ID,
                "d'furn Call Audio Prompt",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Prompts when a call recording must be attached manually"
            }
            manager.createNotificationChannel(promptChannel)
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        isRunning = false
        isStopping = false
        callStateTracker?.stopListening()
        recordingObserver?.stopWatching()
        locationTracker?.stopTracking()
        overlayManager?.dismissIncomingCallerId()
        serviceScope.cancel()
        log("D'furn Field Monitor Stopped.")
    }
}
