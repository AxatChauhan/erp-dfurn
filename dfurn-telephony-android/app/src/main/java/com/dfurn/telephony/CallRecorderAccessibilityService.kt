package com.dfurn.telephony

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.provider.Settings
import android.text.TextUtils
import android.util.Log
import android.view.accessibility.AccessibilityEvent

/**
 * Lightweight AccessibilityService used solely to maintain OS audio-capture eligibility
 * during cellular/VoLTE calls on Android 10-14 without relying on external dialers.
 */
class CallRecorderAccessibilityService : AccessibilityService() {

    companion object {
        private const val TAG = "DfurnCallA11y"

        @Volatile
        var isConnected: Boolean = false
            private set

        fun isEnabledInSettings(context: Context): Boolean {
            if (isConnected) return true
            val expectedComponent = "${context.packageName}/${CallRecorderAccessibilityService::class.java.name}"
            return try {
                val enabledServices = Settings.Secure.getString(
                    context.contentResolver,
                    Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
                ) ?: return false
                val splitter = TextUtils.SimpleStringSplitter(':')
                splitter.setString(enabledServices)
                while (splitter.hasNext()) {
                    if (splitter.next().equals(expectedComponent, ignoreCase = true)) {
                        return true
                    }
                }
                false
            } catch (_: Exception) {
                false
            }
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        isConnected = true
        Log.i(TAG, "CallRecorderAccessibilityService connected.")
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // No UI inspection needed; audio recording lifecycle is driven by CallStateTracker.
    }

    override fun onInterrupt() {
        Log.w(TAG, "CallRecorderAccessibilityService interrupted.")
    }

    override fun onDestroy() {
        isConnected = false
        super.onDestroy()
    }
}
