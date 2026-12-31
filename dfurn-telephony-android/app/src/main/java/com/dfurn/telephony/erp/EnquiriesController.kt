package com.dfurn.telephony.erp

import android.text.InputType
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleCoroutineScope
import com.dfurn.telephony.R
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class EnquiriesController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.ENQUIRIES
    private lateinit var holder: ErpModuleShellHolder

    private var allEnquiries: List<JSONObject> = emptyList()
    private var kpisObj: JSONObject = JSONObject()
    private var categories: List<JSONObject> = emptyList()
    private var clients: List<JSONObject> = emptyList()
    private var activeBucket: String = "All"
    private var searchQuery: String = ""
    private var pendingDeepLinkId: String? = null

    private val buckets = listOf("All", "New", "Qualified", "Quoted", "Converted", "Lost")

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        val canEdit = host.session.hasPermission("enquiries.edit")
        holder.configureHeader(
            title = "Enquiries",
            subtitle = "Intake, qualification, logs & PDF",
            primaryActionLabel = if (canEdit) "+ New" else null,
            onPrimaryAction = if (canEdit) { { showCreateEnquirySheet() } } else null,
            onRefresh = { onRefresh() }
        )
        holder.enableSearch("Search client, phone, enquiry number...") { q ->
            searchQuery = q.trim().lowercase()
            renderList()
        }
        return view
    }

    override fun onShow(deepLinkEntityId: String?) {
        pendingDeepLinkId = deepLinkEntityId
        host.updateHeaderStatus("${host.session.role} · Enquiries")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                val res = ErpApiGateway.getJson("/api/enquiries")
                res.onSuccess { obj ->
                    val arr = obj.optJSONArray("enquiries") ?: JSONArray()
                    allEnquiries = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                    kpisObj = obj.optJSONObject("kpis") ?: JSONObject()
                    renderList()

                    val targetId = pendingDeepLinkId
                    if (!targetId.isNullOrBlank()) {
                        pendingDeepLinkId = null
                        val match = allEnquiries.firstOrNull {
                            it.optString("id") == targetId || it.optString("enquiryNumber") == targetId
                        }
                        if (match != null) openDetailSheet(match)
                    }
                }.onFailure { err ->
                    holder.showError(err.message ?: "Failed to load enquiries")
                }
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderList() {
        val total = kpisObj.optInt("totalInView", allEnquiries.size)
        val rate = kpisObj.optString("qualificationRateFormatted").ifBlank { "-" }
        val openVal = ErpUiUtils.formatInr(kpisObj.optDouble("openOpportunityValue", 0.0))
        val topCat = kpisObj.optString("topCategoryName").ifBlank { "-" }

        holder.setKpis(
            listOf(
                ErpKpiSpec("total", "Total", total.toString()),
                ErpKpiSpec("rate", "Qual Rate", rate, accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("open", "Open Pipeline", openVal, accentColorRes = R.color.dfurn_green),
                ErpKpiSpec("cat", "Top Category", topCat)
            )
        )

        holder.setChips(
            buckets.map { b ->
                ErpChipSpec(
                    id = b,
                    label = b,
                    isSelected = activeBucket == b,
                    onSelect = {
                        activeBucket = b
                        renderList()
                    }
                )
            }
        )

        val filtered = allEnquiries.filter { e ->
            val outcome = e.optString("outcome", "Open")
            val stage = e.optString("stage", "New")
            val bucketOk = when (activeBucket) {
                "All" -> true
                "Lost" -> outcome.equals("Lost", ignoreCase = true)
                else -> !outcome.equals("Lost", ignoreCase = true) && stage.equals(activeBucket, ignoreCase = true)
            }
            if (!bucketOk) return@filter false
            if (searchQuery.isBlank()) return@filter true

            val clientName = e.optString("clientName").ifBlank { e.optJSONObject("client")?.optString("name").orEmpty() }
            val phones = e.optJSONArray("clientPhones")?.toString().orEmpty()
            val code = e.optString("enquiryNumber")
            val cat = e.optString("categoryName")
            "$clientName $phones $code $cat".lowercase().contains(searchQuery)
        }

        val ctx = holder.root.context
        val cards = filtered.map { e ->
            val id = e.optString("id")
            val code = e.optString("enquiryNumber").ifBlank { "ENQ" }
            val clientName = e.optString("clientName").ifBlank {
                e.optJSONObject("client")?.optString("name").orEmpty().ifBlank { "Client" }
            }
            val phone = extractPrimaryPhone(e)
            val category = e.optString("categoryName").ifBlank { "Modular" }
            val salesperson = e.optString("salespersonName").takeIf { it.isNotBlank() && it != "null" } ?: "Unassigned"
            val outcome = e.optString("outcome", "Open")
            val stage = e.optString("stage", "New")
            val pillText = if (outcome.equals("Lost", ignoreCase = true)) "Lost" else stage
            val tone = when (pillText) {
                "Converted" -> ErpBadgeTone.GREEN
                "Lost" -> ErpBadgeTone.RED
                "Quoted" -> ErpBadgeTone.PURPLE
                "Qualified" -> ErpBadgeTone.BLUE
                else -> ErpBadgeTone.ORANGE
            }
            val oppVal = e.optDouble("opportunityValue", 0.0)
            val brief = e.optString("brief").takeIf { it.isNotBlank() && it != "null" }

            val actions = mutableListOf<ErpCardAction>()
            if (phone.isNotBlank()) {
                actions.add(ErpCardAction("Call") { ErpUiUtils.dialPhone(ctx, phone) })
                actions.add(ErpCardAction("WhatsApp") { ErpUiUtils.openWhatsApp(ctx, phone) })
            }
            actions.add(ErpCardAction("PDF", isPrimary = true) {
                scope.launch { ErpPdfHelper.generateEnquiryPdf(ctx, e, shareAfter = false) }
            })

            ErpCardModel(
                id = id,
                title = clientName,
                metaLine = "$code · $category · $salesperson",
                primaryPill = pillText,
                primaryPillTone = tone,
                secondaryBadge = e.optJSONObject("quote")?.optString("quotationNumber")?.takeIf { it.isNotBlank() && it != "null" },
                leftValue = if (oppVal > 0) ErpUiUtils.formatInr(oppVal) else "Value TBD",
                rightValue = ErpUiUtils.formatDateIst(e.optString("updatedAt")),
                bodyLine = brief,
                actions = actions,
                onCardClick = { openDetailSheet(e) }
            )
        }

        holder.showList(cards, "No enquiries found", "Tap + New to capture a project enquiry or adjust filters.")
    }

    private fun extractPrimaryPhone(e: JSONObject): String {
        val arr = e.optJSONArray("clientPhones") ?: e.optJSONObject("client")?.optJSONArray("phones")
        val first = arr?.optString(0).orEmpty()
        if (first.isNotBlank() && first != "null") return first
        return e.optString("rawPhone").takeIf { it != "null" }.orEmpty()
    }

    private fun openDetailSheet(enquiry: JSONObject) {
        val ctx = holder.root.context
        val id = enquiry.optString("id")
        val code = enquiry.optString("enquiryNumber").ifBlank { "ENQ" }
        val clientName = enquiry.optString("clientName").ifBlank {
            enquiry.optJSONObject("client")?.optString("name").orEmpty().ifBlank { "Client" }
        }
        val phone = extractPrimaryPhone(enquiry)
        val stage = enquiry.optString("stage", "New")
        val outcome = enquiry.optString("outcome", "Open")
        val isLost = outcome.equals("Lost", ignoreCase = true)
        val canEdit = host.session.hasPermission("enquiries.edit")
        val canDelete = host.session.hasPermission("enquiries.delete")
        val quoteObj = enquiry.optJSONObject("quote")

        val sheet = ErpSheetBuilder(ctx)
            .setHeader(code, clientName, "Stage: $stage · Outcome: $outcome")

        sheet.addSectionCard("Overview & Contact") { body ->
            sheet.addKeyValueRow(body, "Phone", phone.ifBlank { "-" })
            sheet.addKeyValueRow(body, "Category", enquiry.optString("categoryName").ifBlank { "-" })
            sheet.addKeyValueRow(body, "Salesperson", enquiry.optString("salespersonName").takeIf { it != "null" } ?: "Unassigned")
            val opp = enquiry.optDouble("opportunityValue", 0.0)
            sheet.addKeyValueRow(body, "Opportunity", if (opp > 0) ErpUiUtils.formatInr(opp) else "Not specified")
            val brief = enquiry.optString("brief").takeIf { it.isNotBlank() && it != "null" }
            if (brief != null) {
                sheet.addKeyValueRow(body, "Scope Brief", brief)
            }
            if (phone.isNotBlank()) {
                sheet.addActionButton(body, "Call Client", ErpBadgeTone.BLACK, outlined = true) {
                    ErpUiUtils.dialPhone(ctx, phone)
                }
                sheet.addActionButton(body, "Open WhatsApp", ErpBadgeTone.GREEN, outlined = true) {
                    ErpUiUtils.openWhatsApp(ctx, phone)
                }
            }
            sheet.addActionButton(body, "Export / Share Enquiry PDF", ErpBadgeTone.ORANGE, outlined = true) {
                scope.launch { ErpPdfHelper.generateEnquiryPdf(ctx, enquiry, shareAfter = true) }
            }
        }

        val items = enquiry.optJSONArray("items") ?: JSONArray()
        if (items.length() > 0) {
            sheet.addSectionCard("Requested Items (${items.length()})") { body ->
                for (i in 0 until items.length()) {
                    val it = items.optJSONObject(i) ?: continue
                    val pName = it.optString("productName").ifBlank { it.optString("name").ifBlank { "Item ${i + 1}" } }
                    val qty = it.optInt("quantity", 1)
                    sheet.addKeyValueRow(body, "Item ${i + 1}", "$pName (Qty $qty)")
                }
            }
        }

        val logs = enquiry.optJSONArray("logs") ?: JSONArray()
        sheet.addSectionCard("Communication Logs (${logs.length()})") { body ->
            if (logs.length() == 0) {
                val tv = TextView(ctx).apply {
                    text = "No communication logs recorded yet."
                    textSize = 12f
                    setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_text_muted))
                }
                body.addView(tv)
            } else {
                for (i in 0 until minOf(logs.length(), 6)) {
                    val log = logs.optJSONObject(i) ?: continue
                    sheet.addKeyValueRow(
                        body,
                        "${log.optString("mode")} · ${log.optString("date").take(10)}",
                        log.optString("description")
                    )
                }
            }
            if (canEdit) {
                val etDesc = sheet.addTextInput(body, "Log New Update", "", "Call or meeting summary...", minLines = 2)
                val spMode = sheet.addSpinner(body, "Mode", listOf("Phone", "WhatsApp", "Site Visit", "Email", "Showroom"))
                sheet.addActionButton(body, "Add Communication Log", ErpBadgeTone.BLACK) {
                    val desc = etDesc.text.toString().trim()
                    if (desc.isBlank()) {
                        Toast.makeText(ctx, "Enter communication details", Toast.LENGTH_SHORT).show()
                        return@addActionButton
                    }
                    scope.launch {
                        val payload = JSONObject()
                            .put("mode", spMode.selectedItem?.toString() ?: "Phone")
                            .put("description", desc)
                            .put("stage", stage)
                        ErpApiGateway.postJson("/api/enquiries/$id/logs", payload)
                            .onSuccess {
                                Toast.makeText(ctx, "Communication logged", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }
                            .onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                            }
                    }
                }
            }
        }

        if (canEdit) {
            sheet.addSectionCard("Stage & Actions") { body ->
                if (stage == "New" && !isLost) {
                    val etBrief = sheet.addTextInput(
                        body,
                        "Qualification Brief",
                        enquiry.optString("brief").takeIf { it != "null" }.orEmpty(),
                        "Scope, dimensions, budget & timeline...",
                        minLines = 2
                    )
                    sheet.addActionButton(body, "Qualify Enquiry", ErpBadgeTone.ORANGE) {
                        val briefText = etBrief.text.toString().trim()
                        if (briefText.isBlank()) {
                            Toast.makeText(ctx, "Brief is required to qualify", Toast.LENGTH_SHORT).show()
                            return@addActionButton
                        }
                        scope.launch {
                            ErpApiGateway.postJson(
                                "/api/enquiries/$id/qualification",
                                JSONObject().put("action", "qualify").put("brief", briefText)
                            ).onSuccess {
                                Toast.makeText(ctx, "Enquiry qualified", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }.onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                }

                if (stage == "Qualified" && quoteObj == null && host.session.hasPermission("quotations.edit")) {
                    sheet.addActionButton(body, "Create Draft Quotation", ErpBadgeTone.ORANGE) {
                        scope.launch {
                            ErpApiGateway.postJson("/api/quotations", JSONObject().put("enquiryId", id))
                                .onSuccess {
                                    Toast.makeText(ctx, "Quotation created", Toast.LENGTH_SHORT).show()
                                    sheet.dialog.dismiss()
                                    host.openModule(ErpModuleId.QUOTATIONS)
                                }
                                .onFailure { err ->
                                    Toast.makeText(ctx, err.message ?: "Could not create quote", Toast.LENGTH_SHORT).show()
                                }
                        }
                    }
                } else if (quoteObj != null) {
                    sheet.addActionButton(body, "Open Linked Quotation", ErpBadgeTone.BLACK, outlined = true) {
                        sheet.dialog.dismiss()
                        host.openModule(ErpModuleId.QUOTATIONS, quoteObj.optString("id"))
                    }
                }

                if (!isLost) {
                    val etNote = sheet.addTextInput(body, "Mark Lost Reason", "", "Reason if dropping this enquiry...")
                    sheet.addActionButton(body, "Mark as Lost", ErpBadgeTone.RED, outlined = true) {
                        scope.launch {
                            ErpApiGateway.postJson(
                                "/api/enquiries/$id/outcome",
                                JSONObject().put("outcome", "Lost").put("lostNote", etNote.text.toString().trim())
                            ).onSuccess {
                                Toast.makeText(ctx, "Marked Lost", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }.onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                } else {
                    sheet.addActionButton(body, "Reopen Enquiry", ErpBadgeTone.GREEN) {
                        scope.launch {
                            ErpApiGateway.postJson(
                                "/api/enquiries/$id/outcome",
                                JSONObject().put("outcome", "Open")
                            ).onSuccess {
                                Toast.makeText(ctx, "Enquiry reopened", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }.onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                }

                if (canDelete) {
                    sheet.addActionButton(body, "Delete Enquiry", ErpBadgeTone.RED) {
                        scope.launch {
                            ErpApiGateway.deleteJson("/api/enquiries/$id")
                                .onSuccess {
                                    Toast.makeText(ctx, "Enquiry deleted", Toast.LENGTH_SHORT).show()
                                    sheet.dialog.dismiss()
                                    onRefresh()
                                }
                                .onFailure { err ->
                                    Toast.makeText(ctx, err.message ?: "Cannot delete enquiry", Toast.LENGTH_SHORT).show()
                                }
                        }
                    }
                }
            }
        }

        sheet.show()
    }

    private fun showCreateEnquirySheet() {
        val ctx = holder.root.context
        scope.launch {
            holder.setLoading(true)
            try {
                if (categories.isEmpty() || clients.isEmpty()) {
                    coroutineScope {
                        val catDef = async { ErpApiGateway.getJson("/api/categories") }
                        val cliDef = async { ErpApiGateway.getJson("/api/clients?limit=60") }
                        catDef.await().onSuccess { obj ->
                            val arr = obj.optJSONArray("categories") ?: JSONArray()
                            categories = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                        }
                        cliDef.await().onSuccess { obj ->
                            val arr = obj.optJSONArray("clients") ?: JSONArray()
                            clients = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                        }
                    }
                }
            } finally {
                holder.setLoading(false)
            }

            val sheet = ErpSheetBuilder(ctx).setHeader("NEW ENQUIRY", "Capture Project Enquiry")
            sheet.addSectionCard("Client & Scope") { body ->
                val clientLabels = listOf("-- New Walk-In / Direct Client --") +
                    clients.map { "${it.optString("name")} (${it.optString("clientCode")})" }
                val spClient = sheet.addSpinner(body, "Select Existing Client (or New below)", clientLabels)
                val etNewName = sheet.addTextInput(body, "New Client Name (if New)", "", "Client or company name")
                val etNewPhone = sheet.addTextInput(body, "New Client Phone", "", "10-digit mobile", InputType.TYPE_CLASS_PHONE)

                val catLabels = if (categories.isNotEmpty()) categories.map { it.optString("name") } else listOf("General Modular")
                val spCategory = sheet.addSpinner(body, "Product Category", catLabels)
                val etValue = sheet.addTextInput(body, "Estimated Opportunity Value (INR)", "", "e.g. 250000", InputType.TYPE_CLASS_NUMBER)
                val etBrief = sheet.addTextInput(body, "Requirement Brief", "", "Scope, rooms, timelines...", minLines = 3)

                sheet.addActionButton(body, "Create Enquiry", ErpBadgeTone.ORANGE) {
                    val payload = JSONObject()
                    val selectedIdx = spClient.selectedItemPosition
                    if (selectedIdx > 0 && selectedIdx - 1 < clients.size) {
                        payload.put("clientId", clients[selectedIdx - 1].optString("id"))
                    } else {
                        val cName = etNewName.text.toString().trim()
                        val cPhone = etNewPhone.text.toString().trim()
                        if (cName.isBlank()) {
                            Toast.makeText(ctx, "Select an existing client or enter a new client name", Toast.LENGTH_SHORT).show()
                            return@addActionButton
                        }
                        payload.put("clientName", cName)
                        payload.put("clientPhone", cPhone)
                        payload.put("clientCountry", "IN")
                        payload.put("clientType", "Individual")
                        payload.put("businessMode", "B2C")
                    }

                    val catIdx = spCategory.selectedItemPosition
                    if (catIdx in categories.indices) {
                        payload.put("categoryId", categories[catIdx].optString("id"))
                    }
                    payload.put("opportunityValue", etValue.text.toString().toDoubleOrNull() ?: 0.0)
                    payload.put("brief", etBrief.text.toString().trim())

                    scope.launch {
                        ErpApiGateway.postJson("/api/enquiries", payload)
                            .onSuccess { res ->
                                Toast.makeText(ctx, "Created ${res.optString("enquiryNumber").ifBlank { "Enquiry" }}", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }
                            .onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Failed to create enquiry", Toast.LENGTH_SHORT).show()
                            }
                    }
                }
            }
            sheet.show()
        }
    }
}
