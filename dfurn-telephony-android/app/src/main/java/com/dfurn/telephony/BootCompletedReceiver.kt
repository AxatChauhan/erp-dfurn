package com.dfurn.telephony

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED && action != Intent.ACTION_MY_PACKAGE_REPLACED) return

        val session = AuthSessionManager.getSession(context) ?: return
        val hasPhonePerm = ContextCompat.checkSelfPermission(context, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED
        if (!hasPhonePerm) return

        val isEligibleForDuty = !session.role.equals("SUPER_ADMIN", ignoreCase = true) && !session.employeeId.isNullOrBlank()
        if (isEligibleForDuty && AuthSessionManager.isOnDuty(context)) {
            val svcIntent = Intent(context, TelephonyService::class.java).apply {
                this.action = TelephonyService.ACTION_START
            }
            try {
                ContextCompat.startForegroundService(context, svcIntent)
            } catch (e: Exception) {
                CrashReporter.recordNonFatal("boot_start_service", e)
            }
        }
    }
}
