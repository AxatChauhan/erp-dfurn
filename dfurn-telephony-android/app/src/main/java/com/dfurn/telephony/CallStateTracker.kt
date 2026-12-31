package com.dfurn.telephony

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.PhoneStateListener
import android.telephony.SubscriptionManager
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import android.util.Log
import androidx.core.content.ContextCompat

/**
 * Reliable multi-SIM call state tracker for Android 8-14+.
 * Retains strong references to TelephonyCallback/PhoneStateListener (preventing ART WeakReference GC)
 * and pairs them with a PHONE_STATE BroadcastReceiver safety net for real-time OFFHOOK -> IDLE transitions.
 */
class CallStateTracker(
    private val context: Context,
    private val onIncomingRinging: ((phoneNumber: String) -> Unit)? = null,
    private val onCallStarted: ((phoneNumber: String, sessionId: String?, startTime: Long) -> Unit)? = null,
    private val onCallEndedRealtime: ((phoneNumber: String, sessionId: String?, durationSeconds: Int, callStartTime: Long, callEndTime: Long) -> Unit)? = null,
    private val onCallEnded: (phoneNumber: String, sessionId: String?, durationSeconds: Int, callStartTime: Long, callEndTime: Long) -> Unit
) {
    companion object {
        private const val TAG = "DfurnCallTracker"
    }

    private val telephonyManager =
        context.getSystemService(Context.TELEPHONY_SERVICE) as TelephonyManager

    private val stateLock = Any()

    // Strong references prevent WeakReference GC inside TelephonyRegistryManager
    private val retainedCallbacks = mutableListOf<Pair<TelephonyManager, Any>>()
    @Suppress("DEPRECATION")
    private var legacyListener: PhoneStateListener? = null
    private var phoneStateReceiver: BroadcastReceiver? = null
    private var isStarted: Boolean = false

    @Volatile private var activePhoneNumber: String = ""
    @Volatile private var activeSessionId: String? = null
    @Volatile private var callStartTime: Long = 0L
    @Volatile private var isCallInProgress: Boolean = false
    @Volatile private var lastObservedState: Int = TelephonyManager.CALL_STATE_IDLE

    fun setActiveSession(phoneNumber: String, sessionId: String?) {
        synchronized(stateLock) {
            this.activePhoneNumber = phoneNumber
            this.activeSessionId = sessionId
            this.callStartTime = 0L
            this.isCallInProgress = false
            this.lastObservedState = TelephonyManager.CALL_STATE_IDLE
        }
        Log.i(TAG, "Active call session armed: Phone=$phoneNumber SessionId=$sessionId")
    }

    fun startListening() {
        if (isStarted) return
        isStarted = true

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            registerModernCallbacks()
        } else {
            registerLegacyListener()
        }
        registerPhoneStateBroadcastReceiver()
        Log.i(TAG, "CallStateTracker armed (API ${Build.VERSION.SDK_INT}, listeners=${retainedCallbacks.size})")
    }

    fun stopListening() {
        if (!isStarted) return
        isStarted = false

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            for ((tm, cb) in retainedCallbacks) {
                try {
                    if (cb is TelephonyCallback) {
                        tm.unregisterTelephonyCallback(cb)
                    }
                } catch (_: Exception) {}
            }
            retainedCallbacks.clear()
        } else {
            legacyListener?.let {
                try {
                    @Suppress("DEPRECATION")
                    telephonyManager.listen(it, PhoneStateListener.LISTEN_NONE)
                } catch (_: Exception) {}
            }
            legacyListener = null
        }

        phoneStateReceiver?.let {
            try {
                context.unregisterReceiver(it)
            } catch (_: Exception) {}
        }
        phoneStateReceiver = null
    }

    private fun handleStateChange(state: Int, incomingNumber: String? = null) {
        var dispatchRinging: String? = null
        var dispatchStarted: Triple<String, String?, Long>? = null
        var dispatchEnded: CallEndPayload? = null

        synchronized(stateLock) {
            if (state == lastObservedState && state != TelephonyManager.CALL_STATE_RINGING) {
                return
            }
            lastObservedState = state

            when (state) {
                TelephonyManager.CALL_STATE_RINGING -> {
                    if (!incomingNumber.isNullOrBlank() && activePhoneNumber.isBlank()) {
                        activePhoneNumber = incomingNumber
                    }
                    val number = incomingNumber?.takeIf { it.isNotBlank() } ?: activePhoneNumber
                    if (number.isNotBlank()) {
                        dispatchRinging = number
                    }
                }

                TelephonyManager.CALL_STATE_OFFHOOK -> {
                    if (!isCallInProgress) {
                        callStartTime = System.currentTimeMillis()
                        isCallInProgress = true
                        dispatchStarted = Triple(activePhoneNumber, activeSessionId, callStartTime)
                    }
                }

                TelephonyManager.CALL_STATE_IDLE -> {
                    if (isCallInProgress) {
                        val endTime = System.currentTimeMillis()
                        val durationMillis = (endTime - callStartTime).coerceAtLeast(0L)
                        val durationSeconds = (durationMillis / 1000L).toInt()
                        val startTime = callStartTime
                        val phone = activePhoneNumber
                        val session = activeSessionId

                        isCallInProgress = false
                        activePhoneNumber = ""
                        activeSessionId = null

                        dispatchEnded = CallEndPayload(phone, session, durationSeconds, startTime, endTime)
                    } else {
                        activePhoneNumber = ""
                        activeSessionId = null
                    }
                }
            }
        }

        if (dispatchRinging != null) {
            Log.i(TAG, "CALL_STATE_RINGING: $dispatchRinging")
            onIncomingRinging?.invoke(dispatchRinging!!)
        }

        if (dispatchStarted != null) {
            val (phone, session, startedAt) = dispatchStarted!!
            Log.i(TAG, "CALL_STATE_OFFHOOK -> starting real-time capture for $phone")
            OverlayManager.instance?.dismissIncomingCallerId()
            onCallStarted?.invoke(phone, session, startedAt)
        }

        if (dispatchEnded != null) {
            val payload = dispatchEnded!!
            Log.i(TAG, "CALL_STATE_IDLE (real time) -> phone=${payload.phone}, duration=${payload.durationSeconds}s")
            OverlayManager.instance?.dismissIncomingCallerId()
            onCallEndedRealtime?.invoke(
                payload.phone,
                payload.session,
                payload.durationSeconds,
                payload.startTime,
                payload.endTime
            )
            onCallEnded(
                payload.phone,
                payload.session,
                payload.durationSeconds,
                payload.startTime,
                payload.endTime
            )
        }
    }

    private data class CallEndPayload(
        val phone: String,
        val session: String?,
        val durationSeconds: Int,
        val startTime: Long,
        val endTime: Long
    )

    private fun registerModernCallbacks() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return

        val managers = mutableListOf<TelephonyManager>()
        managers.add(telephonyManager)

        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) {
            try {
                val subMgr = context.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager
                val subs = subMgr?.activeSubscriptionInfoList ?: emptyList()
                for (sub in subs) {
                    managers.add(telephonyManager.createForSubscriptionId(sub.subscriptionId))
                }
            } catch (e: Exception) {
                Log.w(TAG, "Multi-SIM sub enumeration skipped: ${e.message}")
            }
        }

        for (tm in managers) {
            val cb = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
                override fun onCallStateChanged(state: Int) {
                    handleStateChange(state)
                }
            }
            try {
                tm.registerTelephonyCallback(context.mainExecutor, cb)
                retainedCallbacks.add(tm to cb)
            } catch (e: SecurityException) {
                Log.e(TAG, "Missing READ_PHONE_STATE for TelephonyCallback", e)
            } catch (e: Exception) {
                Log.w(TAG, "TelephonyCallback registration warning: ${e.message}")
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun registerLegacyListener() {
        val listener = object : PhoneStateListener() {
            override fun onCallStateChanged(state: Int, phoneNumber: String?) {
                handleStateChange(state, phoneNumber)
            }
        }
        legacyListener = listener
        try {
            telephonyManager.listen(listener, PhoneStateListener.LISTEN_CALL_STATE)
        } catch (e: SecurityException) {
            Log.e(TAG, "Missing READ_PHONE_STATE permission", e)
        }
    }

    private fun registerPhoneStateBroadcastReceiver() {
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                if (intent?.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return
                val stateStr = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return
                @Suppress("DEPRECATION")
                val incomingNum = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)

                val mapped = when (stateStr) {
                    TelephonyManager.EXTRA_STATE_RINGING -> TelephonyManager.CALL_STATE_RINGING
                    TelephonyManager.EXTRA_STATE_OFFHOOK -> TelephonyManager.CALL_STATE_OFFHOOK
                    TelephonyManager.EXTRA_STATE_IDLE -> TelephonyManager.CALL_STATE_IDLE
                    else -> return
                }
                handleStateChange(mapped, incomingNum)
            }
        }
        phoneStateReceiver = receiver
        val filter = IntentFilter(TelephonyManager.ACTION_PHONE_STATE_CHANGED)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED)
            } else {
                context.registerReceiver(receiver, filter)
            }
        } catch (e: Exception) {
            Log.w(TAG, "PhoneState BroadcastReceiver registration note: ${e.message}")
        }
    }
}
