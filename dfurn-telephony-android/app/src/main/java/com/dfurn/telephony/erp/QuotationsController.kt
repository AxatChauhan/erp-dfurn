package com.dfurn.telephony.erp

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.lifecycle.LifecycleCoroutineScope
import com.dfurn.telephony.R
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class QuotationsController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.QUOTATIONS
    private lateinit var holder: ErpModuleShellHolder

    private var quotations: List<JSONObject> = emptyList()
    private var kpisObj: JSONObject = JSONObject()
    private var activeBucket: String = "All"
    private var searchQuery: String = ""
    private var pendingDeepLinkId: String? = null

    private val buckets = listOf("All", "Draft", "To Approve", "Approved", "Sent", "Won", "Lost")

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        val canEdit = host.session.hasPermission("quotations.edit")
        holder.configureHeader(
            title = "Quotations",
            subtitle = "Approvals, GST totals & native PDF",
            primaryActionLabel = if (canEdit) "+ New Quote" else null,
            onPrimaryAction = if (canEdit) { { showCreateQuoteSheet() } } else null,
            onRefresh = { onRefresh() }
        )
        holder.enableSearch("Search quote code or client...") { q ->
            searchQuery = q.trim().lowercase()
            renderList()
        }
        return view
    }

    override fun onShow(deepLinkEntityId: String?) {
        pendingDeepLinkId = deepLinkEntityId
        host.updateHeaderStatus("${host.session.role} · Quotations")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                ErpApiGateway.getJson("/api/quotations")
                    .onSuccess { obj ->
                        val arr = obj.optJSONArray("quotations") ?: JSONArray()
                        quotations = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                        kpisObj = obj.optJSONObject("kpis") ?: JSONObject()
                        renderList()

                        val targetId = pendingDeepLinkId
                        if (!targetId.isNullOrBlank()) {
                            pendingDeepLinkId = null
                            val match = quotations.firstOrNull {
                                it.optString("id") == targetId ||
                                    it.optString("quotationNumber") == targetId ||
                                    it.optString("code") == targetId
                            }
                            if (match != null) openDetailSheet(match)
                        }
                    }
                    .onFailure { err ->
                        holder.showError(err.message ?: "Failed to load quotations")
                    }
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderList() {
        val total = kpisObj.optInt("total", quotations.size)
        val pipeline = ErpUiUtils.formatInr(kpisObj.optDouble("pipelineValue", 0.0))
        val won = kpisObj.optInt("wonCount", 0)
        val overdue = kpisObj.optInt("overdueCount", 0)

        holder.setKpis(
            listOf(
                ErpKpiSpec("total", "Total", total.toString()),
                ErpKpiSpec("pipe", "Pipeline", pipeline, accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("won", "Won", won.toString(), accentColorRes = R.color.dfurn_green),
                ErpKpiSpec("overdue", "Follow-Up Due", overdue.toString(), accentColorRes = R.color.dfurn_red)
            )
        )

        holder.setChips(
            buckets.map { b ->
                ErpChipSpec(b, b, activeBucket == b) {
                    activeBucket = b
                    renderList()
                }
            }
        )

        val filtered = quotations.filter { q ->
            val st = q.optString("effectiveStatus").ifBlank { q.optString("status") }
            val matchBucket = when (activeBucket) {
                "All" -> true
                "Draft" -> st == "Draft"
                "To Approve" -> st == "Verification Required" || st == "Admin Approval Required"
                "Approved" -> st == "Approved"
                "Sent" -> st == "Sent" || st == "Followup Needed"
                "Won" -> st == "Converted"
                "Lost" -> st == "Not Approved" || st == "Not Converted"
                else -> true
            }
            if (!matchBucket) return@filter false
            if (searchQuery.isBlank()) return@filter true
            val code = q.optString("displayCode").ifBlank { q.optString("quotationNumber") }
            val client = q.optString("clientName").ifBlank { q.optJSONObject("client")?.optString("name").orEmpty() }
            "$code $client $st".lowercase().contains(searchQuery)
        }

        val ctx = holder.root.context
        val cards = filtered.map { q ->
            val id = q.optString("id")
            val code = q.optString("displayCode").ifBlank { q.optString("quotationNumber").ifBlank { "Draft" } }
            val client = q.optString("clientName").ifBlank { "Client" }
            val phone = q.optString("clientPhone").takeIf { it != "null" }.orEmpty()
            val status = q.optString("effectiveStatus").ifBlank { q.optString("status") }
            val version = q.optString("versionLabel").ifBlank { "v1" }
            val rep = q.optString("salespersonName").takeIf { it.isNotBlank() && it != "null" } ?: "Unassigned"
            val grandTotal = q.optDouble("totalAmount", 0.0)

            val tone = when (status) {
                "Converted", "Approved" -> ErpBadgeTone.GREEN
                "Not Approved", "Not Converted", "Followup Needed" -> ErpBadgeTone.RED
                "Admin Approval Required", "Verification Required" -> ErpBadgeTone.ORANGE
                "Sent" -> ErpBadgeTone.BLUE
                else -> ErpBadgeTone.NEUTRAL
            }

            val actions = mutableListOf<ErpCardAction>()
            if (phone.isNotBlank()) {
                actions.add(ErpCardAction("WhatsApp") {
                    ErpUiUtils.openWhatsApp(ctx, phone, "Hello $client, sharing D'furn Quotation $code.")
                })
            }
            actions.add(ErpCardAction("PDF", isPrimary = true) {
                scope.launch { ErpPdfHelper.generateQuotationPdf(ctx, q, shareAfter = false) }
            })

            ErpCardModel(
                id = id,
                title = client,
                metaLine = "$code · $version · $rep",
                primaryPill = status,
                primaryPillTone = tone,
                secondaryBadge = q.optString("enquiryCode").takeIf { it.isNotBlank() && it != "null" },
                leftValue = ErpUiUtils.formatInr(grandTotal),
                rightValue = ErpUiUtils.formatDateIst(q.optString("updatedAt")),
                actions = actions,
                onCardClick = { openDetailSheet(q) }
            )
        }

        holder.showList(cards, "No quotations found", "Tap + New Quote or adjust status filter.")
    }

    private fun openDetailSheet(q: JSONObject) {
        val ctx = holder.root.context
        val id = q.optString("id")
        val code = q.optString("displayCode").ifBlank { q.optString("quotationNumber").ifBlank { "Draft" } }
        val client = q.optString("clientName").ifBlank { "Client" }
        val phone = q.optString("clientPhone").takeIf { it != "null" }.orEmpty()
        val status = q.optString("status")
        val effectiveStatus = q.optString("effectiveStatus").ifBlank { status }
        val isSuperAdmin = host.session.role.equals("SUPER_ADMIN", ignoreCase = true)
        val canEdit = host.session.hasPermission("quotations.edit")
        val canVerify = host.session.canAny("quotations.verify", "quotations.approve") || isSuperAdmin

        val latestVer = q.optJSONObject("latestVersion")
            ?: q.optJSONArray("versions")?.optJSONObject(0)
            ?: JSONObject()
        val items = latestVer.optJSONArray("items") ?: JSONArray()

        val sheet = ErpSheetBuilder(ctx)
            .setHeader(code, client, "Status: $effectiveStatus · ${q.optString("versionLabel").ifBlank { "v1" }}")

        sheet.addSectionCard("Financial Summary") { body ->
            sheet.addKeyValueRow(body, "Gross Subtotal", ErpUiUtils.formatInr(latestVer.optDouble("grossTotal", q.optDouble("totalAmount", 0.0))))
            val disc = latestVer.optDouble("overallDiscountAmount", 0.0)
            if (disc > 0) sheet.addKeyValueRow(body, "Discount", "-${ErpUiUtils.formatInr(disc)}")
            val charges = latestVer.optDouble("additionalChargesTotal", 0.0)
            if (charges > 0) sheet.addKeyValueRow(body, "Additional Charges", ErpUiUtils.formatInr(charges))
            sheet.addKeyValueRow(body, "GST", ErpUiUtils.formatInr(latestVer.optDouble("gstAmount", 0.0)))
            sheet.addKeyValueRow(body, "Grand Total", ErpUiUtils.formatInr(latestVer.optDouble("grandTotal", q.optDouble("totalAmount", 0.0))))
            sheet.addActionButton(body, "Download Native Quote PDF", ErpBadgeTone.ORANGE, outlined = true) {
                scope.launch { ErpPdfHelper.generateQuotationPdf(ctx, buildPdfObject(q, latestVer), shareAfter = false) }
            }
            sheet.addActionButton(body, "Share Quote PDF", ErpBadgeTone.BLACK, outlined = true) {
                scope.launch { ErpPdfHelper.generateQuotationPdf(ctx, buildPdfObject(q, latestVer), shareAfter = true) }
            }
            if (phone.isNotBlank()) {
                sheet.addActionButton(body, "WhatsApp Client", ErpBadgeTone.GREEN, outlined = true) {
                    ErpUiUtils.openWhatsApp(ctx, phone, "Hello $client, please find D'furn Quotation $code.")
                }
            }
        }

        if (items.length() > 0) {
            sheet.addSectionCard("Line Items (${items.length()})") { body ->
                for (i in 0 until minOf(items.length(), 15)) {
                    val it = items.optJSONObject(i) ?: continue
                    val name = it.optString("productName").ifBlank { it.optString("customName").ifBlank { "Item ${i + 1}" } }
                    val l = it.optDouble("length", 0.0).toInt()
                    val b = it.optDouble("width", it.optDouble("breadth", 0.0)).toInt()
                    val h = it.optDouble("height", 0.0).toInt()
                    val qty = it.optInt("quantity", 1)
                    val amt = it.optDouble("totalPrice", 0.0)
                    val dim = if (l > 0 || b > 0 || h > 0) " ($l x $b x $h mm)" else ""
                    sheet.addKeyValueRow(body, "${name.take(28)}$dim", "Qty $qty · ${ErpUiUtils.formatInr(amt)}")
                }
            }
        }

        sheet.addSectionCard("Workflow & Approvals") { body ->
            if (status == "Draft" && canEdit) {
                sheet.addActionButton(body, "Submit for Verification", ErpBadgeTone.ORANGE) {
                    runQuoteAction(id, "SUBMIT_FOR_VERIFICATION", sheet = sheet)
                }
            }
            if (status == "Verification Required" && canVerify) {
                sheet.addActionButton(body, "Verify Quote", ErpBadgeTone.ORANGE) {
                    runQuoteAction(id, "VERIFY", sheet = sheet)
                }
            }
            if (status == "Admin Approval Required" && isSuperAdmin) {
                sheet.addActionButton(body, "Approve Quotation (Super Admin)", ErpBadgeTone.GREEN) {
                    runQuoteAction(id, "APPROVE", sheet = sheet)
                }
                sheet.addActionButton(body, "Reject Approval", ErpBadgeTone.RED, outlined = true) {
                    runQuoteAction(id, "REJECT_APPROVAL", sheet = sheet)
                }
            }
            if (status == "Approved" && canEdit) {
                sheet.addActionButton(body, "Mark Sent to Client", ErpBadgeTone.BLACK) {
                    runQuoteAction(id, "MARK_SENT", sheet = sheet)
                }
            }
            if (status == "Sent" && canEdit) {
                val etFollow = sheet.addTextInput(body, "Follow-up Summary", "", "Client feedback or call outcome...")
                sheet.addActionButton(body, "Log Follow-Up", ErpBadgeTone.BLACK, outlined = true) {
                    val desc = etFollow.text.toString().trim()
                    if (desc.isBlank()) {
                        Toast.makeText(ctx, "Enter follow-up summary", Toast.LENGTH_SHORT).show()
                        return@addActionButton
                    }
                    runQuoteAction(
                        id,
                        "LOG_FOLLOWUP",
                        JSONObject().put("description", desc).put("mode", "Phone"),
                        sheet = sheet
                    )
                }
                sheet.addActionButton(body, "Mark Won (Client Approved)", ErpBadgeTone.GREEN) {
                    runQuoteAction(id, "CONVERT", sheet = sheet)
                }
                sheet.addActionButton(body, "Mark Client Declined", ErpBadgeTone.RED, outlined = true) {
                    runQuoteAction(id, "REJECT_CLIENT", JSONObject().put("reason", "Client declined"), sheet = sheet)
                }
            }
            if (status == "Converted" && host.session.canAny("jobOrders.edit", "quotations.edit")) {
                sheet.addActionButton(body, "Create Production Job Order", ErpBadgeTone.ORANGE) {
                    scope.launch {
                        ErpApiGateway.postJson("/api/job-orders", JSONObject().put("quotationId", id))
                            .onSuccess { res ->
                                val jn = res.optJSONObject("jobOrder")?.optString("jobNumber").orEmpty()
                                Toast.makeText(ctx, "Job Order $jn created", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                host.openModule(ErpModuleId.JOB_ORDERS)
                            }
                            .onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Could not create job order", Toast.LENGTH_SHORT).show()
                            }
                    }
                }
            }
        }

        sheet.show()
    }

    private fun buildPdfObject(q: JSONObject, latestVer: JSONObject): JSONObject {
        return JSONObject(q.toString()).apply {
            put("items", latestVer.optJSONArray("items") ?: JSONArray())
            put("subtotal", latestVer.optDouble("grossTotal", q.optDouble("totalAmount", 0.0)))
            put("taxAmount", latestVer.optDouble("gstAmount", 0.0))
            put("totalAmount", latestVer.optDouble("grandTotal", q.optDouble("totalAmount", 0.0)))
        }
    }

    private fun runQuoteAction(
        id: String,
        action: String,
        extra: JSONObject = JSONObject(),
        sheet: ErpSheetBuilder
    ) {
        val ctx = holder.root.context
        scope.launch {
            val payload = JSONObject(extra.toString()).put("action", action)
            ErpApiGateway.postJson("/api/quotations/$id/action", payload)
                .onSuccess { res ->
                    Toast.makeText(ctx, "Status: ${res.optString("status").ifBlank { action }}", Toast.LENGTH_SHORT).show()
                    sheet.dialog.dismiss()
                    onRefresh()
                }
                .onFailure { err ->
                    Toast.makeText(ctx, err.message ?: "Action failed", Toast.LENGTH_LONG).show()
                }
        }
    }

    private fun showCreateQuoteSheet() {
        val ctx = holder.root.context
        scope.launch {
            holder.setLoading(true)
            val qualifiedEnquiries = mutableListOf<JSONObject>()
            try {
                ErpApiGateway.getJson("/api/enquiries?status=Qualified")
                    .onSuccess { obj ->
                        val arr = obj.optJSONArray("enquiries") ?: JSONArray()
                        for (i in 0 until arr.length()) {
                            val e = arr.optJSONObject(i) ?: continue
                            if (e.optJSONObject("quote") == null) qualifiedEnquiries.add(e)
                        }
                    }
            } finally {
                holder.setLoading(false)
            }

            if (qualifiedEnquiries.isEmpty()) {
                Toast.makeText(ctx, "No qualified enquiries waiting for quotation.", Toast.LENGTH_LONG).show()
                return@launch
            }

            val sheet = ErpSheetBuilder(ctx).setHeader("NEW QUOTATION", "Create From Qualified Enquiry")
            sheet.addSectionCard("Select Enquiry") { body ->
                val labels = qualifiedEnquiries.map {
                    "${it.optString("enquiryNumber")} · ${it.optString("clientName")}"
                }
                val sp = sheet.addSpinner(body, "Qualified Enquiry", labels)
                sheet.addActionButton(body, "Create Draft Quotation", ErpBadgeTone.ORANGE) {
                    val idx = sp.selectedItemPosition
                    if (idx !in qualifiedEnquiries.indices) return@addActionButton
                    val enqId = qualifiedEnquiries[idx].optString("id")
                    scope.launch {
                        ErpApiGateway.postJson("/api/quotations", JSONObject().put("enquiryId", enqId))
                            .onSuccess {
                                Toast.makeText(ctx, "Draft quotation created", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }
                            .onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                            }
                    }
                }
            }
            sheet.show()
        }
    }
}
