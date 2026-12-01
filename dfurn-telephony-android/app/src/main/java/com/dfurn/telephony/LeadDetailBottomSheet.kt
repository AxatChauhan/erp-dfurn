package com.dfurn.telephony

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.view.LayoutInflater
import android.view.View
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.core.content.ContextCompat
import com.dfurn.telephony.databinding.DialogLeadDetailBinding
import com.dfurn.telephony.databinding.ItemCallTranscriptBlockBinding
import com.dfurn.telephony.databinding.ItemOutreachMessageBlockBinding
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

class LeadDetailBottomSheet(
    private val context: Context,
    private val scope: CoroutineScope,
    private val lead: LeadItem,
    private val repName: String = "Field Agent",
    private val isAdmin: Boolean = false,
    private val onPickAudioFile: (onAudioReady: (File) -> Unit) -> Unit,
    private val onRequestRecordAudioPermission: () -> Unit,
    private val onOpenSiteVisit: (LeadItem) -> Unit,
    private val onLeadUpdated: () -> Unit
) {

    private var mediaPlayer: MediaPlayer? = null
    private var mediaRecorder: MediaRecorder? = null
    private var isRecording: Boolean = false
    private var recordFile: File? = null
    private var recordStartMs: Long = 0L

    fun show() {
        val dialog = BottomSheetDialog(context)
        val binding = DialogLeadDetailBinding.inflate(LayoutInflater.from(context))
        dialog.setContentView(binding.root)

        val bottomSheet = dialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)
        if (bottomSheet != null) {
            val behavior = BottomSheetBehavior.from(bottomSheet)
            behavior.state = BottomSheetBehavior.STATE_EXPANDED
            behavior.skipCollapsed = true
        }

        dialog.setOnDismissListener {
            releaseMediaPlayer()
            stopActiveRecorderQuietly()
        }

        binding.btnSheetClose.setOnClickListener {
            dialog.dismiss()
        }

        // 1. Instant Rendering from LeadItem (0ms latency)
        binding.tvSheetLeadCode.text = lead.leadCode.ifBlank { "DF-LEAD-${lead.id.takeLast(6)}" }
        binding.tvSheetCompanyName.text = lead.companyName
        val rawContact = lead.contactPerson.trim()
        val displayContact = if (rawContact.isBlank() || rawContact.equals("Decision Maker", ignoreCase = true)) {
            lead.companyName
        } else {
            rawContact
        }
        binding.tvSheetContact.text = "👤 $displayContact"
        binding.tvSheetPhone.text = "📞 ${lead.phone}"
        binding.tvSheetAddress.text = "📍 ${MapsHelper.formatLeadLocation(lead)}"

        if (lead.isStarredByBoss || lead.bossPriority == "HIGH") {
            binding.cardBossNotes.visibility = View.VISIBLE
            val bossNote = lead.bossNotes?.takeIf { it.isNotBlank() } ?: "⭐ High Priority Tier 1 Commercial Account"
            binding.tvSheetBossNotes.text = bossNote
        } else if (!lead.bossNotes.isNullOrBlank()) {
            binding.cardBossNotes.visibility = View.VISIBLE
            binding.tvSheetBossNotes.text = lead.bossNotes
        } else {
            binding.cardBossNotes.visibility = View.GONE
        }

        // Admin-only Calls & Gemini AI Transcripts visibility
        if (!isAdmin) {
            binding.llCallsTranscriptSection.visibility = View.GONE
            binding.btnRecordAudioMemo.visibility = View.GONE
            binding.btnPickAudioFile.visibility = View.GONE
            binding.tvAudioTranscribeStatus.visibility = View.GONE
        } else {
            binding.llCallsTranscriptSection.visibility = View.VISIBLE
            // Standalone On-Phone Audio Memo Recorder
            binding.btnRecordAudioMemo.setOnClickListener {
                if (!isRecording) {
                    startAudioRecording(binding)
                } else {
                    stopAndTranscribeRecording(binding)
                }
            }

            // Pick Any Existing Audio Recording File on Phone
            binding.btnPickAudioFile.setOnClickListener {
                onPickAudioFile { audioFile ->
                    transcribeAndRenderAudio(binding, audioFile, 0)
                }
            }
        }

        // Google Maps Navigation
        binding.btnSheetOpenMaps.setOnClickListener {
            MapsHelper.openLeadInGoogleMaps(context, lead)
        }

        // Log Site Visit Button
        binding.btnSheetLogVisit.setOnClickListener {
            dialog.dismiss()
            onOpenSiteVisit(lead)
        }

        // Convert to Enquiry Button
        binding.btnSheetConvertEnquiry.setOnClickListener {
            AlertDialog.Builder(context)
                .setTitle("Convert to ERP Enquiry")
                .setMessage("Convert ${lead.companyName} into an official D'furn Commercial Enquiry? Runs standalone in cloud.")
                .setPositiveButton("Convert Now") { _, _ ->
                    scope.launch {
                        val result = ApiClient.convertToEnquiry(lead.id, repName)
                        result.onSuccess { enqCode ->
                            ActivityLogger.logEvent(
                                context = context,
                                eventType = "LEAD_CONVERTED",
                                description = "Converted ${lead.companyName} to Enquiry $enqCode",
                                leadId = lead.id,
                                leadName = lead.companyName
                            )
                            Toast.makeText(context, "Converted to Enquiry ($enqCode)!", Toast.LENGTH_LONG).show()
                            dialog.dismiss()
                            onLeadUpdated()
                        }.onFailure { err ->
                            Toast.makeText(context, "Conversion note: ${err.message}", Toast.LENGTH_LONG).show()
                        }
                    }
                }
                .setNegativeButton("Cancel", null)
                .show()
        }

        // 2. Fetch Full Profile Asynchronously
        refreshLeadProfile(binding)

        dialog.show()
    }

    private fun refreshLeadProfile(binding: DialogLeadDetailBinding) {
        scope.launch {
            val result = ApiClient.fetchLeadProfile(lead.id)
            result.onSuccess { profile ->
                withContext(Dispatchers.Main) {
                    if (isAdmin) {
                        renderCallHistory(binding, profile.calls)
                    }
                    renderOutreachMessages(binding, profile.outreachLogs)
                }
            }.onFailure { err ->
                withContext(Dispatchers.Main) {
                    if (isAdmin) {
                        val localCalls = LocalLeadStore.getLocalCallTranscripts(context, lead.id)
                        if (localCalls.isNotEmpty()) {
                            renderCallHistory(binding, localCalls)
                        } else {
                            binding.tvNoCallsNotice.text = "No call history cached yet (${err.message})"
                        }
                    }
                }
            }
        }
    }

    private fun startAudioRecording(binding: DialogLeadDetailBinding) {
        val hasMic = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        if (!hasMic) {
            onRequestRecordAudioPermission()
            Toast.makeText(context, "Please allow Microphone permission and tap Record again.", Toast.LENGTH_LONG).show()
            return
        }

        try {
            val outFile = File(context.cacheDir, "dfurn_memo_${System.currentTimeMillis()}.m4a")
            recordFile = outFile
            recordStartMs = System.currentTimeMillis()

            val rec = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                MediaRecorder(context)
            } else {
                @Suppress("DEPRECATION")
                MediaRecorder()
            }

            rec.apply {
                setAudioSource(MediaRecorder.AudioSource.MIC)
                setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                setAudioSamplingRate(16000)
                setAudioEncodingBitRate(64000)
                setOutputFile(outFile.absolutePath)
                prepare()
                start()
            }

            mediaRecorder = rec
            isRecording = true
            binding.btnRecordAudioMemo.text = "⏹ Stop & Save"
            binding.btnRecordAudioMemo.setTextColor(ContextCompat.getColor(context, R.color.dfurn_red))
            binding.tvAudioTranscribeStatus.visibility = View.GONE
        } catch (e: Exception) {
            Toast.makeText(context, "Could not start microphone: ${e.message}", Toast.LENGTH_LONG).show()
            stopActiveRecorderQuietly()
        }
    }

    private fun stopAndTranscribeRecording(binding: DialogLeadDetailBinding) {
        val outFile = recordFile
        val durationSec = ((System.currentTimeMillis() - recordStartMs) / 1000L).toInt().coerceAtLeast(1)

        stopActiveRecorderQuietly()
        binding.btnRecordAudioMemo.text = "🎙 Record Audio"
        binding.btnRecordAudioMemo.setTextColor(ContextCompat.getColor(context, R.color.dfurn_black))

        if (outFile != null && outFile.exists() && outFile.length() > 512L) {
            transcribeAndRenderAudio(binding, outFile, durationSec)
        } else {
            binding.tvAudioTranscribeStatus.visibility = View.GONE
            Toast.makeText(context, "Recording was too short.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun transcribeAndRenderAudio(binding: DialogLeadDetailBinding, audioFile: File, durationSec: Int) {
        binding.btnRecordAudioMemo.isEnabled = false
        binding.btnPickAudioFile.isEnabled = false

        scope.launch {
            val result = ApiClient.transcribeAudioForLead(
                context = context,
                lead = lead,
                audioFile = audioFile,
                durationSeconds = durationSec,
                repName = repName
            )

            withContext(Dispatchers.Main) {
                binding.btnRecordAudioMemo.isEnabled = true
                binding.btnPickAudioFile.isEnabled = true

                result.onSuccess { _ ->
                    Toast.makeText(context, "Recording saved to Cloud.", Toast.LENGTH_SHORT).show()
                    refreshLeadProfile(binding)
                    onLeadUpdated()
                }.onFailure { err ->
                    Toast.makeText(context, "Upload note: ${err.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun stopActiveRecorderQuietly() {
        try {
            mediaRecorder?.apply {
                stop()
                release()
            }
        } catch (_: Exception) {}
        mediaRecorder = null
        isRecording = false
    }

    private fun renderCallHistory(binding: DialogLeadDetailBinding, calls: List<CallSessionDetail>) {
        binding.llCallHistoryContainer.removeAllViews()

        if (calls.isEmpty()) {
            binding.llCallHistoryContainer.addView(binding.tvNoCallsNotice.apply {
                text = "No recorded call sessions yet. Tap '🎙 Record Audio' or '📁 Pick Recording' above."
                visibility = View.VISIBLE
            })
            return
        }

        for ((index, call) in calls.withIndex()) {
            val itemBinding = ItemCallTranscriptBlockBinding.inflate(
                LayoutInflater.from(context),
                binding.llCallHistoryContainer,
                false
            )

            val outcomeText = call.outcome?.replace("_", " ") ?: "Call"
            val dur = if (call.durationSeconds > 0) call.durationFormatted else "Recorded"
            itemBinding.tvCallOutcomeTag.text = "📞 $outcomeText ($dur)"
            itemBinding.tvCallDate.text = formatTimestamp(call.createdAt)

            if (!call.aiSummary.isNullOrBlank()) {
                itemBinding.tvAiSummary.visibility = View.VISIBLE
                itemBinding.tvAiSummary.text = "AI Summary: ${call.aiSummary}"
            } else {
                itemBinding.tvAiSummary.visibility = View.GONE
            }

            val fullTranscript = call.transcription
            if (!fullTranscript.isNullOrBlank()) {
                itemBinding.btnToggleTranscript.visibility = View.VISIBLE
                itemBinding.tvVerbatimTranscript.text = fullTranscript

                // Automatically expand the newest transcript so user sees it immediately!
                if (index == 0) {
                    itemBinding.llTranscriptSection.visibility = View.VISIBLE
                    itemBinding.btnToggleTranscript.text = "▲ Hide Transcript"
                }

                itemBinding.btnToggleTranscript.setOnClickListener {
                    if (itemBinding.llTranscriptSection.visibility == View.VISIBLE) {
                        itemBinding.llTranscriptSection.visibility = View.GONE
                        itemBinding.btnToggleTranscript.text = "▼ View Full Transcript"
                    } else {
                        itemBinding.llTranscriptSection.visibility = View.VISIBLE
                        itemBinding.btnToggleTranscript.text = "▲ Hide Transcript"
                    }
                }

                itemBinding.btnCopyTranscript.setOnClickListener {
                    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    val clip = ClipData.newPlainText("Call Transcript", fullTranscript)
                    clipboard.setPrimaryClip(clip)
                    Toast.makeText(context, "Full verbatim transcript copied to clipboard!", Toast.LENGTH_SHORT).show()
                }
            } else {
                itemBinding.btnToggleTranscript.visibility = View.GONE
            }

            val audioUrl = call.recordingUrl
            if (!audioUrl.isNullOrBlank()) {
                itemBinding.btnPlayAudio.visibility = View.VISIBLE
                itemBinding.btnPlayAudio.setOnClickListener {
                    playAudioRecording(audioUrl, itemBinding)
                }
            } else {
                itemBinding.btnPlayAudio.visibility = View.GONE
            }

            binding.llCallHistoryContainer.addView(itemBinding.root)
        }
    }

    private fun renderOutreachMessages(binding: DialogLeadDetailBinding, messages: List<OutreachMessageDetail>) {
        binding.llOutreachMessagesContainer.removeAllViews()

        if (messages.isEmpty()) {
            binding.llOutreachMessagesContainer.addView(binding.tvNoMessagesNotice.apply {
                text = "No outreach messages recorded yet."
                visibility = View.VISIBLE
            })
            return
        }

        for (msg in messages) {
            val itemBinding = ItemOutreachMessageBlockBinding.inflate(
                LayoutInflater.from(context),
                binding.llOutreachMessagesContainer,
                false
            )

            val channelBadge = if (msg.channel.equals("WHATSAPP", ignoreCase = true)) "💬 WhatsApp" else "✉ SMS"
            itemBinding.tvOutreachChannelBadge.text = channelBadge
            itemBinding.tvOutreachRecipient.text = " · ${msg.recipientPhone}"
            itemBinding.tvOutreachTimestamp.text = formatTimestamp(msg.dispatchedAt)
            itemBinding.tvOutreachBody.text = msg.messageContent

            binding.llOutreachMessagesContainer.addView(itemBinding.root)
        }
    }

    private fun playAudioRecording(audioUrl: String, itemBinding: ItemCallTranscriptBlockBinding) {
        try {
            releaseMediaPlayer()
            itemBinding.btnPlayAudio.text = "⏳ Loading..."

            mediaPlayer = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .build()
                )
                setDataSource(audioUrl)
                setOnPreparedListener { mp ->
                    mp.start()
                    itemBinding.btnPlayAudio.text = "⏹ Stop"
                }
                setOnCompletionListener {
                    itemBinding.btnPlayAudio.text = "▶ Play Audio"
                    releaseMediaPlayer()
                }
                setOnErrorListener { _, _, _ ->
                    itemBinding.btnPlayAudio.text = "▶ Play Audio"
                    Toast.makeText(context, "Could not stream audio", Toast.LENGTH_SHORT).show()
                    true
                }
                prepareAsync()
            }
        } catch (e: Exception) {
            itemBinding.btnPlayAudio.text = "▶ Play Audio"
            Toast.makeText(context, "Audio error: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    private fun releaseMediaPlayer() {
        mediaPlayer?.let {
            if (it.isPlaying) it.stop()
            it.release()
        }
        mediaPlayer = null
    }

    private fun formatTimestamp(isoString: String): String {
        return TimeFormatHelper.formatDateTimeIst(isoString)
    }
}
