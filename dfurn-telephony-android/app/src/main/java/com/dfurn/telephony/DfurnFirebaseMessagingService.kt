package com.dfurn.telephony

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import com.dfurn.telephony.erp.ErpRbacNavigator
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class DfurnFirebaseMessagingService : FirebaseMessagingService() {

    companion object {
        private const val PREFS_FCM = "dfurn_fcm_prefs"
        private const val KEY_FCM_TOKEN = "fcm_token"

        fun getSavedToken(context: Context): String? {
            return context.getSharedPreferences(PREFS_FCM, Context.MODE_PRIVATE)
                .getString(KEY_FCM_TOKEN, null)
                ?.takeIf { it.isNotBlank() }
        }

        fun saveToken(context: Context, token: String) {
            context.getSharedPreferences(PREFS_FCM, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_FCM_TOKEN, token)
                .apply()
        }

        fun syncCurrentToken(context: Context, scope: CoroutineScope) {
            val appCtx = context.applicationContext
            if (AuthSessionManager.getAuthToken(appCtx).isNullOrBlank()) return
            try {
                FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                    if (!token.isNullOrBlank()) {
                        saveToken(appCtx, token)
                        scope.launch(Dispatchers.IO) {
                            SupabaseCloudClient.registerDeviceToken(token, BuildConfig.VERSION_NAME)
                        }
                    }
                }
            } catch (e: Exception) {
                CrashReporter.recordNonFatal("fcm_token_fetch", e)
            }
        }
    }

    private val serviceScope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        saveToken(applicationContext, token)
        if (!AuthSessionManager.getAuthToken(applicationContext).isNullOrBlank()) {
            serviceScope.launch {
                SupabaseCloudClient.registerDeviceToken(token, BuildConfig.VERSION_NAME)
            }
        }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        val title = message.notification?.title ?: message.data["title"] ?: "d'furn"
        val body = message.notification?.body ?: message.data["body"] ?: "New update in your ERP queue"
        val leadId = message.data["leadId"]
        val resolvedRoute = ErpRbacNavigator.resolveNotificationRoute(message.data)

        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            if (!leadId.isNullOrBlank()) putExtra("openLeadId", leadId)
            if (!resolvedRoute.isNullOrBlank()) putExtra("openRoute", resolvedRoute)
            message.data["orderId"]?.takeIf { it.isNotBlank() }?.let { putExtra("openOrderId", it) }
        }
        val pendingIntent = PendingIntent.getActivity(
            this,
            (System.currentTimeMillis() % 10000).toInt(),
            intent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val noti = NotificationCompat.Builder(this, DfurnApp.ALERTS_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.sym_call_outgoing)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build()

        val mgr = getSystemService(NotificationManager::class.java)
        mgr.notify((System.currentTimeMillis() % 50000).toInt() + 5000, noti)
    }
}
