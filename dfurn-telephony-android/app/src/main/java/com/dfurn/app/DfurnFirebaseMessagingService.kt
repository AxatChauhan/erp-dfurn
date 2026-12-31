package com.dfurn.app

import android.Manifest
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class DfurnFirebaseMessagingService : FirebaseMessagingService() {

    companion object {
        private val fcmScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

        fun syncCurrentToken(context: Context) {
            val appCtx = context.applicationContext
            if (AuthSessionManager.getAuthToken(appCtx).isNullOrBlank()) return
            try {
                FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                    if (!token.isNullOrBlank()) {
                        fcmScope.launch {
                            ErpApiClient.registerDeviceToken(token, BuildConfig.VERSION_NAME)
                        }
                    }
                }
            } catch (e: Exception) {
                CrashReporter.recordNonFatal("fcm_sync_current_token", e)
            }
        }
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        if (token.isBlank()) return
        val appCtx = applicationContext
        if (AuthSessionManager.getAuthToken(appCtx).isNullOrBlank()) return
        fcmScope.launch {
            ErpApiClient.registerDeviceToken(token, BuildConfig.VERSION_NAME)
        }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        val title = message.notification?.title
            ?: message.data["title"]
            ?: "d'furn Alert"
        val body = message.notification?.body
            ?: message.data["body"]
            ?: "You have a new update in d'furn ERP."

        val route = ErpUrlPolicy.resolveNotificationRoute(message.data)
        showAlertNotification(title, body, route)
    }

    private fun showAlertNotification(title: String, body: String, route: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(MainActivity.EXTRA_OPEN_ROUTE, route)
        }

        val notificationId = ((System.currentTimeMillis() and 0x7FFFFFFF).toInt())
        val pendingIntent = PendingIntent.getActivity(
            this,
            notificationId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(this, DfurnApp.ALERTS_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setColor(ContextCompat.getColor(this, R.color.dfurn_orange))
            .setContentTitle(title.replace('\u2014', '-'))
            .setContentText(body.replace('\u2014', '-'))
            .setStyle(NotificationCompat.BigTextStyle().bigText(body.replace('\u2014', '-')))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        try {
            NotificationManagerCompat.from(this).notify(notificationId, notification)
        } catch (se: SecurityException) {
            CrashReporter.recordNonFatal("fcm_notify_security", se)
        }
    }
}
