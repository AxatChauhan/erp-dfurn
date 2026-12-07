package com.dfurn.telephony

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import android.text.Editable
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.ArrayAdapter
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.work.WorkManager
import kotlin.system.exitProcess
import com.dfurn.telephony.databinding.ActivityMainBinding
import com.dfurn.telephony.databinding.DialogAddManagerBinding
import com.dfurn.telephony.databinding.DialogNewLeadBinding
import com.dfurn.telephony.databinding.DialogPermissionsSheetBinding
import com.dfurn.telephony.databinding.ItemActivityEventRowBinding
import com.dfurn.telephony.databinding.ItemManagerRowBinding
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var leadAdapter: LeadAdapter
    private var activeSession: LoggedInUserSession? = null

    private var currentFilter: String = "ALL"
    private var searchJob: Job? = null
    private var activeSheetDialog: BottomSheetDialog? = null
    private var activeManualPromptDialog: AlertDialog? = null

    private var cachedManagers: List<LeadManagerSummary> = emptyList()
    private var cachedBatches: List<LeadBatchSummary> = emptyList()
    private var selectedManagerActivityFilter: String? = null
    private var lastPermissionRefreshAtMs: Long = 0L
    private var isRefreshingPermissions: Boolean = false

    // Photo capture & audio picker support
    private var photoCaptureCallback: ((File) -> Unit)? = null
    private var currentPhotoFile: File? = null
    private var audioPickCallback: ((File) -> Unit)? = null

    private val takePictureLauncher = registerForActivityResult(
        ActivityResultContracts.TakePicture()
    ) { success ->
        if (success && currentPhotoFile != null) {
            photoCaptureCallback?.invoke(currentPhotoFile!!)
        }
    }

    private val pickAudioLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            try {
                val destFile = File(cacheDir, "picked_rec_${System.currentTimeMillis()}.m4a")
                contentResolver.openInputStream(uri)?.use { input ->
                    destFile.outputStream().use { output -> input.copyTo(output) }
                }
                if (destFile.exists() && destFile.length() > 512L) {
                    audioPickCallback?.invoke(destFile)
                } else {
                    Toast.makeText(this, "Selected audio file is empty", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this, "Could not read audio file: ${e.message}", Toast.LENGTH_LONG).show()
            }
        }
    }

    private val requiredPermissions: Array<String>
        get() {
            val list = mutableListOf(
                Manifest.permission.CALL_PHONE,
                Manifest.permission.READ_PHONE_STATE,
                Manifest.permission.READ_CALL_LOG,
                Manifest.permission.SEND_SMS,
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.CAMERA,
                Manifest.permission.RECORD_AUDIO
            )
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                list.add(Manifest.permission.POST_NOTIFICATIONS)
                list.add(Manifest.permission.READ_MEDIA_AUDIO)
            } else {
                list.add(Manifest.permission.READ_EXTERNAL_STORAGE)
            }
            return list.toTypedArray()
        }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val allGranted = results.values.all { it }
        if (allGranted) {
            autoStartFieldMonitorIfReady()
        } else {
            Toast.makeText(this, "Some permissions were denied. Calls, GPS, or Audio may be limited.", Toast.LENGTH_SHORT).show()
        }
        updatePermissionsUiInSheet()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO)
        super.onCreate(savedInstanceState)

        val session = AuthSessionManager.getSession(this)
        if (session == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }
        activeSession = session
        ApiClient.init(applicationContext)

        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        applyRoleAndUserUi(session)
        updateDailyHudMetrics()
        updateServiceStatusUi()

        autoStartFieldMonitorIfReady()
        if (!hasRequiredPermissions()) {
            requestPermissions()
        }

        binding.btnMenu.setOnClickListener { showPermissionsBottomSheet() }
        binding.btnLogoutQuick.setOnClickListener { performLogout() }
        binding.switchAutoSms.isChecked = getSharedPreferences("dfurn_telephony_prefs", Context.MODE_PRIVATE)
            .getBoolean("auto_sms_enabled", true)
        binding.switchAutoSms.setOnCheckedChangeListener { _, isChecked ->
            getSharedPreferences("dfurn_telephony_prefs", Context.MODE_PRIVATE)
                .edit().putBoolean("auto_sms_enabled", isChecked).apply()
        }

        setupLeadsQueue()

        // 0ms Offline Cache Pre-Render (filtered by role if non-admin)
        val cachedLeads = LocalLeadStore.getCachedLeads(this).let { all ->
            if (session.canViewTelemetryAndRecordings) all else all.filter { lead ->
                (session.employeeId != null && lead.assignedToId == session.employeeId) ||
                    session.assignedCategories.contains(lead.category)
            }
        }
        if (cachedLeads.isNotEmpty()) {
            leadAdapter.setLeads(cachedLeads)
            updateKpiStrip(cachedLeads)
            binding.tvTabLeadsLabel.text = "Leads (${cachedLeads.size})"
            binding.llEmptyLeads.visibility = View.GONE
            binding.rvLeads.visibility = View.VISIBLE
        }

        setupTabNavigation()
        loadLeads()
        refreshPermissionsFromCloud(force = true)

        binding.btnRefreshAdminTeam.setOnClickListener {
            if (activeSession?.canViewTelemetryAndRecordings == true) {
                selectedManagerActivityFilter = null
                loadAdminMonitorData()
            }
        }
        binding.btnAddLeadManager.setOnClickListener {
            if (activeSession?.isAdmin == true) {
                showAddManagerDialog()
            }
        }
        binding.btnAdminForceStopApp.setOnClickListener {
            if (activeSession?.isAdmin == true) {
                confirmAndForceStopApp()
            }
        }

        if (session.canViewTelemetryAndRecordings) {
            loadAdminMonitorData()
        }

        TelephonyService.onLogEvent = { _ ->
            runOnUiThread {
                updateDailyHudMetrics()
                updateServiceStatusUi()
            }
        }

        TelephonyService.onPendingRecordingNeeded = { req ->
            runOnUiThread {
                maybePromptForPendingRecording(req)
            }
        }

        handleIncomingIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        updateDailyHudMetrics()
        updateServiceStatusUi()
        updatePermissionsUiInSheet()
        refreshPermissionsFromCloud(force = false)
        PendingRecordingStore.peekLatest(this)?.let { maybePromptForPendingRecording(it) }
    }

    private fun refreshPermissionsFromCloud(force: Boolean = false) {
        val current = activeSession ?: return
        val now = System.currentTimeMillis()
        if (isRefreshingPermissions || (!force && now - lastPermissionRefreshAtMs < 5_000L)) return
        isRefreshingPermissions = true
        lastPermissionRefreshAtMs = now
        lifecycleScope.launch {
            try {
                val res = ApiClient.refreshUserSessionPermissions(current)
                res.onSuccess { updated ->
                    val previous = activeSession
                    if (updated != previous) {
                        activeSession = updated
                        AuthSessionManager.saveSession(this@MainActivity, updated)
                        applyRoleAndUserUi(updated)
                        if (previous?.canViewTelemetryAndRecordings != updated.canViewTelemetryAndRecordings ||
                            previous.assignedCategories != updated.assignedCategories ||
                            previous.employeeId != updated.employeeId
                        ) {
                            loadLeads()
                            if (updated.canViewTelemetryAndRecordings) {
                                loadAdminMonitorData()
                            }
                        }
                    }
                }
            } finally {
                isRefreshingPermissions = false
            }
        }
    }

    private fun applyRoleAndUserUi(session: LoggedInUserSession) {
        binding.tvActiveUserRoleBadge.text = when {
            session.isAdmin -> "MANAGER (${session.role})"
            session.isAnalyst -> "ANALYST (${session.role})"
            else -> "SALES REP (${session.role})"
        }
        binding.tvActiveUserBanner.text = "${session.name} (@${session.username})"

        binding.btnAddNewLead.visibility = if (session.canAddManualLead) View.VISIBLE else View.GONE

        if (session.canViewTelemetryAndRecordings) {
            binding.btnAddLeadManager.visibility = if (session.isAdmin) View.VISIBLE else View.GONE
            binding.btnAdminForceStopApp.visibility = if (session.isAdmin) View.VISIBLE else View.GONE
            binding.pillFilterUnassigned.visibility = View.VISIBLE
            binding.llAdminMonitorSection.visibility = View.VISIBLE
            binding.llRepTodaySection.visibility = View.GONE
            binding.tvActivityCardTitle.text = "Team Calling Metrics"
            binding.tvStatConnectedLabel.text = "Connected"
            binding.tvStatTalkLabel.text = "Talk Time"
            binding.tvStatSyncedLabel.text = "Transcripts"
            binding.llStatSyncedCol.visibility = View.VISIBLE
            binding.tvTabActivityLabel.text = if (session.isAdmin) "Team & Monitor" else "Team Telemetry"
            binding.tvAssignedCategoriesLabel.text = if (session.isAdmin) {
                "Full Manager Access & Team Telemetry"
            } else {
                "Team Calling Telemetry & Recordings"
            }
        } else {
            binding.pillFilterUnassigned.visibility = View.GONE
            binding.llAdminMonitorSection.visibility = View.GONE
            binding.llRepTodaySection.visibility = View.VISIBLE
            binding.tvActivityCardTitle.text = "My Today's Activity"
            binding.tvStatConnectedLabel.text = "Texts Sent"
            binding.tvStatTalkLabel.text = "Site Visits"
            binding.tvStatSyncedLabel.text = "Due Today"
            binding.llStatSyncedCol.visibility = View.VISIBLE
            binding.tvTabActivityLabel.text = "Today's Activity"
            val catsText = if (session.assignedCategories.isNotEmpty()) {
                "Categories: ${session.assignedCategories.joinToString(", ")}"
            } else {
                "Showing leads assigned directly to you"
            }
            binding.tvAssignedCategoriesLabel.text = catsText
            loadTodayActivityTab()
        }
    }

    private fun performLogout() {
        val session = activeSession
        if (session != null) {
            ActivityLogger.logEvent(
                context = this,
                eventType = "LOGOUT",
                description = "${session.name} signed out of Mobile CRM"
            )
        }
        stopService(Intent(this, TelephonyService::class.java))
        AuthSessionManager.clearSession(this)
        startActivity(Intent(this, LoginActivity::class.java))
        finish()
    }

    // ==========================================
    // SHARED AUDIO & NOTIFICATIONS INTENT HANDLER
    // ==========================================

    private fun handleIncomingIntent(intent: Intent?) {
        if (intent == null) return

        val promptPhone = intent.getStringExtra("promptAttachPhone")
        if (!promptPhone.isNullOrBlank()) {
            PendingRecordingStore.peekLatest(this)?.let { maybePromptForPendingRecording(it) }
            return
        }

        if (intent.action == Intent.ACTION_SEND && intent.type?.startsWith("audio/") == true) {
            val audioUri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(Intent.EXTRA_STREAM)
            }
            if (audioUri != null) {
                processSharedAudioUri(audioUri)
            }
        }
    }

    private fun maybePromptForPendingRecording(req: PendingRecordingRequest) {
        if (isFinishing || isDestroyed) return
        if (activeManualPromptDialog?.isShowing == true) return

        val targetLabel = req.companyName?.takeIf { it.isNotBlank() } ?: req.phoneNumber
        val dialog = AlertDialog.Builder(this)
            .setTitle("Attach Call Recording")
            .setMessage(
                "The call recording for $targetLabel (${req.durationSeconds}s) was not detected automatically.\n\n" +
                    "Select the recording file manually, or use Share -> D'furn Field CRM from your Phone app."
            )
            .setPositiveButton("Select Recording") { _, _ ->
                audioPickCallback = { file ->
                    attachAndProcessSilently(file, req)
                }
                pickAudioLauncher.launch(arrayOf("audio/*"))
            }
            .setNegativeButton("Skip") { _, _ ->
                PendingRecordingStore.remove(this, req.phoneNumber, req.callEndTime)
            }
            .setOnDismissListener {
                activeManualPromptDialog = null
            }
            .create()

        activeManualPromptDialog = dialog
        dialog.show()
    }

    private fun attachAndProcessSilently(audioFile: File, req: PendingRecordingRequest) {
        PendingRecordingStore.remove(this, req.phoneNumber, req.callEndTime)
        Toast.makeText(this, "Recording attached.", Toast.LENGTH_SHORT).show()

        val repName = activeSession?.name ?: "Field Sales Rep"
        RecordingUploadWorker.enqueue(
            context = applicationContext,
            sourceFile = audioFile,
            phoneNumber = req.phoneNumber,
            durationSeconds = req.durationSeconds,
            repName = repName,
            callStartTime = req.callStartTime,
            callEndTime = req.callEndTime,
            leadId = req.leadId,
            companyName = req.companyName ?: req.phoneNumber
        )
    }

    private fun processSharedAudioUri(uri: Uri) {
        Toast.makeText(this, "Recording attached.", Toast.LENGTH_SHORT).show()

        lifecycleScope.launch(kotlinx.coroutines.Dispatchers.IO) {
            val destFile = File(cacheDir, "shared_call_${System.currentTimeMillis()}.m4a")
            try {
                contentResolver.openInputStream(uri)?.use { input ->
                    destFile.outputStream().use { output -> input.copyTo(output) }
                }
            } catch (_: Exception) {
                return@launch
            }

            if (!destFile.exists() || destFile.length() < 512L) {
                return@launch
            }

            val pending = PendingRecordingStore.peekLatest(this@MainActivity)
            var matchedPhone = pending?.phoneNumber ?: ""
            var matchedDuration = pending?.durationSeconds ?: 0
            val matchedLeadId = pending?.leadId
            val matchedCompany = pending?.companyName

            if (matchedPhone.isBlank() &&
                ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.READ_CALL_LOG) == PackageManager.PERMISSION_GRANTED
            ) {
                try {
                    contentResolver.query(
                        android.provider.CallLog.Calls.CONTENT_URI,
                        arrayOf(android.provider.CallLog.Calls.NUMBER, android.provider.CallLog.Calls.DURATION),
                        null,
                        null,
                        "${android.provider.CallLog.Calls.DATE} DESC"
                    )?.use { c ->
                        if (c.moveToFirst()) {
                            matchedPhone = c.getString(0) ?: ""
                            matchedDuration = c.getInt(1)
                        }
                    }
                } catch (_: Exception) {}
            }

            if (pending != null) {
                PendingRecordingStore.remove(this@MainActivity, pending.phoneNumber, pending.callEndTime)
            }

            val repName = activeSession?.name ?: "Field Sales Rep"
            RecordingUploadWorker.enqueue(
                context = applicationContext,
                sourceFile = destFile,
                phoneNumber = matchedPhone.ifBlank { "SHARED_RECORDING" },
                durationSeconds = matchedDuration,
                repName = repName,
                callStartTime = pending?.callStartTime ?: 0L,
                callEndTime = pending?.callEndTime ?: System.currentTimeMillis(),
                leadId = matchedLeadId,
                companyName = matchedCompany ?: matchedPhone.ifBlank { "Commercial Prospect" }
            )
        }
    }

    // ==========================================
    // ADMIN TEAM MONITOR & BATCH ASSIGNMENT
    // ==========================================

    private fun loadAdminMonitorData() {
        lifecycleScope.launch {
            val mgrRes = SupabaseCloudClient.fetchLeadManagers()
            val batchRes = SupabaseCloudClient.fetchLeadBatches()
            val actRes = SupabaseCloudClient.fetchAgentActivities(selectedManagerActivityFilter)

            mgrRes.onSuccess { managers ->
                cachedManagers = managers
                renderManagersList(managers)
            }
            batchRes.onSuccess { batches ->
                cachedBatches = batches
            }
            actRes.onSuccess { events ->
                renderActivityFeed(events)
            }
        }
    }

    private fun renderManagersList(managers: List<LeadManagerSummary>) {
        binding.llManagersContainer.removeAllViews()
        for (mgr in managers) {
            val row = ItemManagerRowBinding.inflate(layoutInflater, binding.llManagersContainer, false)
            row.tvManagerName.text = "${mgr.name} (${mgr.employeeCode})"

            val hasCoords = mgr.lastKnownLat != null && mgr.lastKnownLng != null
            if (!mgr.lastActiveAt.isNullOrBlank()) {
                row.tvManagerStatus.text = "● Seen ${formatTimeShort(mgr.lastActiveAt)}"
                row.tvManagerStatus.setTextColor(ContextCompat.getColor(this, R.color.dfurn_green))
            } else {
                row.tvManagerStatus.text = "Offline"
                row.tvManagerStatus.setTextColor(ContextCompat.getColor(this, R.color.dfurn_text_secondary))
            }

            val catLabel = if (mgr.assignedCategories.isNotEmpty()) {
                mgr.assignedCategories.joinToString(", ")
            } else "No categories"
            row.tvManagerMeta.text = "${mgr.designation} · Categories: $catLabel"

            row.btnManagerAssign.visibility = if (activeSession?.isAdmin == true) View.VISIBLE else View.GONE
            row.btnManagerAssign.setOnClickListener {
                AssignManagerBottomSheet(
                    context = this,
                    scope = lifecycleScope,
                    manager = mgr,
                    batches = cachedBatches,
                    onSaved = {
                        loadAdminMonitorData()
                        loadLeads()
                    }
                ).show()
            }

            row.btnManagerGps.isEnabled = hasCoords
            row.btnManagerGps.setOnClickListener {
                if (hasCoords) {
                    MapsHelper.openCoordinatesInGoogleMaps(this, mgr.lastKnownLat!!, mgr.lastKnownLng!!, mgr.name)
                } else {
                    Toast.makeText(this, "No GPS coordinates logged yet for ${mgr.name}", Toast.LENGTH_SHORT).show()
                }
            }

            row.btnManagerLogs.setOnClickListener {
                selectedManagerActivityFilter = if (selectedManagerActivityFilter == mgr.employeeId) null else mgr.employeeId
                loadAdminMonitorData()
                Toast.makeText(
                    this,
                    if (selectedManagerActivityFilter != null) "Filtered timeline: ${mgr.name}" else "Showing all agents",
                    Toast.LENGTH_SHORT
                ).show()
            }

            binding.llManagersContainer.addView(row.root)
        }
    }

    private fun renderActivityFeed(events: List<AgentActivityItem>) {
        binding.llActivityFeedContainer.removeAllViews()
        if (events.isEmpty()) return

        for (ev in events.take(25)) {
            val row = ItemActivityEventRowBinding.inflate(layoutInflater, binding.llActivityFeedContainer, false)
            row.tvEventTypeBadge.text = ev.eventType
            row.tvEventAgent.text = ev.employeeName
            row.tvEventTime.text = formatTimeShort(ev.createdAt)
            row.tvEventDescription.text = ev.description

            if (ev.lat != null && ev.lng != null) {
                row.tvEventMapPin.visibility = View.VISIBLE
                row.tvEventMapPin.setOnClickListener {
                    MapsHelper.openCoordinatesInGoogleMaps(this, ev.lat, ev.lng, "${ev.employeeName} (${ev.eventType})")
                }
            } else {
                row.tvEventMapPin.visibility = View.GONE
            }
            binding.llActivityFeedContainer.addView(row.root)
        }
    }

    private fun showAddManagerDialog() {
        val dialog = BottomSheetDialog(this)
        val sheet = DialogAddManagerBinding.inflate(layoutInflater)
        dialog.setContentView(sheet.root)
        dialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
        dialog.behavior.skipCollapsed = true

        val roles = listOf("SALES" to "Lead Manager (SALES)", "MANAGER" to "Manager (MANAGER)")
        sheet.spinnerNewMgrRole.adapter = ArrayAdapter(
            this,
            android.R.layout.simple_spinner_dropdown_item,
            roles.map { it.second }
        )

        val categoryBoxes = mutableListOf<Pair<String, android.widget.CheckBox>>()
        for ((key, label) in AssignManagerBottomSheet.ALL_LEAD_CATEGORIES) {
            val cb = android.widget.CheckBox(this).apply {
                text = "$label ($key)"
                textSize = 12.5f
            }
            categoryBoxes.add(key to cb)
            sheet.llNewMgrCategories.addView(cb)
        }

        sheet.btnAddMgrClose.setOnClickListener { dialog.dismiss() }
        sheet.btnCreateManagerAccount.setOnClickListener {
            val fullName = sheet.etNewMgrName.text.toString().trim()
            val phone = sheet.etNewMgrPhone.text.toString().trim().takeIf { it.isNotBlank() }
            val designation = sheet.etNewMgrDesignation.text.toString().trim().ifBlank { "Commercial Sales Executive" }
            val username = sheet.etNewMgrUsername.text.toString().trim()
            val password = sheet.etNewMgrPassword.text.toString()
            val selectedRole = roles[sheet.spinnerNewMgrRole.selectedItemPosition].first
            val selectedCats = categoryBoxes.filter { it.second.isChecked }.map { it.first }

            if (fullName.isBlank() || username.isBlank() || username.contains(" ") || password.length < 4) {
                Toast.makeText(
                    this,
                    "Full Name, Username (no spaces), and Password (min 4 chars) are required.",
                    Toast.LENGTH_LONG
                ).show()
                return@setOnClickListener
            }

            sheet.btnCreateManagerAccount.isEnabled = false
            sheet.btnCreateManagerAccount.text = "Creating Account..."

            lifecycleScope.launch {
                val res = SupabaseCloudClient.createSalesManagerAccount(
                    fullName = fullName,
                    phone = phone,
                    designation = designation,
                    username = username,
                    password = password,
                    role = selectedRole,
                    categories = selectedCats
                )
                sheet.btnCreateManagerAccount.isEnabled = true
                res.onSuccess { created ->
                    ActivityLogger.logEvent(
                        context = this@MainActivity,
                        eventType = "MANAGER_CREATED",
                        description = "Admin created $selectedRole account '@$username' for ${created.name} (${created.employeeCode})"
                    )
                    Toast.makeText(this@MainActivity, "✓ Account @$username created for ${created.name}!", Toast.LENGTH_LONG).show()
                    dialog.dismiss()
                    loadAdminMonitorData()
                }.onFailure { err ->
                    sheet.btnCreateManagerAccount.text = "CREATE ACCOUNT & MANAGER"
                    Toast.makeText(this@MainActivity, "Create error: ${err.message}", Toast.LENGTH_LONG).show()
                }
            }
        }

        dialog.show()
    }

    // ==========================================
    // ADMIN-ONLY COMPLETE MANUAL LEAD ENTRY
    // ==========================================

    private fun showNewLeadDialog() {
        if (activeSession?.canAddManualLead != true) {
            Toast.makeText(this, "You do not have permission to add leads.", Toast.LENGTH_SHORT).show()
            return
        }

        val sheetBinding = DialogNewLeadBinding.inflate(layoutInflater)
        val dialog = BottomSheetDialog(this)
        dialog.setContentView(sheetBinding.root)

        val bottomSheet = dialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)
        if (bottomSheet != null) {
            val behavior = BottomSheetBehavior.from(bottomSheet)
            behavior.state = BottomSheetBehavior.STATE_EXPANDED
            behavior.skipCollapsed = true
            behavior.isHideable = true
            behavior.isDraggable = true
            sheetBinding.nsvSheetScroll.setOnScrollChangeListener(
                androidx.core.widget.NestedScrollView.OnScrollChangeListener { v, _, scrollY, _, _ ->
                    behavior.isDraggable = (scrollY <= 0 && !v.canScrollVertically(-1))
                }
            )
            sheetBinding.nsvSheetScroll.setOnTouchListener { v, event ->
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

        // Category Dropdown
        val catKeys = AssignManagerBottomSheet.ALL_LEAD_CATEGORIES.map { it.first }
        val catLabels = AssignManagerBottomSheet.ALL_LEAD_CATEGORIES.map { "${it.second} (${it.first})" }
        sheetBinding.spinnerNewLeadCategory.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, catLabels)

        // Segment Dropdown
        val segments = listOf("COMM-WKSP", "COMM-EDUC", "COMM-HOSP", "COMM-IND", "COMM-HOST", "HOSP-FURN")
        sheetBinding.spinnerNewLeadSegment.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, segments)

        // Tier Dropdown
        val tiers = listOf("A+", "A", "B", "C")
        sheetBinding.spinnerNewLeadTier.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, tiers)

        // Assignee Dropdown
        val assigneeIds = mutableListOf<String?>(null)
        val assigneeNames = mutableListOf("Unassigned (General Queue)")
        cachedManagers.forEach { m ->
            assigneeIds.add(m.employeeId)
            assigneeNames.add("${m.name} (${m.employeeCode})")
        }
        sheetBinding.spinnerNewLeadAssignee.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, assigneeNames)

        // Stamp Current GPS button
        sheetBinding.btnStampCurrentGps.setOnClickListener {
            val coords = LocationTracker.lastCoordinates ?: acquireLastKnownCoords()
            if (coords != null) {
                sheetBinding.etNewLeadMapsUrl.setText("https://maps.google.com/?q=${coords.first},${coords.second}")
                Toast.makeText(this, "✓ GPS coordinates stamped!", Toast.LENGTH_SHORT).show()
            } else {
                Toast.makeText(this, "GPS signal unavailable right now", Toast.LENGTH_SHORT).show()
            }
        }

        sheetBinding.btnNewLeadClose.setOnClickListener { dialog.dismiss() }
        sheetBinding.btnSaveNewLead.setOnClickListener {
            val company = sheetBinding.etNewLeadCompany.text.toString().trim()
            val phone = sheetBinding.etNewLeadPhone.text.toString().trim()
            val address = sheetBinding.etNewLeadAddress.text.toString().trim()
            val city = sheetBinding.etNewLeadCity.text.toString().trim().ifBlank { "Ahmedabad" }

            if (company.isBlank() || phone.replace("[^0-9]".toRegex(), "").length < 10 || address.isBlank()) {
                Toast.makeText(this, "Company Name, 10-digit Phone, and Street Address are required.", Toast.LENGTH_LONG).show()
                return@setOnClickListener
            }

            val selectedCategory = catKeys[sheetBinding.spinnerNewLeadCategory.selectedItemPosition]
            val selectedSegment = segments[sheetBinding.spinnerNewLeadSegment.selectedItemPosition]
            val selectedTier = tiers[sheetBinding.spinnerNewLeadTier.selectedItemPosition]
            val selectedAssigneeId = assigneeIds[sheetBinding.spinnerNewLeadAssignee.selectedItemPosition]

            val contact = sheetBinding.etNewLeadContact.text.toString().trim()
            val contactTitle = sheetBinding.etNewLeadContactTitle.text.toString().trim().takeIf { it.isNotBlank() }
            val whatsapp = sheetBinding.etNewLeadWhatsapp.text.toString().trim().takeIf { it.isNotBlank() }
            val email = sheetBinding.etNewLeadEmail.text.toString().trim().takeIf { it.isNotBlank() }
            val website = sheetBinding.etNewLeadWebsite.text.toString().trim().takeIf { it.isNotBlank() }
            val mapsUrl = sheetBinding.etNewLeadMapsUrl.text.toString().trim().takeIf { it.isNotBlank() }
            val scale = sheetBinding.etNewLeadScale.text.toString().trim().takeIf { it.isNotBlank() }
            val empCount = sheetBinding.etNewLeadEmployeeCount.text.toString().trim().takeIf { it.isNotBlank() }
            val bossNotes = sheetBinding.etNewLeadBossNotes.text.toString().trim().takeIf { it.isNotBlank() }
            val priority = if (sheetBinding.cbNewLeadPriorityHigh.isChecked) "HIGH" else "NORMAL"
            val starred = sheetBinding.cbNewLeadStarred.isChecked

            sheetBinding.btnSaveNewLead.isEnabled = false
            sheetBinding.btnSaveNewLead.text = "Saving Lead..."

            lifecycleScope.launch {
                val res = ApiClient.createFullLead(
                    companyName = company,
                    category = selectedCategory,
                    segment = selectedSegment,
                    leadTier = selectedTier,
                    qualityScore = if (selectedTier == "A+") 95 else if (selectedTier == "A") 85 else 75,
                    contactPerson = contact,
                    contactTitle = contactTitle,
                    phone = phone,
                    whatsappPhone = whatsapp,
                    email = email,
                    website = website,
                    address = address,
                    city = city,
                    mapsUrl = mapsUrl,
                    scaleSummary = scale,
                    employeeCount = empCount,
                    bossPriority = priority,
                    isStarredByBoss = starred,
                    bossNotes = bossNotes,
                    assignedToId = selectedAssigneeId
                )

                sheetBinding.btnSaveNewLead.isEnabled = true
                res.onSuccess { created ->
                    ActivityLogger.logEvent(
                        context = this@MainActivity,
                        eventType = "LEAD_CREATED",
                        description = "Admin manually created lead ${created.companyName} ($selectedCategory)",
                        leadId = created.id,
                        leadName = created.companyName
                    )
                    Toast.makeText(this@MainActivity, "✓ Lead Created: ${created.companyName}", Toast.LENGTH_SHORT).show()
                    dialog.dismiss()
                    loadLeads()
                }.onFailure { err ->
                    sheetBinding.btnSaveNewLead.text = "SAVE LEAD TO CLOUD DB"
                    Toast.makeText(this@MainActivity, "Create error: ${err.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
        dialog.show()
    }

    private fun acquireLastKnownCoords(): Pair<Double, Double>? {
        val hasFine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (!hasFine && !hasCoarse) return null
        return try {
            val lm = getSystemService(Context.LOCATION_SERVICE) as LocationManager
            val loc = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER)
                ?: lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
            loc?.let { it.latitude to it.longitude }
        } catch (_: Exception) {
            null
        }
    }

    // ==========================================
    // LEAD QUEUE & ACTIONS
    // ==========================================

    private fun setupLeadsQueue() {
        leadAdapter = LeadAdapter(
            context = this,
            onItemClicked = { lead -> openLeadDetail(lead) },
            onMapClicked = { lead -> MapsHelper.openLeadInGoogleMaps(this, lead) },
            onCallClicked = { lead -> dialLead(lead) },
            onWhatsAppClicked = { lead -> openWhatsAppLead(lead) },
            onVisitClicked = { lead -> openSiteVisit(lead) }
        )

        binding.rvLeads.layoutManager = LinearLayoutManager(this)
        binding.rvLeads.adapter = leadAdapter

        binding.swipeRefreshLeads.setOnRefreshListener { loadLeads() }
        binding.btnAddNewLead.setOnClickListener { showNewLeadDialog() }
        binding.btnRefreshTodayActivity.setOnClickListener {
            if (activeSession?.canViewTelemetryAndRecordings == true) loadAdminMonitorData()
            else loadTodayActivityTab()
        }

        // KPI insight card quick filters matching website le-insights-grid
        binding.kpiTotalCard.setOnClickListener {
            currentFilter = "ALL"
            syncFilterPillsAndKpiStyles()
            loadLeads()
        }
        binding.kpiTierCard.setOnClickListener {
            currentFilter = if (currentFilter == "TIER_HIGH") "ALL" else "TIER_HIGH"
            syncFilterPillsAndKpiStyles()
            loadLeads()
        }
        binding.kpiTodayCard.setOnClickListener {
            currentFilter = if (currentFilter == "TODAY") "ALL" else "TODAY"
            syncFilterPillsAndKpiStyles()
            loadLeads()
        }
        binding.kpiPriorityCard.setOnClickListener {
            currentFilter = if (currentFilter == "PRIORITY") "ALL" else "PRIORITY"
            syncFilterPillsAndKpiStyles()
            loadLeads()
        }

        val pillPairs = listOf(
            "ALL" to binding.pillFilterAll,
            "TODAY" to binding.pillFilterToday,
            "PRIORITY" to binding.pillFilterPriority,
            "UNCALLED" to binding.pillFilterUncalled,
            "FOLLOW_UP" to binding.pillFilterFollowUp,
            "INTERESTED" to binding.pillFilterInterested,
            "QUALIFIED" to binding.pillFilterQualified,
            "CONVERTED" to binding.pillFilterConverted,
            "UNASSIGNED" to binding.pillFilterUnassigned
        )
        pillPairs.forEach { (key, tv) ->
            tv.setOnClickListener {
                currentFilter = key
                syncFilterPillsAndKpiStyles()
                loadLeads()
            }
        }
        syncFilterPillsAndKpiStyles()

        binding.btnClearSearch.setOnClickListener {
            binding.etLeadSearch.setText("")
            loadLeads()
        }

        binding.etLeadSearch.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEARCH) {
                loadLeads()
                true
            } else false
        }

        binding.etLeadSearch.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                binding.btnClearSearch.visibility = if (s.isNullOrEmpty()) View.GONE else View.VISIBLE
            }
            override fun afterTextChanged(s: Editable?) {
                searchJob?.cancel()
                searchJob = lifecycleScope.launch {
                    delay(350)
                    loadLeads()
                }
            }
        })
    }

    private fun syncFilterPillsAndKpiStyles() {
        val pillMap = listOf(
            "ALL" to binding.pillFilterAll,
            "TODAY" to binding.pillFilterToday,
            "PRIORITY" to binding.pillFilterPriority,
            "UNCALLED" to binding.pillFilterUncalled,
            "FOLLOW_UP" to binding.pillFilterFollowUp,
            "INTERESTED" to binding.pillFilterInterested,
            "QUALIFIED" to binding.pillFilterQualified,
            "CONVERTED" to binding.pillFilterConverted,
            "UNASSIGNED" to binding.pillFilterUnassigned
        )
        pillMap.forEach { (key, tv) ->
            val selected = currentFilter == key
            tv.setBackgroundResource(if (selected) R.drawable.bg_chip_selected else R.drawable.bg_chip_unselected)
            tv.setTextColor(
                ContextCompat.getColor(
                    this,
                    if (selected) R.color.dfurn_card else R.color.dfurn_text_secondary
                )
            )
        }
        binding.kpiTotalCard.setBackgroundResource(if (currentFilter == "ALL") R.drawable.bg_kpi_active else R.drawable.bg_kpi_normal)
        binding.kpiTierCard.setBackgroundResource(if (currentFilter == "TIER_HIGH") R.drawable.bg_kpi_active else R.drawable.bg_kpi_normal)
        binding.kpiTodayCard.setBackgroundResource(if (currentFilter == "TODAY") R.drawable.bg_kpi_active else R.drawable.bg_kpi_normal)
        binding.kpiPriorityCard.setBackgroundResource(if (currentFilter == "PRIORITY") R.drawable.bg_kpi_active else R.drawable.bg_kpi_normal)
    }

    private fun updateKpiStrip(leads: List<LeadItem>) {
        binding.tvKpiTotalVal.text = leads.size.toString()
        val tierHighCount = leads.count {
            val t = it.leadTier.uppercase()
            t.contains("A+") || t == "A" || t.contains("1")
        }
        binding.tvKpiTierVal.text = tierHighCount.toString()
        val dueTodayCount = leads.count {
            !it.nextFollowUpAt.isNullOrBlank() && it.status != "CONVERTED" && it.status != "DISQUALIFIED"
        }
        binding.tvKpiTodayVal.text = dueTodayCount.toString()
        val priorityCount = leads.count { it.isStarredByBoss || it.bossPriority == "HIGH" }
        binding.tvKpiPriorityVal.text = priorityCount.toString()
    }

    private fun loadLeads(search: String? = null, filter: String? = null) {
        val query = search ?: binding.etLeadSearch.text.toString().trim()
        val activeFilter = filter ?: currentFilter
        val session = activeSession

        binding.swipeRefreshLeads.isRefreshing = true

        lifecycleScope.launch {
            val result = ApiClient.fetchLeads(
                search = query,
                filter = activeFilter,
                limit = 60,
                session = session
            )

            binding.swipeRefreshLeads.isRefreshing = false

            result.onSuccess { leads ->
                leadAdapter.setLeads(leads)
                updateKpiStrip(leads)
                binding.tvTabLeadsLabel.text = "Leads (${leads.size})"
                if (leads.isEmpty()) {
                    binding.llEmptyLeads.visibility = View.VISIBLE
                    binding.rvLeads.visibility = View.GONE
                    binding.tvEmptyTitle.text = "No Leads Matching Filters"
                    binding.tvEmptySub.text = if (session?.canAddManualLead == true) {
                        "Tap '+ Add Lead' above to create a lead or clear active filters."
                    } else {
                        "Pull down to refresh or ask your Manager to assign leads."
                    }
                } else {
                    binding.llEmptyLeads.visibility = View.GONE
                    binding.rvLeads.visibility = View.VISIBLE
                }
            }.onFailure { err ->
                Toast.makeText(this@MainActivity, "Lead sync error: ${err.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun openLeadDetail(lead: LeadItem) {
        val session = activeSession
        val repName = session?.name ?: "Field Sales Rep"
        val isManagerOrAdmin = session?.canManagePriority == true || session?.isAdmin == true
        val canViewCalls = session?.canViewTelemetryAndRecordings == true
        val canConvert = session?.canConvertLeads ?: true
        val canDelete = session?.canDeleteLeads ?: false
        LeadDetailBottomSheet(
            context = this,
            scope = lifecycleScope,
            lead = lead,
            repName = repName,
            userRole = session?.role ?: "SALES",
            isAdmin = isManagerOrAdmin,
            canViewCallRecordings = canViewCalls,
            canConvertLead = canConvert,
            canDeleteLead = canDelete,
            managers = cachedManagers,
            onPickAudioFile = { callback ->
                audioPickCallback = callback
                pickAudioLauncher.launch(arrayOf("audio/*"))
            },
            onRequestRecordAudioPermission = { requestPermissions() },
            onOpenSiteVisit = { targetLead -> openSiteVisit(targetLead) },
            onLeadUpdated = {
                loadLeads()
                if (activeSession?.canViewTelemetryAndRecordings != true) {
                    loadTodayActivityTab()
                }
            }
        ).show()
    }

    private fun openSiteVisit(lead: LeadItem) {
        SiteVisitBottomSheet(
            context = this,
            scope = lifecycleScope,
            lead = lead,
            onCapturePhoto = { callback -> launchCameraCapture(callback) },
            onVisitCompleted = { loadLeads() }
        ).show()
    }

    fun launchCameraCapture(onPhotoCaptured: (File) -> Unit) {
        val hasCamera = ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        if (!hasCamera) {
            requestPermissions()
            return
        }
        try {
            val photoFile = File(getExternalFilesDir(Environment.DIRECTORY_PICTURES), "site_${System.currentTimeMillis()}.jpg")
            currentPhotoFile = photoFile
            photoCaptureCallback = onPhotoCaptured
            val photoUri = androidx.core.content.FileProvider.getUriForFile(this, "$packageName.fileprovider", photoFile)
            takePictureLauncher.launch(photoUri)
        } catch (e: Exception) {
            Toast.makeText(this, "Camera error: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    private fun dialLead(lead: LeadItem) {
        AlertDialog.Builder(this)
            .setTitle("Call ${lead.companyName}?")
            .setMessage("Start outbound call to ${lead.phone} and enable post-call logging?")
            .setPositiveButton("Call Now") { _, _ ->
                Toast.makeText(this, "✓ Calling ${lead.companyName}...", Toast.LENGTH_SHORT).show()

                val dialIntent = Intent(this, TelephonyService::class.java).apply {
                    action = TelephonyService.ACTION_DIAL
                    putExtra("number", lead.phone)
                    putExtra("company", lead.companyName)
                    putExtra("leadId", lead.id)
                    putExtra("sessionId", "MOBILE-${System.currentTimeMillis()}")
                }
                try {
                    ContextCompat.startForegroundService(this, dialIntent)
                } catch (_: Exception) {
                    try {
                        val cleanDigits = lead.phone.replace("[^0-9+]".toRegex(), "")
                        startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$cleanDigits")))
                    } catch (_: Exception) {
                        Toast.makeText(this, "Could not launch phone dialer", Toast.LENGTH_SHORT).show()
                    }
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun openWhatsAppLead(lead: LeadItem) {
        val cleanNumber = lead.phone.replace("[^0-9+]".toRegex(), "").trim()
        val waNumber = if (!cleanNumber.startsWith("+") && cleanNumber.length == 10) "91$cleanNumber" else cleanNumber.removePrefix("+")

        val rawPerson = lead.contactPerson.trim()
        val isGenericContact = rawPerson.isBlank() ||
            rawPerson.equals("Decision Maker", ignoreCase = true) ||
            rawPerson.equals("Unknown", ignoreCase = true)

        val recipientGreeting = if (isGenericContact) {
            "Team ${lead.companyName}"
        } else {
            "$rawPerson (${lead.companyName})"
        }

        val greeting = "Hello $recipientGreeting, reaching out from D'furn Modular Systems Ahmedabad regarding commercial modular furniture requirements for ${lead.companyName}. You can view our portfolio at https://dfurn.in."

        AlertDialog.Builder(this)
            .setTitle("Send WhatsApp Greeting?")
            .setMessage("Open WhatsApp for ${lead.companyName} (+$waNumber) and log outreach?")
            .setPositiveButton("Open WhatsApp") { _, _ ->
                try {
                    val encodedMsg = Uri.encode(greeting)
                    val uri = Uri.parse("https://api.whatsapp.com/send?phone=$waNumber&text=$encodedMsg")
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                    Toast.makeText(this, "✓ Opening WhatsApp & logging outreach...", Toast.LENGTH_SHORT).show()

                    val repName = activeSession?.name ?: "Field Sales Rep"
                    lifecycleScope.launch {
                        ApiClient.logOutreach(
                            leadId = lead.id,
                            channel = "WHATSAPP",
                            recipientPhone = waNumber,
                            messageContent = greeting,
                            templateType = "CATALOG_INTRO",
                            repName = repName
                        )
                        loadLeads()
                    }
                    ActivityLogger.logEvent(
                        context = this,
                        eventType = "WHATSAPP_OPENED",
                        description = "Sent WhatsApp greeting to ${lead.companyName} ($waNumber)",
                        leadId = lead.id,
                        leadName = lead.companyName
                    )
                } catch (e: Exception) {
                    Toast.makeText(this, "WhatsApp is not installed on this device", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    // ==========================================
    // PERMISSIONS & TAB NAVIGATION
    // ==========================================

    private fun setupTabNavigation() {
        fun selectTab(tabIndex: Int, fetchIfEmpty: Boolean = true) {
            if (tabIndex == 0) {
                binding.btnTabLeads.setBackgroundResource(R.drawable.bg_segmented_active)
                binding.tvTabLeadsLabel.setTextColor(ContextCompat.getColor(this, R.color.dfurn_card))
                binding.dotTabLeads.visibility = View.VISIBLE

                binding.btnTabActivity.background = null
                binding.tvTabActivityLabel.setTextColor(ContextCompat.getColor(this, R.color.dfurn_text_secondary))
                binding.dotTabActivity.visibility = View.GONE

                binding.llLeadsTab.visibility = View.VISIBLE
                binding.scrollMonitorTab.visibility = View.GONE
                if (fetchIfEmpty && ::leadAdapter.isInitialized && leadAdapter.itemCount == 0) {
                    loadLeads()
                }
            } else {
                binding.btnTabLeads.background = null
                binding.tvTabLeadsLabel.setTextColor(ContextCompat.getColor(this, R.color.dfurn_text_secondary))
                binding.dotTabLeads.visibility = View.GONE

                binding.btnTabActivity.setBackgroundResource(R.drawable.bg_segmented_active)
                binding.tvTabActivityLabel.setTextColor(ContextCompat.getColor(this, R.color.dfurn_card))
                binding.dotTabActivity.visibility = View.VISIBLE

                binding.llLeadsTab.visibility = View.GONE
                binding.scrollMonitorTab.visibility = View.VISIBLE
                if (activeSession?.canViewTelemetryAndRecordings == true) {
                    loadAdminMonitorData()
                } else {
                    loadTodayActivityTab()
                }
            }
        }

        binding.btnTabLeads.setOnClickListener { selectTab(0, fetchIfEmpty = true) }
        binding.btnTabActivity.setOnClickListener { selectTab(1, fetchIfEmpty = true) }
        selectTab(0, fetchIfEmpty = false)
    }

    private fun loadTodayActivityTab() {
        val session = activeSession ?: return
        lifecycleScope.launch {
            val res = ApiClient.fetchTodayActivitySummary(session.userId, session.employeeId)
            res.onSuccess { summary ->
                binding.tvStatCalls.text = summary.callsCount.toString()
                binding.tvStatConnected.text = summary.textsCount.toString()
                binding.tvStatTalkTime.text = summary.visitsCount.toString()
                binding.tvStatSynced.text = summary.followUpsDueCount.toString()
                val mins = summary.totalTalkSeconds / 60
                val talkLabel = if (mins >= 60) "${mins / 60}h ${mins % 60}m" else "${mins}m"
                binding.tvRepTodayMetricsLine.text =
                    "Touched Leads: ${summary.touchedLeadsCount} · Assigned: ${summary.assignedCount} · Talk Time: $talkLabel"

                binding.llRepTodayTimeline.removeAllViews()
                if (summary.timeline.isEmpty()) {
                    val emptyTv = android.widget.TextView(this@MainActivity).apply {
                        text = "No calls, texts, or visits logged today yet."
                        textSize = 12f
                        setTextColor(ContextCompat.getColor(this@MainActivity, R.color.dfurn_text_muted))
                        setPadding(8, 12, 8, 12)
                    }
                    binding.llRepTodayTimeline.addView(emptyTv)
                } else {
                    summary.timeline.forEach { ev ->
                        val row = ItemActivityEventRowBinding.inflate(layoutInflater, binding.llRepTodayTimeline, false)
                        row.tvEventTypeBadge.text = ev.kind
                        row.tvEventTypeBadge.setTextColor(
                            when (ev.kind) {
                                "CALL" -> Color.parseColor("#1D4ED8")
                                "TEXT" -> Color.parseColor("#15803D")
                                else -> Color.parseColor("#FF7700")
                            }
                        )
                        row.tvEventAgent.text = ev.title
                        row.tvEventTime.text = formatTimeShort(ev.timestampIso)
                        row.tvEventDescription.text = ev.subtitle
                        row.tvEventMapPin.visibility = View.GONE
                        binding.llRepTodayTimeline.addView(row.root)
                    }
                }
            }
        }
    }

    private fun showPermissionsBottomSheet() {
        val sheetBinding = DialogPermissionsSheetBinding.inflate(layoutInflater)
        val dialog = BottomSheetDialog(this)
        dialog.setContentView(sheetBinding.root)
        activeSheetDialog = dialog

        val hasCore = hasRequiredPermissions()
        if (hasCore) {
            sheetBinding.btnSheetPermissions.text = "✓ Required Permissions Granted"
            sheetBinding.btnSheetPermissions.setTextColor(ContextCompat.getColor(this, R.color.dfurn_green))
        } else {
            sheetBinding.btnSheetPermissions.text = "Grant Required Permissions"
            sheetBinding.btnSheetPermissions.setTextColor(Color.WHITE)
            sheetBinding.btnSheetPermissions.setBackgroundColor(Color.BLACK)
            sheetBinding.btnSheetPermissions.setOnClickListener {
                dialog.dismiss()
                requestPermissions()
            }
        }

        val hasOverlay = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) Settings.canDrawOverlays(this) else true
        if (hasOverlay) {
            sheetBinding.btnSheetOverlay.text = "✓ Floating Overlay Enabled"
            sheetBinding.btnSheetOverlay.setTextColor(ContextCompat.getColor(this, R.color.dfurn_green))
        } else {
            sheetBinding.btnSheetOverlay.text = "Grant Floating Overlay (Caller ID)"
            sheetBinding.btnSheetOverlay.setOnClickListener {
                dialog.dismiss()
                requestOverlayPermission()
            }
        }

        val hasStorage = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) Environment.isExternalStorageManager() else true
        if (hasStorage) {
            sheetBinding.btnSheetStorage.text = "✓ Recordings Storage Granted"
            sheetBinding.btnSheetStorage.setTextColor(ContextCompat.getColor(this, R.color.dfurn_green))
        } else {
            sheetBinding.btnSheetStorage.text = "Grant All-Files Access (Recordings)"
            sheetBinding.btnSheetStorage.setOnClickListener {
                dialog.dismiss()
                checkStorageManagerPermission()
            }
        }

        val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
        val hasBattery = powerManager.isIgnoringBatteryOptimizations(packageName)
        if (hasBattery) {
            sheetBinding.btnSheetBattery.text = "✓ Battery Keep-Alive Active"
            sheetBinding.btnSheetBattery.setTextColor(ContextCompat.getColor(this, R.color.dfurn_green))
        } else {
            sheetBinding.btnSheetBattery.text = "Exempt Battery (Background Keep-Alive)"
            sheetBinding.btnSheetBattery.setOnClickListener {
                dialog.dismiss()
                checkBatteryOptimization()
            }
        }

        sheetBinding.btnSheetLogout.setOnClickListener {
            dialog.dismiss()
            performLogout()
        }

        sheetBinding.btnSheetClose.setOnClickListener { dialog.dismiss() }
        dialog.show()
    }

    private fun updatePermissionsUiInSheet() {
        if (activeSheetDialog != null && activeSheetDialog?.isShowing == true) {
            activeSheetDialog?.dismiss()
            showPermissionsBottomSheet()
        }
    }

    private fun hasCallMonitorPermissions(): Boolean {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED
    }

    private fun autoStartFieldMonitorIfReady() {
        if (!TelephonyService.isRunning && hasCallMonitorPermissions()) {
            try {
                val startIntent = Intent(this, TelephonyService::class.java).apply {
                    action = TelephonyService.ACTION_START
                }
                startForegroundService(startIntent)
            } catch (_: Exception) {}
        }
    }

    private fun hasRequiredPermissions(): Boolean {
        return requiredPermissions.all {
            ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED
        }
    }

    private fun requestPermissions() {
        permissionLauncher.launch(requiredPermissions)
    }

    private fun requestOverlayPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            } catch (_: Exception) {
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION))
            }
        }
    }

    private fun checkStorageManagerPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && !Environment.isExternalStorageManager()) {
            try {
                startActivity(Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:$packageName")))
            } catch (_: Exception) {
                startActivity(Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
            }
        }
    }

    private fun checkBatteryOptimization() {
        val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
        if (!powerManager.isIgnoringBatteryOptimizations(packageName)) {
            startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
        }
    }

    private fun confirmAndForceStopApp() {
        if (activeSession?.isAdmin != true) return
        AlertDialog.Builder(this)
            .setTitle("Stop & Kill App?")
            .setMessage("This will stop background GPS/call tracking, cancel pending background jobs, remove the active notification, and force-close D'furn Field CRM.")
            .setPositiveButton("Stop & Kill App") { _, _ ->
                executeForceStopApp()
            }
            .setNeutralButton("Android App Info") { _, _ ->
                try {
                    val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                        data = Uri.parse("package:$packageName")
                    }
                    startActivity(intent)
                } catch (_: Exception) {
                    Toast.makeText(this, "Open Android Settings -> Apps -> D'furn Field CRM.", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun executeForceStopApp() {
        try {
            TelephonyService.onLogEvent = null
            TelephonyService.onPendingRecordingNeeded = null
            stopService(Intent(this, TelephonyService::class.java))
            (getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.cancel(TelephonyService.NOTIFICATION_ID)
            WorkManager.getInstance(applicationContext).cancelAllWork()
        } catch (_: Exception) {
        }
        try {
            finishAndRemoveTask()
        } catch (_: Exception) {
            finishAffinity()
        }
        Process.killProcess(Process.myPid())
        exitProcess(0)
    }

    private fun updateDailyHudMetrics() {
        if (activeSession?.canViewTelemetryAndRecordings != true) return
        val prefs = getSharedPreferences("dfurn_daily_stats", Context.MODE_PRIVATE)
        val today = SimpleDateFormat("yyyyMMdd", Locale.getDefault()).format(Date())
        if (prefs.getString("day", "") == today) {
            binding.tvStatCalls.text = prefs.getInt("calls", 0).toString()
            binding.tvStatConnected.text = prefs.getInt("connected", 0).toString()
            val mins = prefs.getInt("talk_seconds", 0) / 60
            binding.tvStatTalkTime.text = if (mins >= 60) "${mins / 60}h ${mins % 60}m" else "${mins}m"
            binding.tvStatSynced.text = prefs.getInt("synced", 0).toString()
        }
    }

    private fun updateServiceStatusUi() {
        if (TelephonyService.isRunning) {
            binding.tvHeaderStatus.text = "Live DB Sync · Calls & GPS Active"
            binding.tvHeaderStatus.setTextColor(ContextCompat.getColor(this, R.color.dfurn_green))
        } else {
            binding.tvHeaderStatus.text = "Cloud DB Sync"
            binding.tvHeaderStatus.setTextColor(ContextCompat.getColor(this, R.color.dfurn_text_muted))
        }
    }

    private fun formatTimeShort(iso: String): String {
        return TimeFormatHelper.formatTimeIst(iso)
    }

    override fun onDestroy() {
        super.onDestroy()
        TelephonyService.onLogEvent = null
        TelephonyService.onPendingRecordingNeeded = null
    }
}
