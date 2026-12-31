package com.dfurn.telephony.erp

import android.text.InputType
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.CheckBox
import android.widget.Toast
import androidx.lifecycle.LifecycleCoroutineScope
import com.dfurn.telephony.R
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class DeliveryController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.DELIVERY
    private lateinit var holder: ErpModuleShellHolder

    private var schedule: List<JSONObject> = emptyList()
    private var crewList: List<JSONObject> = emptyList()
    private var vehicleList: List<JSONObject> = emptyList()
    private var partnerList: List<JSONObject> = emptyList()
    private var kpisObj: JSONObject = JSONObject()
    private var todayIso: String = ""
    private var activeTab: String = "queue"
    private var activeBucket: String = "active"
    private var searchQuery: String = ""
    private var pendingDeepLinkId: String? = null

    private val defaultChecklistPairs = listOf(
        "packaging_inspected" to "Corner crating and furniture components checked without transit damage",
        "placement_leveled" to "Furniture positioned in room and floor glides leveled",
        "hardware_locked" to "Modular brackets, hinges, bolts, and soft-close hardware locked and tested",
        "surface_cleaned" to "Upholstery, wood polish, and powder-coated finish wiped clean",
        "debris_cleared" to "All crating wood, strapping, and foam packaging cleared from site",
        "customer_walkthrough" to "Care instructions and 5-year warranty walkthrough completed with customer"
    )

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        updateHeader()
        holder.enableSearch("Search order ID, customer, mobile, city, pincode...") { q ->
            searchQuery = q.trim().lowercase()
            renderCurrentTab()
        }
        return view
    }

    private fun updateHeader() {
        val canEdit = host.session.hasPermission("d2c.logistics")
        val addLabel = when {
            !canEdit -> null
            activeTab == "crew" -> "+ Crew"
            activeTab == "vehicles" -> "+ Vehicle"
            activeTab == "partners" -> "+ Partner"
            else -> null
        }
        holder.configureHeader(
            title = "Delivery & Install",
            subtitle = "Dispatch, checklist, site photos & OTP",
            primaryActionLabel = addLabel,
            onPrimaryAction = if (addLabel != null) { { showAddFleetSheet(activeTab) } } else null,
            onRefresh = { onRefresh() }
        )
    }

    override fun onShow(deepLinkEntityId: String?) {
        pendingDeepLinkId = deepLinkEntityId
        host.updateHeaderStatus("${host.session.role} · Delivery")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                ErpApiGateway.getJson("/api/d2c-admin/logistics")
                    .onSuccess { obj ->
                        schedule = obj.optJSONArray("schedule").toObjList()
                        crewList = obj.optJSONArray("crew").toObjList()
                        vehicleList = obj.optJSONArray("vehicles").toObjList()
                        partnerList = obj.optJSONArray("partners").toObjList()
                        kpisObj = obj.optJSONObject("kpis") ?: JSONObject()
                        todayIso = obj.optString("todayIso")
                        renderCurrentTab()

                        val targetId = pendingDeepLinkId
                        if (!targetId.isNullOrBlank()) {
                            pendingDeepLinkId = null
                            val match = schedule.firstOrNull { it.optString("id") == targetId }
                            if (match != null) openExecuteSheet(match)
                        }
                    }
                    .onFailure { err ->
                        holder.showError(err.message ?: "Failed to load logistics data")
                    }
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderCurrentTab() {
        updateHeader()
        holder.setSegments(
            listOf(
                ErpSegmentSpec("queue", "Queue (${schedule.size})", true, activeTab == "queue") {
                    activeTab = "queue"
                    renderCurrentTab()
                },
                ErpSegmentSpec("crew", "Crew (${crewList.size})", false, activeTab == "crew") {
                    activeTab = "crew"
                    renderCurrentTab()
                },
                ErpSegmentSpec("vehicles", "Fleet (${vehicleList.size})", false, activeTab == "vehicles") {
                    activeTab = "vehicles"
                    renderCurrentTab()
                },
                ErpSegmentSpec("partners", "Partners (${partnerList.size})", false, activeTab == "partners") {
                    activeTab = "partners"
                    renderCurrentTab()
                }
            )
        )

        holder.setKpis(
            listOf(
                ErpKpiSpec("today", "Today", kpisObj.optInt("todayCount", 0).toString(), activeBucket == "today", R.color.dfurn_orange) {
                    activeTab = "queue"; activeBucket = "today"; renderCurrentTab()
                },
                ErpKpiSpec("unassigned", "Unassigned", kpisObj.optInt("unassignedCount", 0).toString(), activeBucket == "unassigned") {
                    activeTab = "queue"; activeBucket = "unassigned"; renderCurrentTab()
                },
                ErpKpiSpec("transit", "Active Site", kpisObj.optInt("inTransitOrSiteCount", 0).toString(), activeBucket == "transit", R.color.dfurn_blue_text) {
                    activeTab = "queue"; activeBucket = "transit"; renderCurrentTab()
                },
                ErpKpiSpec("issues", "Issues", kpisObj.optInt("issueCount", 0).toString(), activeBucket == "issues", R.color.dfurn_red) {
                    activeTab = "queue"; activeBucket = "issues"; renderCurrentTab()
                },
                ErpKpiSpec("done", "Installed", kpisObj.optInt("installedCount", 0).toString(), activeBucket == "installed", R.color.dfurn_green) {
                    activeTab = "queue"; activeBucket = "installed"; renderCurrentTab()
                }
            )
        )

        when (activeTab) {
            "crew" -> renderCrewList()
            "vehicles" -> renderVehiclesList()
            "partners" -> renderPartnersList()
            else -> renderQueueList()
        }
    }

    private fun renderQueueList() {
        val buckets = listOf(
            "active" to "Active",
            "today" to "Today",
            "unassigned" to "Unassigned",
            "transit" to "In Transit / Site",
            "issues" to "Issues",
            "installed" to "Installed",
            "all" to "All"
        )
        holder.setChips(
            buckets.map { (id, lbl) ->
                ErpChipSpec(id, lbl, activeBucket == id) {
                    activeBucket = id
                    renderCurrentTab()
                }
            }
        )

        val canEdit = host.session.hasPermission("d2c.logistics")
        val filtered = schedule.filter { o ->
            val assign = o.optJSONObject("installAssignment")
            val aStatus = assign?.optString("status").orEmpty().ifBlank { "scheduled" }
            val isInstalled = o.optString("status") == "installed" || aStatus == "installed"
            val matchBucket = when (activeBucket) {
                "active" -> !isInstalled
                "today" -> o.optString("installDate") == todayIso && !isInstalled
                "unassigned" -> assign == null && !isInstalled
                "transit" -> aStatus == "in_transit" || aStatus == "arrived" || aStatus == "installing"
                "issues" -> aStatus == "issue_reported"
                "installed" -> isInstalled
                else -> true
            }
            if (!matchBucket) return@filter false
            if (searchQuery.isBlank()) return@filter true
            val addr = o.optJSONObject("addressSnapshotJson") ?: JSONObject()
            val hay = "${o.optString("id")} ${o.optString("customerName")} ${o.optString("mobile")} ${addr.optString("city")} ${addr.optString("pincode")}"
            hay.lowercase().contains(searchQuery)
        }

        val ctx = holder.root.context
        val cards = filtered.map { o ->
            val orderId = o.optString("id")
            val customer = o.optString("customerName").ifBlank { "Customer" }
            val mobile = o.optString("mobile")
            val addr = o.optJSONObject("addressSnapshotJson") ?: JSONObject()
            val city = addr.optString("city").ifBlank { "-" }
            val pincode = addr.optString("pincode")
            val installDate = o.optString("installDate").takeIf { it.isNotBlank() && it != "null" } ?: "Date TBD"
            val installTime = o.optString("installTime").takeIf { it.isNotBlank() && it != "null" } ?: ""
            val assign = o.optJSONObject("installAssignment")
            val aStatus = assign?.optString("status").orEmpty().ifBlank { "scheduled" }
            val statusLabel = statusLabelOf(aStatus)
            val tone = when (aStatus) {
                "installed" -> ErpBadgeTone.GREEN
                "issue_reported" -> ErpBadgeTone.RED
                "in_transit", "arrived", "installing" -> ErpBadgeTone.ORANGE
                else -> ErpBadgeTone.NEUTRAL
            }

            val crewNames = resolveCrewNames(assign?.optJSONArray("crewIds"))
            val vehicleNo = assign?.optJSONObject("vehicle")?.optString("number").orEmpty()
            val slotLine = "$installDate ${if (installTime.isNotBlank()) "· $installTime" else ""}".trim()

            val actions = mutableListOf<ErpCardAction>()
            if (mobile.isNotBlank()) {
                actions.add(ErpCardAction("Call") { ErpUiUtils.dialPhone(ctx, mobile) })
            }
            val mapTarget = listOfNotNull(
                addr.optString("line1").takeIf { it.isNotBlank() },
                city.takeIf { it != "-" },
                pincode.takeIf { it.isNotBlank() }
            ).joinToString(", ")
            if (mapTarget.isNotBlank()) {
                actions.add(ErpCardAction("Map") { ErpUiUtils.openMaps(ctx, mapTarget) })
            }
            if (canEdit) {
                actions.add(ErpCardAction("Assign") { openAssignSheet(o) })
                actions.add(ErpCardAction(if (aStatus == "installed") "View" else "Execute", isPrimary = true) {
                    openExecuteSheet(o)
                })
            }

            ErpCardModel(
                id = orderId,
                title = customer,
                metaLine = "$orderId · $city ${if (pincode.isNotBlank()) pincode else ""} · $mobile",
                primaryPill = statusLabel,
                primaryPillTone = tone,
                secondaryBadge = if (vehicleNo.isNotBlank()) vehicleNo else null,
                leftValue = slotLine,
                rightValue = if (crewNames.isNotBlank()) "Crew: $crewNames" else "Unassigned",
                bodyLine = mapTarget.takeIf { it.isNotBlank() },
                actions = actions,
                onCardClick = { openExecuteSheet(o) }
            )
        }

        holder.showList(cards, "No deliveries match", "Switch filter chips or refresh.")
    }

    private fun renderCrewList() {
        holder.setChips(emptyList())
        val canEdit = host.session.hasPermission("d2c.logistics")
        val ctx = holder.root.context
        val cards = crewList.filter {
            searchQuery.isBlank() || it.toString().lowercase().contains(searchQuery)
        }.map { c ->
            val id = c.optString("id")
            val name = c.optString("name")
            val mobile = c.optString("mobile")
            val areas = c.optString("areas").ifBlank { "All Zones" }
            val role = c.optString("role", "both")
            val actions = mutableListOf<ErpCardAction>()
            if (mobile.isNotBlank()) actions.add(ErpCardAction("Call") { ErpUiUtils.dialPhone(ctx, mobile) })
            if (canEdit) {
                actions.add(ErpCardAction("Remove", isDanger = true) { deleteFleet("crew", id, name) })
            }
            ErpCardModel(
                id = id,
                title = name,
                metaLine = "$role · Areas: $areas",
                primaryPill = if (c.optBoolean("active", true)) "Active" else "Inactive",
                primaryPillTone = if (c.optBoolean("active", true)) ErpBadgeTone.GREEN else ErpBadgeTone.NEUTRAL,
                leftValue = mobile.ifBlank { "-" },
                rightValue = c.optString("licence").takeIf { it.isNotBlank() && it != "null" } ?: "",
                actions = actions,
                onCardClick = {}
            )
        }
        holder.showList(cards, "No crew members", "Tap + Crew to register delivery/install technicians.")
    }

    private fun renderVehiclesList() {
        holder.setChips(emptyList())
        val canEdit = host.session.hasPermission("d2c.logistics")
        val cards = vehicleList.filter {
            searchQuery.isBlank() || it.toString().lowercase().contains(searchQuery)
        }.map { v ->
            val id = v.optString("id")
            val num = v.optString("number")
            val kind = v.optString("kind").ifBlank { "Tempo" }
            val fits = v.optString("fits").ifBlank { "Standard Modular" }
            val actions = if (canEdit) {
                listOf(ErpCardAction("Remove", isDanger = true) { deleteFleet("vehicle", id, num) })
            } else emptyList()
            ErpCardModel(
                id = id,
                title = num,
                metaLine = "$kind · Capacity: $fits",
                primaryPill = if (v.optBoolean("active", true)) "Active" else "Inactive",
                primaryPillTone = ErpBadgeTone.BLACK,
                leftValue = v.optString("insuranceTo").takeIf { it.isNotBlank() && it != "null" }?.let { "Ins: $it" } ?: "",
                rightValue = v.optString("pucTo").takeIf { it.isNotBlank() && it != "null" }?.let { "PUC: $it" } ?: "",
                actions = actions,
                onCardClick = {}
            )
        }
        holder.showList(cards, "No vehicles registered", "Tap + Vehicle to add fleet.")
    }

    private fun renderPartnersList() {
        holder.setChips(emptyList())
        val canEdit = host.session.hasPermission("d2c.logistics")
        val cards = partnerList.filter {
            searchQuery.isBlank() || it.toString().lowercase().contains(searchQuery)
        }.map { p ->
            val id = p.optString("id")
            val name = p.optString("name")
            val covers = p.optString("covers").ifBlank { "Pan-City" }
            val contact = p.optString("contact")
            val actions = if (canEdit) {
                listOf(ErpCardAction("Remove", isDanger = true) { deleteFleet("partner", id, name) })
            } else emptyList()
            ErpCardModel(
                id = id,
                title = name,
                metaLine = "${p.optString("kind", "install")} · Covers: $covers",
                primaryPill = "Partner",
                primaryPillTone = ErpBadgeTone.BLUE,
                leftValue = contact,
                rightValue = p.optString("rate").takeIf { it.isNotBlank() && it != "null" } ?: "",
                actions = actions,
                onCardClick = {}
            )
        }
        holder.showList(cards, "No partners added", "Tap + Partner to add transport or installation partners.")
    }

    private fun resolveCrewNames(crewIds: JSONArray?): String {
        if (crewIds == null || crewIds.length() == 0) return ""
        val ids = (0 until crewIds.length()).mapNotNull { crewIds.optString(it) }.toSet()
        return crewList.filter { ids.contains(it.optString("id")) }.joinToString(", ") { it.optString("name") }
    }

    private fun statusLabelOf(status: String): String {
        return when (status) {
            "in_transit" -> "In Transit"
            "arrived" -> "Arrived at Site"
            "installing" -> "Installing"
            "installed" -> "Installed"
            "issue_reported" -> "Issue Reported"
            else -> "Scheduled"
        }
    }

    private fun openAssignSheet(order: JSONObject) {
        val ctx = holder.root.context
        val orderId = order.optString("id")
        val assign = order.optJSONObject("installAssignment")
        val existingCrewIds = assign?.optJSONArray("crewIds")?.let { arr ->
            (0 until arr.length()).mapNotNull { arr.optString(it) }.toSet()
        } ?: emptySet()

        val sheet = ErpSheetBuilder(ctx).setHeader(orderId, order.optString("customerName"), "Assign Crew, Vehicle & Partner")
        val crewCheckboxes = mutableListOf<Pair<String, CheckBox>>()

        sheet.addSectionCard("Installation Crew") { body ->
            if (crewList.isEmpty()) {
                sheet.addKeyValueRow(body, "Crew", "Add crew in the Crew tab first.")
            } else {
                crewList.forEach { c ->
                    val cid = c.optString("id")
                    val cb = sheet.addCheckbox(
                        body,
                        "${c.optString("name")} (${c.optString("mobile")})",
                        existingCrewIds.contains(cid) || (existingCrewIds.isEmpty() && crewCheckboxes.isEmpty())
                    )
                    crewCheckboxes.add(cid to cb)
                }
            }
        }

        sheet.addSectionCard("Vehicle & Partner") { body ->
            val vehicleLabels = listOf("-- None --") + vehicleList.map { "${it.optString("number")} (${it.optString("kind")})" }
            val existingVid = assign?.optString("vehicleId").orEmpty()
            val vSelIdx = vehicleList.indexOfFirst { it.optString("id") == existingVid }
            val spVehicle = sheet.addSpinner(body, "Vehicle", vehicleLabels)
            if (vSelIdx >= 0) spVehicle.setSelection(vSelIdx + 1)

            val partnerLabels = listOf("-- In-House Crew Only --") + partnerList.map { it.optString("name") }
            val existingPid = assign?.optString("partnerId").orEmpty()
            val pSelIdx = partnerList.indexOfFirst { it.optString("id") == existingPid }
            val spPartner = sheet.addSpinner(body, "Partner", partnerLabels)
            if (pSelIdx >= 0) spPartner.setSelection(pSelIdx + 1)

            sheet.addActionButton(body, "Save Assignment", ErpBadgeTone.ORANGE) {
                val chosenCrew = crewCheckboxes.filter { it.second.isChecked }.map { it.first }
                val vId = (spVehicle.selectedItemPosition - 1).let { if (it in vehicleList.indices) vehicleList[it].optString("id") else null }
                val pId = (spPartner.selectedItemPosition - 1).let { if (it in partnerList.indices) partnerList[it].optString("id") else null }
                val payload = JSONObject()
                    .put("kind", "assign")
                    .put("orderId", orderId)
                    .put("crewIds", JSONArray(chosenCrew))
                    .put("vehicleId", vId ?: JSONObject.NULL)
                    .put("partnerId", pId ?: JSONObject.NULL)

                scope.launch {
                    ErpApiGateway.postJson("/api/d2c-admin/logistics", payload)
                        .onSuccess {
                            Toast.makeText(ctx, "Crew & vehicle assigned", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }
                        .onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Assignment failed", Toast.LENGTH_SHORT).show()
                        }
                }
            }
        }
        sheet.show()
    }

    private fun openExecuteSheet(order: JSONObject) {
        val ctx = holder.root.context
        val orderId = order.optString("id")
        val customer = order.optString("customerName")
        val mobile = order.optString("mobile")
        val addr = order.optJSONObject("addressSnapshotJson") ?: JSONObject()
        val assign = order.optJSONObject("installAssignment")
        val aStatus = assign?.optString("status").orEmpty().ifBlank { "scheduled" }
        val isSuperAdmin = host.session.role.equals("SUPER_ADMIN", ignoreCase = true)
        val canEdit = host.session.hasPermission("d2c.logistics")

        val sheet = ErpSheetBuilder(ctx)
            .setHeader(orderId, customer, "Status: ${statusLabelOf(aStatus)} · Slot: ${order.optString("installDate")}")

        sheet.addSectionCard("Site & Quick Dispatch") { body ->
            val fullAddr = listOfNotNull(
                addr.optString("line1").takeIf { it.isNotBlank() },
                addr.optString("city").takeIf { it.isNotBlank() },
                addr.optString("state").takeIf { it.isNotBlank() },
                addr.optString("pincode").takeIf { it.isNotBlank() }
            ).joinToString(", ")
            sheet.addKeyValueRow(body, "Mobile", mobile.ifBlank { "-" })
            sheet.addKeyValueRow(body, "Address", fullAddr.ifBlank { "-" })
            sheet.addKeyValueRow(body, "Vehicle", assign?.optJSONObject("vehicle")?.optString("number") ?: "Unassigned")
            val beforeCount = assign?.optJSONArray("beforePhotoUrls")?.length() ?: 0
            val afterCount = assign?.optJSONArray("afterPhotoUrls")?.length() ?: 0
            sheet.addKeyValueRow(body, "Site Photos", "Before: $beforeCount · After: $afterCount")

            if (mobile.isNotBlank()) {
                sheet.addActionButton(body, "WhatsApp Dispatch Notice", ErpBadgeTone.GREEN, outlined = true) {
                    ErpUiUtils.openWhatsApp(
                        ctx,
                        mobile,
                        "Hello $customer, D'furn installation team is scheduled for your order $orderId (${order.optString("installDate")})."
                    )
                }
            }
            if (canEdit) {
                sheet.addActionButton(body, "Upload BEFORE Site Photo", ErpBadgeTone.BLACK, outlined = true) {
                    host.requestImagePick { file -> uploadProofPhoto(orderId, "before", file, sheet) }
                }
                sheet.addActionButton(body, "Upload AFTER Completion Photo", ErpBadgeTone.ORANGE, outlined = true) {
                    host.requestImagePick { file -> uploadProofPhoto(orderId, "after", file, sheet) }
                }
            }
        }

        if (canEdit) {
            val rawChecklist = assign?.optJSONArray("checklistJson")
            val doneMap = mutableMapOf<String, Boolean>()
            if (rawChecklist != null) {
                for (i in 0 until rawChecklist.length()) {
                    val item = rawChecklist.optJSONObject(i) ?: continue
                    doneMap[item.optString("key")] = item.optBoolean("done", false)
                }
            }
            val checkBoxes = mutableListOf<Triple<String, String, CheckBox>>()

            sheet.addSectionCard("6-Point Installation Checklist") { body ->
                defaultChecklistPairs.forEach { (key, label) ->
                    val cb = sheet.addCheckbox(body, label, doneMap[key] == true)
                    checkBoxes.add(Triple(key, label, cb))
                }
                val etCrewNotes = sheet.addTextInput(
                    body,
                    "Crew Site Notes",
                    assign?.optString("crewNotes")?.takeIf { it != "null" }.orEmpty(),
                    "Optional observations...",
                    minLines = 2
                )
                val etOtp = sheet.addTextInput(body, "Customer 4-Digit Handover OTP", "", "Enter 4-digit OTP", InputType.TYPE_CLASS_NUMBER)
                val etSignName = sheet.addTextInput(
                    body,
                    "Customer Signatory Name",
                    assign?.optString("customerSignName")?.takeIf { it.isNotBlank() && it != "null" } ?: customer
                )
                val cbOverride = if (isSuperAdmin) {
                    sheet.addCheckbox(body, "Super Admin Override (skip OTP / photo gate)", false)
                } else null

                fun buildChecklistJson(): JSONArray {
                    val arr = JSONArray()
                    checkBoxes.forEachIndexed { idx, (k, l, cb) ->
                        arr.put(
                            JSONObject()
                                .put("key", k)
                                .put("label", l)
                                .put("required", idx < 5)
                                .put("done", cb.isChecked)
                        )
                    }
                    return arr
                }

                fun submitInstall(nextStatus: String?) {
                    val payload = JSONObject()
                        .put("kind", "update_install")
                        .put("orderId", orderId)
                        .put("checklist", buildChecklistJson())
                        .put("customerSignName", etSignName.text.toString().trim())
                        .put("crewNotes", etCrewNotes.text.toString().trim())
                        .put("adminOverride", cbOverride?.isChecked == true)
                    if (!nextStatus.isNullOrBlank()) payload.put("status", nextStatus)
                    val otpVal = etOtp.text.toString().trim()
                    if (otpVal.isNotBlank()) payload.put("otpInput", otpVal)

                    scope.launch {
                        ErpApiGateway.patchJson("/api/d2c-admin/logistics", payload)
                            .onSuccess {
                                Toast.makeText(ctx, nextStatus?.let { "Updated: ${statusLabelOf(it)}" } ?: "Checklist saved", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }
                            .onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Update failed", Toast.LENGTH_LONG).show()
                            }
                    }
                }

                sheet.addActionButton(body, "Save Checklist Progress", ErpBadgeTone.BLACK, outlined = true) {
                    submitInstall(null)
                }
                when (aStatus) {
                    "scheduled" -> sheet.addActionButton(body, "Start Transit -> In Transit", ErpBadgeTone.ORANGE) {
                        submitInstall("in_transit")
                    }
                    "in_transit" -> sheet.addActionButton(body, "Mark Arrived at Site", ErpBadgeTone.ORANGE) {
                        submitInstall("arrived")
                    }
                    "arrived" -> sheet.addActionButton(body, "Start Installation", ErpBadgeTone.ORANGE) {
                        submitInstall("installing")
                    }
                }
                if (aStatus != "installed") {
                    sheet.addActionButton(body, "Complete Handover (Verify OTP & Installed)", ErpBadgeTone.GREEN) {
                        submitInstall("installed")
                    }
                }
            }

            sheet.addSectionCard("Reschedule or Report Snag") { body ->
                val etReschedDate = sheet.addTextInput(
                    body,
                    "Reschedule Date (YYYY-MM-DD)",
                    order.optString("installDate").takeIf { it.isNotBlank() && it != "null" } ?: todayIso
                )
                val etReschedReason = sheet.addTextInput(body, "Reschedule Reason", "", "Customer request / site readiness")
                sheet.addActionButton(body, "Reschedule Slot", ErpBadgeTone.BLACK, outlined = true) {
                    val reason = etReschedReason.text.toString().trim()
                    if (reason.isBlank()) {
                        Toast.makeText(ctx, "Enter reschedule reason", Toast.LENGTH_SHORT).show()
                        return@addActionButton
                    }
                    scope.launch {
                        ErpApiGateway.patchJson(
                            "/api/d2c-admin/logistics",
                            JSONObject()
                                .put("kind", "reschedule")
                                .put("orderId", orderId)
                                .put("installDate", etReschedDate.text.toString().trim())
                                .put("installTime", order.optString("installTime").ifBlank { "10:00 AM to 1:00 PM" })
                                .put("reason", reason)
                        ).onSuccess {
                            Toast.makeText(ctx, "Install slot rescheduled", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }.onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Reschedule failed", Toast.LENGTH_SHORT).show()
                        }
                    }
                }

                val etSnag = sheet.addTextInput(body, "Report Site Snag / Issue", "", "Describe damage or missing hardware...")
                sheet.addActionButton(body, "Log Snag Ticket", ErpBadgeTone.RED, outlined = true) {
                    val note = etSnag.text.toString().trim()
                    if (note.isBlank()) {
                        Toast.makeText(ctx, "Enter snag notes", Toast.LENGTH_SHORT).show()
                        return@addActionButton
                    }
                    scope.launch {
                        ErpApiGateway.patchJson(
                            "/api/d2c-admin/logistics",
                            JSONObject()
                                .put("kind", "report_snag")
                                .put("orderId", orderId)
                                .put("topic", "Site Installation Snag")
                                .put("snagNotes", note)
                        ).onSuccess { res ->
                            Toast.makeText(ctx, "Snag ticket ${res.optString("ticketCode")} logged", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }.onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Could not log snag", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }

        sheet.show()
    }

    private fun uploadProofPhoto(orderId: String, phase: String, file: java.io.File, sheet: ErpSheetBuilder) {
        val ctx = holder.root.context
        scope.launch {
            Toast.makeText(ctx, "Uploading $phase photo...", Toast.LENGTH_SHORT).show()
            ErpApiGateway.uploadMultipartFile(
                path = "/api/d2c-admin/logistics/proof-photo",
                fieldName = "file",
                file = file,
                mimeType = "image/jpeg",
                extraFields = mapOf("orderId" to orderId, "phase" to phase)
            ).onSuccess {
                Toast.makeText(ctx, "Uploaded $phase proof photo", Toast.LENGTH_SHORT).show()
                sheet.dialog.dismiss()
                onRefresh()
            }.onFailure { err ->
                Toast.makeText(ctx, err.message ?: "Photo upload failed", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun showAddFleetSheet(tab: String) {
        val ctx = holder.root.context
        val kind = when (tab) {
            "crew" -> "crew"
            "vehicles" -> "vehicle"
            else -> "partner"
        }
        val title = when (kind) {
            "crew" -> "Add Installation Crew Member"
            "vehicle" -> "Add Delivery Vehicle"
            else -> "Add Logistics Partner"
        }
        val sheet = ErpSheetBuilder(ctx).setHeader(kind.uppercase(), title)
        sheet.addSectionCard("Details") { body ->
            val etPrimary = sheet.addTextInput(
                body,
                if (kind == "vehicle") "Vehicle Registration Number" else "Name",
                "",
                if (kind == "vehicle") "GJ01AB1234" else "Full name"
            )
            val etSecondary = sheet.addTextInput(
                body,
                when (kind) {
                    "crew" -> "Mobile Number"
                    "vehicle" -> "Vehicle Type"
                    else -> "Service Areas"
                },
                "",
                when (kind) {
                    "crew" -> "10-digit mobile"
                    "vehicle" -> "Pickup / Tempo"
                    else -> "Ahmedabad, Gandhinagar"
                }
            )
            val etExtra = sheet.addTextInput(
                body,
                when (kind) {
                    "crew" -> "Assigned Areas"
                    "vehicle" -> "Fits / Capacity"
                    else -> "Partner Contact"
                }
            )
            sheet.addActionButton(body, "Save", ErpBadgeTone.ORANGE) {
                val pVal = etPrimary.text.toString().trim()
                if (pVal.isBlank()) {
                    Toast.makeText(ctx, "Name/Number is required", Toast.LENGTH_SHORT).show()
                    return@addActionButton
                }
                val payload = when (kind) {
                    "crew" -> JSONObject()
                        .put("kind", "crew")
                        .put("name", pVal)
                        .put("mobile", etSecondary.text.toString().trim())
                        .put("areas", etExtra.text.toString().trim())
                        .put("role", "both")
                    "vehicle" -> JSONObject()
                        .put("kind", "vehicle")
                        .put("number", pVal)
                        .put("vehicleKind", etSecondary.text.toString().trim())
                        .put("fits", etExtra.text.toString().trim())
                    else -> JSONObject()
                        .put("kind", "partner")
                        .put("name", pVal)
                        .put("covers", etSecondary.text.toString().trim())
                        .put("contact", etExtra.text.toString().trim())
                }
                scope.launch {
                    ErpApiGateway.postJson("/api/d2c-admin/logistics", payload)
                        .onSuccess {
                            Toast.makeText(ctx, "Saved", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }
                        .onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Save failed", Toast.LENGTH_SHORT).show()
                        }
                }
            }
        }
        sheet.show()
    }

    private fun deleteFleet(kind: String, id: String, label: String) {
        val ctx = holder.root.context
        scope.launch {
            ErpApiGateway.deleteJson("/api/d2c-admin/logistics?kind=$kind&id=$id")
                .onSuccess {
                    Toast.makeText(ctx, "Removed $label", Toast.LENGTH_SHORT).show()
                    onRefresh()
                }
                .onFailure { err ->
                    Toast.makeText(ctx, err.message ?: "Could not remove", Toast.LENGTH_SHORT).show()
                }
        }
    }

    private fun JSONArray?.toObjList(): List<JSONObject> {
        if (this == null) return emptyList()
        return (0 until length()).mapNotNull { optJSONObject(it) }
    }
}
