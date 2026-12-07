package com.dfurn.telephony

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.core.content.ContextCompat
import com.dfurn.telephony.databinding.DialogLeadDetailBinding
import com.dfurn.telephony.databinding.ItemCallTranscriptBlockBinding
import com.dfurn.telephony.databinding.ItemOutreachMessageBlockBinding
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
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
    private val userRole: String = "SALES",
    private val isAdmin: Boolean = false,
    private val canViewCallRecordings: Boolean = isAdmin,
    private val canConvertLead: Boolean = true,
    private val canDeleteLead: Boolean = isAdmin,
    private val managers: List<LeadManagerSummary> = emptyList(),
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

    private var currentStatus: String = lead.status
    private var currentConvertedEnquiryId: String? = lead.convertedEnquiryId
    private var currentConvertedEnquiryNumber: String? = lead.convertedEnquiryNumber
    private var currentContactedAt: String? = lead.contactedAt
    private var currentCallsCount: Int = lead.counts.calls
    private var currentOutreachCount: Int = lead.counts.outreach
    private var currentRawContactChannels: List<String> = lead.rawContactChannels
    private var currentHasCompletedVisit: Boolean = lead.latestVisit?.status == "COMPLETED"
    private var currentAuditLog: List<LeadAuditEntry> = lead.auditLog
    private var currentBossNotes: String? = lead.bossNotes
    private var currentBossPriority: String = lead.bossPriority
    private var currentStarred: Boolean = lead.isStarredByBoss
    private var currentAssignedToId: String? = lead.assignedToId

    fun show() {
        val dialog = BottomSheetDialog(context)
        val binding = DialogLeadDetailBinding.inflate(LayoutInflater.from(context))
        dialog.setContentView(binding.root)

        val bottomSheet = dialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)
        if (bottomSheet != null) {
            val behavior = BottomSheetBehavior.from(bottomSheet)
            behavior.state = BottomSheetBehavior.STATE_EXPANDED
            behavior.skipCollapsed = true
            behavior.isHideable = true
            behavior.isDraggable = true
            binding.nsvSheetScroll.setOnScrollChangeListener(
                androidx.core.widget.NestedScrollView.OnScrollChangeListener { v, _, scrollY, _, _ ->
                    behavior.isDraggable = (scrollY <= 0 && !v.canScrollVertically(-1))
                }
            )
            binding.nsvSheetScroll.setOnTouchListener { v, event ->
                val atTop = v.scrollY <= 0 && !v.canScrollVertically(-1)
                behavior.isDraggable = atTop
                if (event.actionMasked == android.view.MotionEvent.ACTION_UP || event.actionMasked == android.view.MotionEvent.ACTION_CANCEL) {
                    v.parent?.requestDisallowInterceptTouchEvent(false)
                } else {
                    v.parent?.requestDisallowInterceptTouchEvent(!atTop)
                }
                false
            }
        }

        dialog.setOnDismissListener {
            releaseMediaPlayer()
            stopActiveRecorderQuietly()
        }

        binding.btnSheetClose.setOnClickListener { dialog.dismiss() }

        // 1. Instant Header Rendering
        binding.tvSheetLeadCode.text = lead.leadCode.ifBlank { "DF-LEAD-${lead.id.takeLast(6)}" }
        binding.tvSheetCompanyName.text = lead.companyName
        val rawContact = lead.contactPerson.trim()
        val displayContact = if (rawContact.isBlank() || rawContact.equals("Decision Maker", ignoreCase = true)) {
            lead.companyName
        } else {
            rawContact
        }
        binding.tvSheetContact.text = displayContact
        binding.tvSheetPhone.text = lead.phone
        binding.tvSheetAddress.text = MapsHelper.formatLeadLocation(lead)

        renderEmailWebsite(binding, lead.email, lead.website)
        renderBossCard(binding)
        renderStageButtons(binding)
        updateConvertButtonState(binding)
        renderAuditLog(binding, currentAuditLog)

        // 2. Call History & Gemini Recordings (Admin / Manager / Lead Analyst)
        val hasAdminAccess = isAdmin || LeadRules.isManagerOrAdminRole(userRole)
        if (!canViewCallRecordings) {
            binding.llCallsTranscriptSection.visibility = View.GONE
            binding.btnRecordAudioMemo.visibility = View.GONE
            binding.btnPickAudioFile.visibility = View.GONE
            binding.tvAudioTranscribeStatus.visibility = View.GONE
        } else {
            binding.llCallsTranscriptSection.visibility = View.VISIBLE
            binding.btnRecordAudioMemo.setOnClickListener {
                if (!isRecording) startAudioRecording(binding)
                else stopAndTranscribeRecording(binding)
            }
            binding.btnPickAudioFile.setOnClickListener {
                onPickAudioFile { audioFile -> transcribeAndRenderAudio(binding, audioFile, 0) }
            }
        }

        // Sent Messages (WhatsApp & SMS) and full activity history are Admin-only
        binding.llOutreachMessagesSection.visibility = if (hasAdminAccess) View.VISIBLE else View.GONE
        binding.tvNotesHistoryHeader.text = if (hasAdminAccess) "NOTES & HISTORY" else "LEAD ANALYST NOTES"

        // 3. Persistent Account Notes (Callers + Managers)
        binding.btnSaveAccountNote.setOnClickListener {
            val text = binding.etAccountNote.text.toString().trim()
            if (text.isBlank()) {
                Toast.makeText(context, "Enter a note before saving.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            binding.btnSaveAccountNote.isEnabled = false
            binding.btnSaveAccountNote.text = "..."
            scope.launch {
                val res = ApiClient.addPersistentNote(
                    leadId = lead.id,
                    note = text,
                    changedBy = repName,
                    userRole = userRole
                )
                withContext(Dispatchers.Main) {
                    binding.btnSaveAccountNote.isEnabled = true
                    binding.btnSaveAccountNote.text = "Save"
                    res.onSuccess { updatedAudit ->
                        binding.etAccountNote.setText("")
                        currentAuditLog = updatedAudit
                        renderAuditLog(binding, updatedAudit)
                        val noteToast = if (isAdmin || LeadRules.isManagerOrAdminRole(userRole)) {
                            "✓ Note saved permanently."
                        } else {
                            "✓ Note saved for Admin review."
                        }
                        Toast.makeText(context, noteToast, Toast.LENGTH_SHORT).show()
                        onLeadUpdated()
                    }.onFailure { err ->
                        Toast.makeText(context, "Save note error: ${err.message}", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }

        // 4. Manager-Only Controls (Assign / Unassign / Directive / Star / Delete)
        setupManagerControls(binding, dialog)

        binding.btnSheetOpenMaps.setOnClickListener {
            MapsHelper.openLeadInGoogleMaps(context, lead)
        }

        binding.btnSheetLogVisit.setOnClickListener {
            dialog.dismiss()
            onOpenSiteVisit(lead)
        }

        // 5. Gated Enquiry Conversion Button
        binding.btnSheetConvertEnquiry.setOnClickListener {
            val gate = LeadRules.canConvertToEnquiry(
                status = currentStatus,
                convertedEnquiryId = currentConvertedEnquiryId,
                contactedAt = currentContactedAt,
                callsCount = currentCallsCount,
                hasCompletedVisit = currentHasCompletedVisit,
                auditEntries = currentAuditLog,
                outreachCount = currentOutreachCount
            )
            if (!gate.allowed) {
                Toast.makeText(context, gate.reason ?: "Contact and mark Interested first.", Toast.LENGTH_LONG).show()
                return@setOnClickListener
            }

            AlertDialog.Builder(context)
                .setTitle("Convert to ERP Enquiry")
                .setMessage("Convert ${lead.companyName} and transfer all site visit products, photos, and call logs to a new ERP Enquiry?")
                .setPositiveButton("Convert Now") { _, _ ->
                    binding.btnSheetConvertEnquiry.isEnabled = false
                    binding.btnSheetConvertEnquiry.text = "Converting..."
                    val session = AuthSessionManager.getSession(context)
                    scope.launch {
                        val result = ApiClient.convertToEnquiry(
                            leadId = lead.id,
                            repName = repName,
                            enteredByUserId = session?.userId,
                            sessionEmployeeId = session?.employeeId,
                            userRole = userRole
                        )
                        withContext(Dispatchers.Main) {
                            result.onSuccess { enqCode ->
                                currentStatus = "CONVERTED"
                                currentConvertedEnquiryNumber = enqCode
                                currentConvertedEnquiryId = enqCode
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
                                updateConvertButtonState(binding)
                                Toast.makeText(context, "Conversion error: ${err.message}", Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                }
                .setNegativeButton("Cancel", null)
                .show()
        }

        // 6. Hydrate Full Profile from Cloud
        refreshLeadProfile(binding)

        dialog.show()
    }

    private fun renderEmailWebsite(binding: DialogLeadDetailBinding, email: String?, website: String?) {
        val parts = listOfNotNull(
            email?.takeIf { it.isNotBlank() },
            website?.takeIf { it.isNotBlank() }
        )
        if (parts.isNotEmpty()) {
            binding.tvSheetEmailWebsite.visibility = View.VISIBLE
            binding.tvSheetEmailWebsite.text = parts.joinToString(" · ")
        } else {
            binding.tvSheetEmailWebsite.visibility = View.GONE
        }
    }

    private fun renderBossCard(binding: DialogLeadDetailBinding) {
        if (currentStarred || currentBossPriority == "HIGH") {
            binding.cardBossNotes.visibility = View.VISIBLE
            val bossNote = currentBossNotes?.takeIf { it.isNotBlank() } ?: "Priority Tier 1 Commercial Account"
            binding.tvSheetBossNotes.text = bossNote
        } else if (!currentBossNotes.isNullOrBlank()) {
            binding.cardBossNotes.visibility = View.VISIBLE
            binding.tvSheetBossNotes.text = currentBossNotes
        } else {
            binding.cardBossNotes.visibility = View.GONE
        }
    }

    private fun renderStageButtons(binding: DialogLeadDetailBinding) {
        binding.llStageButtonsRow.removeAllViews()
        binding.tvSheetStageHeader.text = "PROGRESS: ${LeadRules.statusDisplayLabel(currentStatus).uppercase()}"

        val channelSummary = LeadRules.getLeadContactChannels(
            status = currentStatus,
            contactedAt = currentContactedAt,
            callsCount = currentCallsCount,
            outreachCount = currentOutreachCount,
            rawContactChannels = currentRawContactChannels,
            auditEntries = currentAuditLog
        )
        if (channelSummary.hasContact && !channelSummary.label.isNullOrBlank()) {
            binding.tvSheetContactChannelSummary.visibility = View.VISIBLE
            binding.tvSheetContactChannelSummary.text = when {
                channelSummary.byCall && channelSummary.byText -> "How Contacted: Call & Text"
                channelSummary.byCall -> "How Contacted: By Call"
                channelSummary.byText -> "How Contacted: By WhatsApp / Text"
                else -> "How Contacted: Marked Manually"
            }
            binding.tvSheetContactChannelSummary.setTextColor(
                if (channelSummary.isManual) Color.parseColor("#6B7280") else Color.parseColor("#065F46")
            )
        } else {
            binding.tvSheetContactChannelSummary.visibility = View.GONE
        }

        val stages = listOf(
            "CONTACTED" to "Contacted",
            "FOLLOW_UP" to "Follow-Up",
            "INTERESTED" to "Interested",
            "QUALIFIED" to "Qualified",
            "DISQUALIFIED" to "Not a Fit"
        )

        fun executeStageUpdate(stageKey: String, label: String, contactChannel: String? = null) {
            scope.launch {
                val res = ApiClient.updateLeadStatus(
                    leadId = lead.id,
                    newStatus = stageKey,
                    changedBy = repName,
                    userRole = userRole,
                    contactChannel = contactChannel
                )
                withContext(Dispatchers.Main) {
                    res.onSuccess {
                        currentStatus = stageKey
                        if (stageKey in listOf("CONTACTED", "FOLLOW_UP")) {
                            currentContactedAt = currentContactedAt ?: "now"
                        }
                        if (contactChannel != null) {
                            currentRawContactChannels = (currentRawContactChannels + contactChannel).distinct()
                        }
                        renderStageButtons(binding)
                        updateConvertButtonState(binding)
                        Toast.makeText(context, "Progress updated to $label", Toast.LENGTH_SHORT).show()
                        refreshLeadProfile(binding)
                        onLeadUpdated()
                    }.onFailure { err ->
                        renderStageButtons(binding)
                        Toast.makeText(context, "Stage error: ${err.message}", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }

        fun makeStageButton(stageKey: String, label: String): MaterialButton {
            val active = currentStatus == stageKey
            val transitionCheck = LeadRules.canTransitionLeadStatus(currentStatus, stageKey, currentConvertedEnquiryId)
            val completedEarlier = transitionCheck.isCompletedStep && !active
            val canTap = transitionCheck.allowed

            val displayText = when {
                active -> "✓ $label"
                completedEarlier -> "✓ $label"
                else -> label
            }

            return MaterialButton(context).apply {
                text = displayText
                textSize = 11f
                setTypeface(typeface, Typeface.BOLD)
                cornerRadius = 18
                insetTop = 0
                insetBottom = 0
                minWidth = 0
                minimumWidth = 0
                setPadding(10, 0, 10, 0)
                isAllCaps = false
                isEnabled = canTap
                maxLines = 1
                setTextColor(
                    when {
                        active -> Color.WHITE
                        completedEarlier -> Color.parseColor("#6B7280")
                        stageKey == "DISQUALIFIED" && canTap -> Color.parseColor("#DC2626")
                        !canTap -> Color.parseColor("#9CA3AF")
                        else -> Color.parseColor("#333333")
                    }
                )
                backgroundTintList = ColorStateList.valueOf(
                    when {
                        active -> Color.BLACK
                        completedEarlier -> Color.parseColor("#F3F4F6")
                        !canTap -> Color.parseColor("#F9FAFB")
                        else -> Color.parseColor("#FAF8F5")
                    }
                )
                strokeColor = ColorStateList.valueOf(
                    when {
                        active -> Color.BLACK
                        completedEarlier -> Color.parseColor("#E5E7EB")
                        stageKey == "DISQUALIFIED" && canTap -> Color.parseColor("#FCA5A5")
                        else -> Color.parseColor("#DCD5C4")
                    }
                )
                strokeWidth = 2
                setOnClickListener {
                    if (!canTap) return@setOnClickListener
                    if (stageKey == "CONTACTED") {
                        AlertDialog.Builder(context)
                            .setTitle("How was the client contacted?")
                            .setMessage("Choose whether you reached out by phone call or by WhatsApp / text.")
                            .setPositiveButton("By Call") { _, _ ->
                                isEnabled = false
                                executeStageUpdate(stageKey, label, "CALL")
                            }
                            .setNegativeButton("By Text / WhatsApp") { _, _ ->
                                isEnabled = false
                                executeStageUpdate(stageKey, label, "TEXT")
                            }
                            .setNeutralButton("Cancel", null)
                            .show()
                        return@setOnClickListener
                    }
                    isEnabled = false
                    executeStageUpdate(stageKey, label)
                }
            }
        }

        // Non-scrolling 2-row grid so all 5 progress buttons fit cleanly without horizontal scrolling
        val density = context.resources.displayMetrics.density
        val btnHeightPx = (36 * density).toInt()
        val gapPx = (6 * density).toInt()
        val rowGroups = listOf(stages.take(3), stages.drop(3))
        rowGroups.forEachIndexed { rowIdx, rowStages ->
            val rowLayout = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    if (rowIdx > 0) topMargin = gapPx
                }
            }
            rowStages.forEachIndexed { colIdx, (stageKey, label) ->
                val btn = makeStageButton(stageKey, label).apply {
                    layoutParams = LinearLayout.LayoutParams(0, btnHeightPx, 1f).apply {
                        if (colIdx < rowStages.size - 1) marginEnd = gapPx
                    }
                }
                rowLayout.addView(btn)
            }
            binding.llStageButtonsRow.addView(rowLayout)
        }
    }

    private fun updateConvertButtonState(binding: DialogLeadDetailBinding) {
        if (!currentConvertedEnquiryNumber.isNullOrBlank()) {
            binding.btnSheetConvertEnquiry.visibility = View.VISIBLE
            binding.btnSheetConvertEnquiry.isEnabled = false
            binding.btnSheetConvertEnquiry.text = currentConvertedEnquiryNumber
            binding.btnSheetConvertEnquiry.backgroundTintList = ColorStateList.valueOf(Color.parseColor("#FFF7ED"))
            binding.btnSheetConvertEnquiry.setTextColor(Color.parseColor("#C2410C"))
            binding.tvConvertGateHint.text = "Lead converted to ERP Enquiry ${currentConvertedEnquiryNumber}."
            return
        }

        if (!canConvertLead) {
            binding.btnSheetConvertEnquiry.visibility = View.GONE
            binding.tvConvertGateHint.text = "Enquiry conversion is restricted by role permissions."
            return
        }
        binding.btnSheetConvertEnquiry.visibility = View.VISIBLE

        val gate = LeadRules.canConvertToEnquiry(
            status = currentStatus,
            convertedEnquiryId = currentConvertedEnquiryId,
            contactedAt = currentContactedAt,
            callsCount = currentCallsCount,
            hasCompletedVisit = currentHasCompletedVisit,
            auditEntries = currentAuditLog,
            outreachCount = currentOutreachCount
        )

        if (gate.allowed) {
            binding.btnSheetConvertEnquiry.isEnabled = true
            binding.btnSheetConvertEnquiry.text = "Convert to Enquiry"
            binding.btnSheetConvertEnquiry.backgroundTintList = ColorStateList.valueOf(Color.parseColor("#FF7700"))
            binding.btnSheetConvertEnquiry.setTextColor(Color.WHITE)
            binding.tvConvertGateHint.text = "Ready to convert to Enquiry."
        } else {
            binding.btnSheetConvertEnquiry.isEnabled = false
            binding.btnSheetConvertEnquiry.text = "Convert to Enquiry"
            binding.btnSheetConvertEnquiry.backgroundTintList = ColorStateList.valueOf(Color.parseColor("#F4F1EC"))
            binding.btnSheetConvertEnquiry.setTextColor(Color.parseColor("#8B8778"))
            binding.tvConvertGateHint.text = gate.reason ?: "Contact the lead and mark Interested before converting."
        }
    }

    private fun setupManagerControls(binding: DialogLeadDetailBinding, dialog: BottomSheetDialog) {
        if (!isAdmin && !LeadRules.isManagerOrAdminRole(userRole)) {
            binding.cardManagerControls.visibility = View.GONE
            return
        }
        binding.cardManagerControls.visibility = View.VISIBLE
        binding.btnDetailDeleteLead.visibility = if (canDeleteLead) View.VISIBLE else View.GONE

        val ids = mutableListOf<String?>(null)
        val labels = mutableListOf("Unassign (General Queue)")
        managers.forEach { m ->
            ids.add(m.employeeId)
            labels.add("${m.name} (${m.employeeCode})")
        }
        binding.spinnerDetailAssignee.adapter = ArrayAdapter(
            context,
            android.R.layout.simple_spinner_dropdown_item,
            labels
        )
        val initialIdx = ids.indexOfFirst { it == currentAssignedToId }.takeIf { it >= 0 } ?: 0
        binding.spinnerDetailAssignee.setSelection(initialIdx)

        binding.btnDetailApplyAssign.setOnClickListener {
            val targetId = ids.getOrNull(binding.spinnerDetailAssignee.selectedItemPosition)
            binding.btnDetailApplyAssign.isEnabled = false
            scope.launch {
                val res = ApiClient.assignOrUnassignLead(
                    leadId = lead.id,
                    assignedToId = targetId,
                    changedBy = repName,
                    userRole = userRole
                )
                withContext(Dispatchers.Main) {
                    binding.btnDetailApplyAssign.isEnabled = true
                    res.onSuccess {
                        currentAssignedToId = targetId
                        Toast.makeText(
                            context,
                            if (targetId == null) "Lead unassigned to General Queue." else "Lead assigned.",
                            Toast.LENGTH_SHORT
                        ).show()
                        refreshLeadProfile(binding)
                        onLeadUpdated()
                    }.onFailure { err ->
                        Toast.makeText(context, "Assign error: ${err.message}", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }

        binding.btnDetailPriorityStar.text = if (currentStarred) "Starred" else "Star Priority"
        binding.btnDetailPriorityStar.setOnClickListener {
            val nextStar = !currentStarred
            val nextPriority = if (nextStar) "HIGH" else "NORMAL"
            binding.btnDetailPriorityStar.isEnabled = false
            scope.launch {
                val res = ApiClient.updateLeadPriorityAndDirective(
                    leadId = lead.id,
                    isStarredByBoss = nextStar,
                    bossPriority = nextPriority,
                    bossNotes = currentBossNotes,
                    userRole = userRole
                )
                withContext(Dispatchers.Main) {
                    binding.btnDetailPriorityStar.isEnabled = true
                    res.onSuccess {
                        currentStarred = nextStar
                        currentBossPriority = nextPriority
                        binding.btnDetailPriorityStar.text = if (nextStar) "Starred" else "Star Priority"
                        renderBossCard(binding)
                        onLeadUpdated()
                    }.onFailure { err ->
                        Toast.makeText(context, "Priority error: ${err.message}", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }

        binding.btnDetailEditDirective.setOnClickListener {
            val input = EditText(context).apply {
                setText(currentBossNotes ?: "")
                hint = "Enter manager note for team member..."
            }
            AlertDialog.Builder(context)
                .setTitle("Manager Note")
                .setView(input)
                .setPositiveButton("Save") { _, _ ->
                    val newNotes = input.text.toString().trim()
                    scope.launch {
                        val res = ApiClient.updateLeadPriorityAndDirective(
                            leadId = lead.id,
                            isStarredByBoss = currentStarred,
                            bossPriority = currentBossPriority,
                            bossNotes = newNotes,
                            userRole = userRole
                        )
                        withContext(Dispatchers.Main) {
                            res.onSuccess {
                                currentBossNotes = newNotes
                                renderBossCard(binding)
                                Toast.makeText(context, "Manager note saved.", Toast.LENGTH_SHORT).show()
                                onLeadUpdated()
                            }.onFailure { err ->
                                Toast.makeText(context, "Save error: ${err.message}", Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                }
                .setNegativeButton("Cancel", null)
                .show()
        }

        val isConverted = !currentConvertedEnquiryId.isNullOrBlank()
        binding.btnDetailDeleteLead.isEnabled = !isConverted
        if (isConverted) {
            binding.btnDetailDeleteLead.alpha = 0.45f
        }
        binding.btnDetailDeleteLead.setOnClickListener {
            if (!currentConvertedEnquiryId.isNullOrBlank()) {
                Toast.makeText(context, "Converted leads cannot be deleted.", Toast.LENGTH_LONG).show()
                return@setOnClickListener
            }
            AlertDialog.Builder(context)
                .setTitle("Delete Lead")
                .setMessage("Permanently delete ${lead.companyName} and all linked logs/visits?")
                .setPositiveButton("Delete") { _, _ ->
                    binding.btnDetailDeleteLead.isEnabled = false
                    scope.launch {
                        val res = ApiClient.deleteLead(lead.id, userRole)
                        withContext(Dispatchers.Main) {
                            res.onSuccess {
                                Toast.makeText(context, "Lead deleted.", Toast.LENGTH_SHORT).show()
                                dialog.dismiss()
                                onLeadUpdated()
                            }.onFailure { err ->
                                binding.btnDetailDeleteLead.isEnabled = true
                                Toast.makeText(context, "Delete error: ${err.message}", Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                }
                .setNegativeButton("Cancel", null)
                .show()
        }
    }

    private fun refreshLeadProfile(binding: DialogLeadDetailBinding) {
        scope.launch {
            val result = ApiClient.fetchLeadProfile(lead.id)
            result.onSuccess { profile ->
                withContext(Dispatchers.Main) {
                    currentStatus = profile.status
                    currentConvertedEnquiryId = profile.convertedEnquiryId
                    currentConvertedEnquiryNumber = profile.convertedEnquiryNumber
                    currentContactedAt = profile.contactedAt
                    currentCallsCount = profile.calls.size
                    currentOutreachCount = profile.outreachLogs.size
                    currentRawContactChannels = profile.rawContactChannels
                    currentHasCompletedVisit = profile.siteVisits.any { it.status == "COMPLETED" }
                    currentAuditLog = profile.auditLog
                    currentBossNotes = profile.bossNotes
                    currentBossPriority = profile.bossPriority
                    currentStarred = profile.isStarredByBoss
                    currentAssignedToId = profile.assignedToId

                    renderEmailWebsite(binding, profile.email, profile.website)
                    renderBossCard(binding)
                    renderContactChannels(binding, profile.contactChannels)
                    renderStageButtons(binding)
                    updateConvertButtonState(binding)
                    renderSiteVisits(binding, profile.siteVisits)
                    renderAuditLog(binding, profile.auditLog)
                    if (canViewCallRecordings) {
                        renderCallHistory(binding, profile.calls)
                    }
                    if (isAdmin || LeadRules.isManagerOrAdminRole(userRole)) {
                        renderOutreachMessages(binding, profile.outreachLogs)
                    }
                }
            }.onFailure { err ->
                withContext(Dispatchers.Main) {
                    if (canViewCallRecordings) {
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

    private fun renderContactChannels(binding: DialogLeadDetailBinding, channels: List<LeadContactChannel>) {
        binding.llContactChannelsContainer.removeAllViews()
        if (channels.size <= 1) return

        for (ch in channels) {
            val row = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(16, 10, 16, 10)
                setBackgroundColor(Color.parseColor("#FAF8F5"))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = 8 }
            }

            val textCol = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            textCol.addView(TextView(context).apply {
                text = ch.number
                textSize = 12.5f
                setTypeface(Typeface.MONOSPACE, Typeface.BOLD)
                setTextColor(Color.BLACK)
            })
            textCol.addView(TextView(context).apply {
                text = ch.label
                textSize = 10.5f
                setTextColor(Color.parseColor("#8B8778"))
            })
            row.addView(textCol)

            val dialBtn = MaterialButton(context).apply {
                text = "Dial"
                textSize = 11f
                isAllCaps = false
                insetTop = 0
                insetBottom = 0
                cornerRadius = 12
                setTextColor(Color.WHITE)
                backgroundTintList = ColorStateList.valueOf(Color.BLACK)
                setOnClickListener {
                    AlertDialog.Builder(context)
                        .setTitle("Call ${ch.label}?")
                        .setMessage("Place a call to ${lead.companyName} (${ch.number})?")
                        .setPositiveButton("Call Now") { _, _ ->
                            val dialIntent = Intent(context, TelephonyService::class.java).apply {
                                action = TelephonyService.ACTION_DIAL
                                putExtra("number", ch.number)
                                putExtra("company", lead.companyName)
                                putExtra("leadId", lead.id)
                                putExtra("sessionId", "MOBILE-${System.currentTimeMillis()}")
                            }
                            Toast.makeText(context, "✓ Dialing ${ch.number}...", Toast.LENGTH_SHORT).show()
                            try {
                                ContextCompat.startForegroundService(context, dialIntent)
                            } catch (_: Exception) {
                                try {
                                    val cleanDigits = ch.number.replace("[^0-9+]".toRegex(), "")
                                    context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$cleanDigits")))
                                } catch (_: Exception) {}
                            }
                        }
                        .setNegativeButton("Cancel", null)
                        .show()
                }
            }
            row.addView(dialBtn)
            binding.llContactChannelsContainer.addView(row)
        }
    }

    private fun renderSiteVisits(binding: DialogLeadDetailBinding, visits: List<SiteVisitDetail>) {
        binding.llSiteVisitsContainer.removeAllViews()
        if (visits.isEmpty()) {
            binding.llSiteVisitsContainer.addView(binding.tvNoVisitsNotice.apply {
                visibility = View.VISIBLE
            })
            return
        }

        for (visit in visits) {
            val card = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(24, 20, 24, 20)
                setBackgroundColor(Color.parseColor("#FAF8F5"))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = 16 }
            }

            card.addView(TextView(context).apply {
                val verified = if (visit.isGeofenceVerified) " · ✓ Geofence" else ""
                text = "📍 ${visit.visitCode} · ${visit.status}$verified"
                textSize = 12.5f
                setTypeface(typeface, Typeface.BOLD)
                setTextColor(Color.BLACK)
            })

            card.addView(TextView(context).apply {
                text = "Readiness: ${visit.siteReadiness} · Property: ${visit.propertyType ?: "–"}"
                textSize = 11.5f
                setTextColor(Color.parseColor("#444444"))
                setPadding(0, 6, 0, 6)
            })

            card.addView(TextView(context).apply {
                text = "Lift: ${if (visit.liftAvailable) "Yes" else "No"} · Loading Bay: ${if (visit.loadingBayAccess) "Yes" else "No"} · Power: ${if (visit.powerReady) "Ready" else "Pending"} · Floor Plan: ${if (visit.floorPlanAvailable) "Yes" else "Pending"}"
                textSize = 10.5f
                setTextColor(Color.parseColor("#666258"))
                setPadding(0, 0, 0, 10)
            })

            if (visit.normalizedProducts.isNotEmpty()) {
                card.addView(TextView(context).apply {
                    text = "SCOPED PRODUCTS (${visit.normalizedProducts.size})"
                    textSize = 10.5f
                    setTypeface(typeface, Typeface.BOLD)
                    setTextColor(Color.parseColor("#FF7700"))
                    setPadding(0, 6, 0, 6)
                })

                for (prod in visit.normalizedProducts) {
                    val prodRow = LinearLayout(context).apply {
                        orientation = LinearLayout.HORIZONTAL
                        gravity = Gravity.CENTER_VERTICAL
                        setPadding(16, 12, 16, 12)
                        setBackgroundColor(Color.WHITE)
                        layoutParams = LinearLayout.LayoutParams(
                            LinearLayout.LayoutParams.MATCH_PARENT,
                            LinearLayout.LayoutParams.WRAP_CONTENT
                        ).apply { bottomMargin = 8 }
                    }

                    val thumbView = ImageView(context).apply {
                        layoutParams = LinearLayout.LayoutParams(84, 84).apply { marginEnd = 16 }
                        scaleType = ImageView.ScaleType.CENTER_CROP
                        setBackgroundColor(Color.parseColor("#F4F1EC"))
                    }
                    if (!prod.thumbnail.isNullOrBlank()) {
                        ProductImageLoader.loadThumb(thumbView, prod.thumbnail, 8f)
                    }
                    prodRow.addView(thumbView)

                    val infoCol = LinearLayout(context).apply {
                        orientation = LinearLayout.VERTICAL
                        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    }
                    infoCol.addView(TextView(context).apply {
                        val sku = prod.productCode?.let { " ($it)" } ?: ""
                        text = "${prod.productName}$sku"
                        textSize = 12.5f
                        setTypeface(typeface, Typeface.BOLD)
                        setTextColor(Color.BLACK)
                    })
                    infoCol.addView(TextView(context).apply {
                        val priceText = if (prod.unitPrice != null && prod.unitPrice > 0) {
                            " · ₹${(prod.unitPrice * prod.quantity).toInt()}"
                        } else ""
                        text = "${prod.dimensionsLabel ?: "Dimensions pending"}$priceText"
                        textSize = 11f
                        setTypeface(Typeface.MONOSPACE, Typeface.NORMAL)
                        setTextColor(Color.parseColor("#555555"))
                    })
                    if (!prod.notes.isNullOrBlank()) {
                        infoCol.addView(TextView(context).apply {
                            text = prod.notes
                            textSize = 10.5f
                            setTextColor(Color.parseColor("#666258"))
                        })
                    }
                    prodRow.addView(infoCol)

                    prodRow.addView(TextView(context).apply {
                        text = "Qty: ${prod.quantity}"
                        textSize = 11f
                        setTypeface(typeface, Typeface.BOLD)
                        setTextColor(Color.WHITE)
                        setBackgroundColor(Color.BLACK)
                        setPadding(16, 8, 16, 8)
                    })

                    card.addView(prodRow)
                }
            }

            if (visit.normalizedMeasurements.isNotEmpty()) {
                card.addView(TextView(context).apply {
                    text = "ROOM MEASUREMENTS (${visit.normalizedMeasurements.size})"
                    textSize = 10.5f
                    setTypeface(typeface, Typeface.BOLD)
                    setTextColor(Color.parseColor("#8B8778"))
                    setPadding(0, 6, 0, 4)
                })
                for (m in visit.normalizedMeasurements) {
                    card.addView(TextView(context).apply {
                        text = "• ${m.areaName}: ${m.dimensionsLabel ?: "–"}${if (m.quantity > 1) " (Qty ${m.quantity})" else ""}"
                        textSize = 11.5f
                        setTextColor(Color.parseColor("#333333"))
                    })
                }
            }

            if (!visit.visitNotes.isNullOrBlank()) {
                card.addView(TextView(context).apply {
                    text = visit.visitNotes
                    textSize = 11.5f
                    setTextColor(Color.parseColor("#333333"))
                    setBackgroundColor(Color.WHITE)
                    setPadding(14, 10, 14, 10)
                })
            }

            if (visit.photos.isNotEmpty()) {
                val photoStrip = LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                    setPadding(0, 10, 0, 0)
                }
                for (photo in visit.photos.take(6)) {
                    val img = ImageView(context).apply {
                        layoutParams = LinearLayout.LayoutParams(120, 120).apply { marginEnd = 10 }
                        scaleType = ImageView.ScaleType.CENTER_CROP
                        setBackgroundColor(Color.parseColor("#E5DFD3"))
                        setOnClickListener {
                            try {
                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(photo.url)))
                            } catch (_: Exception) {}
                        }
                    }
                    ProductImageLoader.loadThumb(img, photo.url, 8f)
                    photoStrip.addView(img)
                }
                card.addView(photoStrip)
            }

            binding.llSiteVisitsContainer.addView(card)
        }
    }

    private fun renderAuditLog(binding: DialogLeadDetailBinding, entries: List<LeadAuditEntry>) {
        binding.llAuditNotesContainer.removeAllViews()
        val hasAdminAccess = isAdmin || LeadRules.isManagerOrAdminRole(userRole)
        val filteredEntries = LeadRules.filterVisibleAuditEntries(entries, hasAdminAccess)

        if (filteredEntries.isEmpty()) {
            binding.llAuditNotesContainer.addView(binding.tvNoAuditNotesNotice.apply {
                text = if (hasAdminAccess) "No notes or activity logged yet." else "No lead analyst notes yet."
                visibility = View.VISIBLE
            })
            return
        }

        for (entry in filteredEntries.take(15)) {
            val row = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(18, 12, 18, 12)
                setBackgroundColor(Color.parseColor("#FAF8F5"))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = 8 }
            }
            row.addView(TextView(context).apply {
                val friendlyAction = when (entry.action.uppercase()) {
                    "OUTREACH_SENT" -> "Text / WhatsApp Sent"
                    "CALL_DISPOSITION" -> "Call Outcome"
                    "CALL_LOG" -> "Call Logged"
                    "SITE_VISIT_COMPLETED" -> "Site Visit Completed"
                    "MANUAL_LEAD_CREATED" -> "Lead Added"
                    "MANUAL_NOTE", "NOTE", "CALLER_NOTE" -> "Note Added"
                    "ANALYST_NOTE" -> "Lead Analyst Note"
                    else -> entry.action.replace("_", " ")
                }
                val byTag = entry.changedBy?.let { " · $it" } ?: ""
                val ts = if (entry.timestamp.isNotBlank()) TimeFormatHelper.formatDateTimeIst(entry.timestamp) else ""
                text = "$friendlyAction$byTag${if (ts.isNotBlank()) " · $ts" else ""}"
                textSize = 10.5f
                setTypeface(typeface, Typeface.BOLD)
                setTextColor(Color.BLACK)
            })
            if (!entry.note.isNullOrBlank()) {
                row.addView(TextView(context).apply {
                    text = entry.note
                    textSize = 12f
                    setTextColor(Color.parseColor("#333333"))
                    setPadding(0, 4, 0, 0)
                })
            }
            binding.llAuditNotesContainer.addView(row)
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

            val outcomeText = LeadRules.formatCallOutcomeLabel(call.outcome)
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
            try {
                if (it.isPlaying) it.stop()
            } catch (_: Exception) {}
            try {
                it.release()
            } catch (_: Exception) {}
        }
        mediaPlayer = null
    }

    private fun formatTimestamp(isoString: String): String {
        return TimeFormatHelper.formatDateTimeIst(isoString)
    }
}
