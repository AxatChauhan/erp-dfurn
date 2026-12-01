package com.dfurn.telephony

import android.content.Context
import android.os.Build
import android.os.Environment
import android.os.FileObserver
import android.provider.MediaStore
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.io.File
import java.io.FileOutputStream

class RecordingObserver(
    private val context: Context,
    private val scope: CoroutineScope,
    private val onRecordingFound: (file: File, phoneNumber: String, sessionId: String?, durationSeconds: Int, callStartTime: Long, callEndTime: Long, leadId: String?, companyName: String?) -> Unit,
    private val onRecordingNotFound: (phoneNumber: String, sessionId: String?, durationSeconds: Int, callStartTime: Long, callEndTime: Long, leadId: String?, companyName: String?) -> Unit
) {
    companion object {
        private const val TAG = "DfurnRecObserver"
        private val AUDIO_EXTENSIONS = listOf(".m4a", ".mp3", ".wav", ".amr", ".aac", ".3gp", ".ogg", ".opus")
    }

    private val activeObservers = mutableListOf<FileObserver>()
    private val processedFiles = mutableSetOf<String>()
    private val resolutionLock = Any()

    @Volatile private var lastPhone: String = ""
    @Volatile private var lastSessionId: String? = null
    @Volatile private var lastDurationSec: Int = 0
    @Volatile private var lastCallStartMs: Long = 0L
    @Volatile private var lastCallEndMs: Long = 0L
    @Volatile private var lastLeadId: String? = null
    @Volatile private var lastCompanyName: String? = null
    @Volatile private var lastCallUpdatedAt: Long = 0L
    @Volatile private var activeScanResolved: Boolean = false

    fun setLastCallContext(
        phoneNumber: String,
        sessionId: String?,
        durationSeconds: Int,
        callStartTime: Long,
        callEndTime: Long,
        leadId: String?,
        companyName: String?
    ) {
        synchronized(resolutionLock) {
            lastPhone = phoneNumber
            lastSessionId = sessionId
            lastDurationSec = durationSeconds
            lastCallStartMs = callStartTime
            lastCallEndMs = callEndTime
            lastLeadId = leadId
            lastCompanyName = companyName
            lastCallUpdatedAt = System.currentTimeMillis()
            activeScanResolved = false
        }
    }

    fun startWatching() {
        stopWatching()
        val candidateDirs = getCandidateRecordingDirs().map { it.first }
        Log.i(TAG, "Watching ${candidateDirs.size} call recording folders")

        for (dir in candidateDirs) {
            try {
                @Suppress("DEPRECATION")
                val observer = object : FileObserver(dir.path, CLOSE_WRITE or MOVED_TO) {
                    override fun onEvent(event: Int, path: String?) {
                        if (path == null) return
                        val isAudio = AUDIO_EXTENSIONS.any { path.endsWith(it, ignoreCase = true) }
                        if (!isAudio) return

                        val file = File(dir, path)
                        if (!file.exists() || file.length() < 2048L) return

                        val recentCall = (System.currentTimeMillis() - lastCallUpdatedAt) < 120_000L
                        val targetPhone = lastPhone
                        if (recentCall && targetPhone.isNotBlank() && matchesDigitsOrTimeWindow(file, targetPhone, lastCallStartMs, lastCallEndMs, isDedicatedRecFolder = true)) {
                            synchronized(resolutionLock) {
                                if (activeScanResolved || processedFiles.contains(file.absolutePath)) return
                                processedFiles.add(file.absolutePath)
                                activeScanResolved = true
                            }
                            Log.i(TAG, "FileObserver matched OEM recording ${file.name} for $targetPhone")
                            onRecordingFound(
                                file,
                                targetPhone,
                                lastSessionId,
                                lastDurationSec,
                                lastCallStartMs,
                                lastCallEndMs,
                                lastLeadId,
                                lastCompanyName
                            )
                        }
                    }
                }
                observer.startWatching()
                activeObservers.add(observer)
            } catch (e: Exception) {
                Log.w(TAG, "Could not attach FileObserver to ${dir.path}: ${e.message}")
            }
        }
    }

    fun stopWatching() {
        activeObservers.forEach { it.stopWatching() }
        activeObservers.clear()
    }

    /**
     * Progressively scans OEM shared folders and non-pending MediaStore audio
     * for a verified recording matching [phoneNumber] and call timestamps.
     * Falls back cleanly to [realtimeBackup] (built-in recorder) before triggering [onRecordingNotFound].
     */
    fun scanForRecentRecording(
        phoneNumber: String,
        sessionId: String?,
        durationSeconds: Int,
        callStartTime: Long = 0L,
        callEndTime: Long = 0L,
        leadId: String? = null,
        companyName: String? = null,
        realtimeBackup: RecordedCallAudio? = null
    ) {
        setLastCallContext(phoneNumber, sessionId, durationSeconds, callStartTime, callEndTime, leadId, companyName)
        scope.launch(Dispatchers.IO) {
            // Immediate zero-lag scan (0ms, 350ms, 700ms, 1500ms, 3000ms) for instant ODialer captures
            val delays = if (realtimeBackup != null) {
                listOf(0L, 350L, 700L, 1500L, 3000L, 5000L)
            } else {
                listOf(0L, 350L, 750L, 1500L, 3000L, 5000L, 7000L)
            }

            for (waitMs in delays) {
                if (waitMs > 0L) delay(waitMs)
                if (activeScanResolved) {
                    realtimeBackup?.file?.delete()
                    return@launch
                }

                val candidate = findLatestAudioFile(phoneNumber, callStartTime, callEndTime)
                    ?: queryMediaStoreAudio(phoneNumber, callStartTime, callEndTime)

                if (candidate != null) {
                    var shouldProcess = false
                    synchronized(resolutionLock) {
                        if (!activeScanResolved && !processedFiles.contains(candidate.absolutePath)) {
                            processedFiles.add(candidate.absolutePath)
                            activeScanResolved = true
                            shouldProcess = true
                        }
                    }
                    if (shouldProcess) {
                        realtimeBackup?.file?.delete()
                        Log.i(TAG, "Auto-matched OEM/ODialer recording ${candidate.name} (${candidate.length()} bytes)")
                        onRecordingFound(
                            candidate,
                            phoneNumber,
                            sessionId,
                            durationSeconds,
                            callStartTime,
                            callEndTime,
                            leadId,
                            companyName
                        )
                        return@launch
                    }
                }
            }

            if (activeScanResolved) {
                realtimeBackup?.file?.delete()
                return@launch
            }

            if (realtimeBackup != null && realtimeBackup.file.exists() && realtimeBackup.file.length() >= 3072L) {
                synchronized(resolutionLock) {
                    if (activeScanResolved) {
                        realtimeBackup.file.delete()
                        return@launch
                    }
                    activeScanResolved = true
                }
                Log.i(TAG, "Using built-in real-time capture ${realtimeBackup.file.name} for $phoneNumber")
                onRecordingFound(
                    realtimeBackup.file,
                    phoneNumber,
                    sessionId,
                    durationSeconds,
                    callStartTime,
                    callEndTime,
                    leadId,
                    companyName
                )
            } else {
                Log.w(TAG, "No call recording detected automatically for $phoneNumber after scan window.")
                onRecordingNotFound(
                    phoneNumber,
                    sessionId,
                    durationSeconds,
                    callStartTime,
                    callEndTime,
                    leadId,
                    companyName
                )
            }
        }
    }

    private fun queryMediaStoreAudio(phoneNumber: String, callStartMs: Long, callEndMs: Long): File? {
        return try {
            val cleanDigits = phoneNumber.replace("\\D".toRegex(), "").takeLast(10)
            val windowStartSec = ((if (callStartMs > 0L) callStartMs else System.currentTimeMillis()) - 120_000L) / 1000L

            val projection = mutableListOf(
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.DISPLAY_NAME,
                MediaStore.Audio.Media.DATA,
                MediaStore.Audio.Media.DATE_MODIFIED
            )
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                projection.add(MediaStore.Audio.Media.IS_PENDING)
                projection.add(MediaStore.Audio.Media.RELATIVE_PATH)
            }

            val selection = "${MediaStore.Audio.Media.DATE_MODIFIED} >= ?"
            val args = arrayOf(windowStartSec.toString())
            val sortOrder = "${MediaStore.Audio.Media.DATE_MODIFIED} DESC"

            context.contentResolver.query(
                MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                projection.toTypedArray(),
                selection,
                args,
                sortOrder
            )?.use { cursor ->
                val dataCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATA)
                val nameCol = cursor.getColumnIndex(MediaStore.Audio.Media.DISPLAY_NAME)
                val idCol = cursor.getColumnIndex(MediaStore.Audio.Media._ID)
                val relCol = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    cursor.getColumnIndex(MediaStore.Audio.Media.RELATIVE_PATH)
                } else -1
                val pendingCol = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    cursor.getColumnIndex(MediaStore.Audio.Media.IS_PENDING)
                } else -1
                val modCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATE_MODIFIED)

                var count = 0
                while (cursor.moveToNext() && count < 25) {
                    count++
                    if (pendingCol >= 0 && cursor.getInt(pendingCol) == 1) continue

                    val path = if (dataCol >= 0) cursor.getString(dataCol) else null
                    val relPath = if (relCol >= 0) cursor.getString(relCol) else null
                    val name = if (nameCol >= 0) cursor.getString(nameCol) ?: "call_audio.m4a" else "call_audio.m4a"
                    val modMs = if (modCol >= 0) cursor.getLong(modCol) * 1000L else 0L

                    val lower = listOfNotNull(path, relPath, name).joinToString(" ").lowercase()
                    if (lower.contains("whatsapp")) continue

                    val digitsInName = name.replace("\\D".toRegex(), "")
                    val hasNumberMatch = cleanDigits.length >= 7 && digitsInName.contains(cleanDigits)
                    val isDedicatedRecPath = lower.contains("call record") ||
                        lower.contains("/call") ||
                        lower.contains("call_rec") ||
                        lower.contains("phonerecord") ||
                        lower.contains("soundrecord") ||
                        lower.contains("autorecord") ||
                        lower.contains("acr") ||
                        lower.contains("cube")

                    val inCallWindow = callStartMs > 0L && callEndMs > 0L &&
                        modMs in (callStartMs - 10_000L)..(callEndMs + 40_000L)

                    if (!hasNumberMatch && !(isDedicatedRecPath && inCallWindow)) {
                        continue
                    }

                    if (!path.isNullOrBlank()) {
                        val f = File(path)
                        if (f.exists() && f.canRead() && f.length() > 2048L) {
                            return f
                        }
                    } else if (idCol >= 0) {
                        val id = cursor.getLong(idCol)
                        val uri = android.content.ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id)
                        val tempFile = File(context.cacheDir, "ms_${System.currentTimeMillis()}_$name")
                        context.contentResolver.openInputStream(uri)?.use { input ->
                            FileOutputStream(tempFile).use { output -> input.copyTo(output) }
                        }
                        if (tempFile.exists() && tempFile.length() > 2048L) {
                            return tempFile
                        }
                    }
                }
                null
            }
        } catch (e: Exception) {
            Log.w(TAG, "MediaStore query skipped: ${e.message}")
            null
        }
    }

    private fun findLatestAudioFile(phoneNumber: String, callStartMs: Long, callEndMs: Long): File? {
        var newestMatch: File? = null
        var newestModified = 0L

        for ((dir, isDedicatedRecFolder) in getCandidateRecordingDirs()) {
            val allFiles = collectAudioFiles(dir, maxDepth = 2)
            for (file in allFiles) {
                if (!file.isFile || file.length() < 2048L) continue
                if (!matchesDigitsOrTimeWindow(file, phoneNumber, callStartMs, callEndMs, isDedicatedRecFolder)) continue

                val mod = file.lastModified()
                if (mod > newestModified) {
                    newestModified = mod
                    newestMatch = file
                }
            }
        }
        return newestMatch
    }

    private fun matchesDigitsOrTimeWindow(
        file: File,
        phoneNumber: String,
        callStartMs: Long,
        callEndMs: Long,
        isDedicatedRecFolder: Boolean
    ): Boolean {
        val cleanDigits = phoneNumber.replace("\\D".toRegex(), "").takeLast(10)
        val fileDigits = file.name.replace("\\D".toRegex(), "")
        val hasDigitsMatch = cleanDigits.length >= 7 && fileDigits.contains(cleanDigits)

        val modMs = file.lastModified()
        val effectiveStart = if (callStartMs > 0L) callStartMs - 10_000L else (System.currentTimeMillis() - 180_000L)
        val effectiveEnd = if (callEndMs > 0L) callEndMs + 45_000L else (System.currentTimeMillis() + 5_000L)
        val inTimeWindow = modMs in effectiveStart..effectiveEnd

        if (hasDigitsMatch && modMs >= effectiveStart) return true
        return isDedicatedRecFolder && inTimeWindow
    }

    private fun collectAudioFiles(dir: File, maxDepth: Int): List<File> {
        val results = mutableListOf<File>()
        fun walk(current: File, depth: Int) {
            val entries = current.listFiles() ?: return
            for (entry in entries) {
                if (entry.isDirectory && depth < maxDepth) {
                    walk(entry, depth + 1)
                } else if (entry.isFile && AUDIO_EXTENSIONS.any { entry.name.endsWith(it, ignoreCase = true) }) {
                    results.add(entry)
                }
            }
        }
        walk(dir, 0)
        return results
    }

    /**
     * Pairs each existing folder with a boolean indicating whether it is a dedicated call-recording directory
     * (general folders like Downloads require strict phone-digit match in the filename).
     */
    private fun getCandidateRecordingDirs(): List<Pair<File, Boolean>> {
        val root = Environment.getExternalStorageDirectory()
        val music = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MUSIC)
        val recordings = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_RECORDINGS)
        val downloads = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)

        val candidates = listOf(
            File(root, "Recordings/Call") to true,
            File(root, "Recordings/Call Recordings") to true,
            File(root, "Recordings") to true,
            File(root, "MIUI/sound_recorder/call_rec") to true,
            File(root, "Record/PhoneRecord") to true,
            File(root, "Record/Call") to true,
            File(root, "Music/Record/SoundRecord") to true,
            File(root, "Music/Recordings/Call Recordings") to true,
            File(root, "CallRecordings") to true,
            File(root, "com.automaticcallrecorder.autorecordphonecalls") to true,
            File(root, "CubeCallRecorder/All") to true,
            File(root, "ACRCalls") to true,
            File(music, "Recordings/Call") to true,
            File(music, "Recordings/Call Recordings") to true,
            File(music, "Recordings") to true,
            File(recordings, "Call") to true,
            File(recordings, "Call Recordings") to true,
            File(recordings, "") to true,
            downloads to false
        )

        return candidates.filter { it.first.exists() && it.first.isDirectory }
    }
}
