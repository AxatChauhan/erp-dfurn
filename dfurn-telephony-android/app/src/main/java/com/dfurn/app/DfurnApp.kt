package com.dfurn.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.StrictMode
import android.util.Log
import com.google.firebase.crashlytics.FirebaseCrashlytics
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

object CrashReporter {
    private const val TAG = "DfurnCrash"

    fun syncUser(session: LoggedInUserSession?) {
        try {
            val crashlytics = FirebaseCrashlytics.getInstance()
            if (session == null) {
                crashlytics.setUserId("")
                crashlytics.setCustomKey("role", "ANONYMOUS")
            } else {
                crashlytics.setUserId(session.userId)
                crashlytics.setCustomKey("role", session.role)
                crashlytics.setCustomKey("has_employee", !session.employeeId.isNullOrBlank())
            }
        } catch (_: Exception) {}
    }

    fun recordNonFatal(contextTag: String, throwable: Throwable) {
        Log.w(TAG, "[$contextTag] ${throwable.message}", throwable)
        try {
            val crashlytics = FirebaseCrashlytics.getInstance()
            crashlytics.setCustomKey("context_tag", contextTag)
            crashlytics.recordException(throwable)
        } catch (_: Exception) {}
    }
}

class DfurnApp : Application() {
    companion object {
        const val ALERTS_CHANNEL_ID = "dfurn_alerts_channel"
    }

    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onCreate() {
        super.onCreate()
        if (BuildConfig.DEBUG) {
            StrictMode.setThreadPolicy(
                StrictMode.ThreadPolicy.Builder()
                    .detectNetwork()
                    .penaltyLog()
                    .build()
            )
        }

        ErpApiClient.init(applicationContext)
        createAlertNotificationChannel()
        // Warm Android Keystore EncryptedSharedPreferences off the main thread
        appScope.launch {
            val session = AuthSessionManager.getSession(applicationContext)
            CrashReporter.syncUser(session)
        }
    }

    private fun createAlertNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val mgr = getSystemService(NotificationManager::class.java)
            val channel = NotificationChannel(
                ALERTS_CHANNEL_ID,
                "d'furn Alerts",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Alerts for assigned leads, orders, approvals, and updates"
            }
            mgr.createNotificationChannel(channel)
        }
    }
}
