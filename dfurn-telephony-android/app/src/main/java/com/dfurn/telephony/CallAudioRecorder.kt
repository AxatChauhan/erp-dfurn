package com.dfurn.telephony

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.MediaRecorder
import android.os.Build
import android.util.Log
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.File

data class RecordedCallAudio(
    val file: File,
    val phoneNumber: String,
    val sessionId: String?,
    val startTimeMs: Long,
    val endTimeMs: Long,
    val maxAmplitude: Int
)

/**
 * Real-time in-app call audio recorder.
 * Starts immediately at CALL_STATE_OFFHOOK and stops synchronously in real time at CALL_STATE_IDLE.
 * Stores captures in app-private storage (hidden from Android File Manager).
 */
class CallAudioRecorder(
    private val context: Context,
    private val scope: CoroutineScope
) {
    companion object {
        private const val TAG = "DfurnCallAudioRec"
    }

    private val lock = Any()
    private var recorder: MediaRecorder? = null
    private var activeFile: File? = null
    private var activePhone: String = ""
    private var activeSessionId: String? = null
    private var startedAtMs: Long = 0L
    private var maxAmplitudeSeen: Int = 0
    private var ampJob: Job? = null

    @Volatile
    var isRecording: Boolean = false
        private set

    fun startRecording(phoneNumber: String, sessionId: String?, callStartTime: Long) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            Log.w(TAG, "RECORD_AUDIO not granted; skipping real-time call capture.")
            return
        }

        synchronized(lock) {
            // Ensure no previous recorder handle is still open
            stopInternalLocked(discard = true)

            val dir = File(context.filesDir, "call_captures")
            if (!dir.exists()) dir.mkdirs()

            val cleanDigits = phoneNumber.replace("\\D".toRegex(), "").takeLast(10).ifBlank { "call" }
            val outFile = File(dir, "rec_${cleanDigits}_${System.currentTimeMillis()}.m4a")

            val sourceOrder = if (CallRecorderAccessibilityService.isEnabledInSettings(context)) {
                listOf(
                    MediaRecorder.AudioSource.VOICE_RECOGNITION,
                    MediaRecorder.AudioSource.VOICE_COMMUNICATION,
                    MediaRecorder.AudioSource.MIC
                )
            } else {
                listOf(
                    MediaRecorder.AudioSource.VOICE_COMMUNICATION,
                    MediaRecorder.AudioSource.MIC,
                    MediaRecorder.AudioSource.VOICE_RECOGNITION
                )
            }

            for (audioSource in sourceOrder) {
                val created = tryStartWithSource(audioSource, outFile)
                if (created != null) {
                    recorder = created
                    activeFile = outFile
                    activePhone = phoneNumber
                    activeSessionId = sessionId
                    startedAtMs = if (callStartTime > 0L) callStartTime else System.currentTimeMillis()
                    maxAmplitudeSeen = 0
                    isRecording = true

                    ampJob = scope.launch(Dispatchers.IO) {
                        while (isActive && isRecording) {
                            try {
                                val amp = synchronized(lock) { recorder?.maxAmplitude ?: 0 }
                                if (amp > maxAmplitudeSeen) maxAmplitudeSeen = amp
                            } catch (_: Exception) {}
                            delay(450L)
                        }
                    }

                    Log.i(TAG, "Real-time call recording started (source=$audioSource -> ${outFile.name})")
                    return
                }
            }

            if (outFile.exists()) outFile.delete()
            Log.w(TAG, "All audio capture sources declined by OS.")
        }
    }

    /**
     * Stops the active MediaRecorder synchronously the instant CALL_STATE_IDLE fires.
     */
    fun stopRecordingRealtime(endTimeMs: Long = System.currentTimeMillis()): RecordedCallAudio? {
        synchronized(lock) {
            return stopInternalLocked(discard = false, endTimeMs = endTimeMs)
        }
    }

    private fun tryStartWithSource(source: Int, outFile: File): MediaRecorder? {
        val candidate = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            MediaRecorder(context)
        } else {
            @Suppress("DEPRECATION")
            MediaRecorder()
        }
        return try {
            candidate.apply {
                setAudioSource(source)
                setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                setAudioChannels(1)
                setAudioSamplingRate(16000)
                setAudioEncodingBitRate(64000)
                setOutputFile(outFile.absolutePath)
                prepare()
                start()
            }
            candidate
        } catch (e: Exception) {
            Log.w(TAG, "AudioSource=$source unavailable: ${e.message}")
            try {
                candidate.reset()
                candidate.release()
            } catch (_: Exception) {}
            null
        }
    }

    private fun stopInternalLocked(discard: Boolean, endTimeMs: Long = System.currentTimeMillis()): RecordedCallAudio? {
        ampJob?.cancel()
        ampJob = null

        val currentRecorder = recorder
        val file = activeFile
        val phone = activePhone
        val sessionId = activeSessionId
        val startMs = startedAtMs
        val peak = maxAmplitudeSeen

        recorder = null
        activeFile = null
        isRecording = false

        if (currentRecorder == null) return null

        try {
            val finalPeak = try {
                currentRecorder.maxAmplitude
            } catch (_: Exception) {
                0
            }
            if (finalPeak > peak) maxAmplitudeSeen = finalPeak
            currentRecorder.stop()
        } catch (e: Exception) {
            Log.w(TAG, "Realtime stop warning: ${e.message}")
        } finally {
            try {
                currentRecorder.reset()
                currentRecorder.release()
            } catch (_: Exception) {}
        }

        if (discard || file == null || !file.exists() || file.length() < 3072L) {
            file?.delete()
            return null
        }

        // Discard 0-amplitude captures caused by OS mic mute restrictions
        if (maxAmplitudeSeen <= 0 && file.length() < 8192L) {
            Log.w(TAG, "Captured recording has 0 amplitude (${file.length()} bytes); discarding empty audio.")
            file.delete()
            return null
        }

        Log.i(TAG, "Real-time recording finalized immediately: ${file.name} (${file.length()} bytes, peak=$maxAmplitudeSeen)")
        return RecordedCallAudio(
            file = file,
            phoneNumber = phone,
            sessionId = sessionId,
            startTimeMs = startMs,
            endTimeMs = endTimeMs,
            maxAmplitude = maxAmplitudeSeen
        )
    }
}
