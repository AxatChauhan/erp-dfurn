package com.dfurn.telephony.erp

import android.text.InputType
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.lifecycle.LifecycleCoroutineScope
import com.dfurn.telephony.R
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class JobOrdersController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.JOB_ORDERS
    private lateinit var holder: ErpModuleShellHolder

    private var jobs: List<JSONObject> = emptyList()
    private var clients: List<JSONObject> = emptyList()
    private var wonQuotes: List<JSONObject> = emptyList()
    private var activeStatus: String = "All"
    private var searchQuery: String = ""
    private var pendingDeepLinkId: String? = null

    private val statuses = listOf("All", "Planned", "In Progress", "On Hold", "Completed")

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        val canEdit = host.session.canAny("jobOrders.edit", "d2c.orders")
        holder.configureHeader(
            title = "Job Orders",
            subtitle = "BOM, procurement & factory floor execution",
            primaryActionLabel = if (canEdit) "+ New Job" else null,
            onPrimaryAction = if (canEdit) { { showCreateJobSheet() } } else null,
            onRefresh = { onRefresh() }
        )
        holder.enableSearch("Search job number, client, quote code...") { q ->
            searchQuery = q.trim().lowercase()
            renderList()
        }
        return view
    }

    override fun onShow(deepLinkEntityId: String?) {
        pendingDeepLinkId = deepLinkEntityId
        host.updateHeaderStatus("${host.session.role} · Job Orders")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                ErpApiGateway.getJson("/api/job-orders")
                    .onSuccess { obj ->
                        jobs = obj.optJSONArray("jobOrders").toObjList()
                        clients = obj.optJSONArray("clients").toObjList()
                        wonQuotes = obj.optJSONArray("wonQuotes").toObjList()
                        renderList()

                        val targetId = pendingDeepLinkId
                        if (!targetId.isNullOrBlank()) {
                            pendingDeepLinkId = null
                            val match = jobs.firstOrNull {
                                it.optString("id") == targetId || it.optString("jobNumber") == targetId
                            }
                            if (match != null) openDetailSheet(match)
                        }
                    }
                    .onFailure { err ->
                        holder.showError(err.message ?: "Failed to load job orders")
                    }
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderList() {
        val planned = jobs.count { it.optString("status") == "Planned" }
        val inProg = jobs.count { it.optString("status") == "In Progress" }
        val completed = jobs.count { it.optString("status") == "Completed" }

        holder.setKpis(
            listOf(
                ErpKpiSpec("tot", "Total", jobs.size.toString()),
                ErpKpiSpec("plan", "Planned", planned.toString()),
                ErpKpiSpec("prog", "In Progress", inProg.toString(), accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("done", "Completed", completed.toString(), accentColorRes = R.color.dfurn_green)
            )
        )

        holder.setChips(
            statuses.map { st ->
                ErpChipSpec(st, st, activeStatus == st) {
                    activeStatus = st
                    renderList()
                }
            }
        )

        val filtered = jobs.filter { j ->
            if (activeStatus != "All" && !j.optString("status").equals(activeStatus, ignoreCase = true)) {
                return@filter false
            }
            if (searchQuery.isBlank()) return@filter true
            val client = j.optJSONObject("client")?.optString("name").orEmpty()
            val qCode = j.optString("quotationCode")
            "${j.optString("jobNumber")} $client $qCode ${j.optString("productionStatus")}".lowercase().contains(searchQuery)
        }

        val canEdit = host.session.canAny("jobOrders.edit", "d2c.orders")
        val cards = filtered.map { j ->
            val id = j.optString("id")
            val jobNo = j.optString("jobNumber")
            val client = j.optJSONObject("client")?.optString("name")?.ifBlank { "Client" } ?: "Client"
            val status = j.optString("status").ifBlank { "Planned" }
            val prod = j.optString("productionStatus").ifBlank { "Pending" }
            val bom = j.optString("bomStatus").ifBlank { "Pending" }
            val proc = j.optString("procurementStatus").ifBlank { "Pending" }
            val tone = when (status) {
                "Completed" -> ErpBadgeTone.GREEN
                "On Hold", "Cancelled" -> ErpBadgeTone.RED
                "In Progress" -> ErpBadgeTone.ORANGE
                else -> ErpBadgeTone.BLUE
            }

            val actions = if (canEdit) {
                listOf(ErpCardAction("Update Stage", isPrimary = true) { openDetailSheet(j) })
            } else emptyList()

            ErpCardModel(
                id = id,
                title = client,
                metaLine = "$jobNo · Floor: $prod",
                primaryPill = status,
                primaryPillTone = tone,
                secondaryBadge = j.optJSONObject("quotation")?.optString("quotationNumber")?.takeIf { it.isNotBlank() && it != "null" },
                leftValue = ErpUiUtils.formatInr(j.optDouble("grandTotal", 0.0)),
                rightValue = "BOM $bom · Proc $proc",
                actions = actions,
                onCardClick = { openDetailSheet(j) }
            )
        }

        holder.showList(cards, "No job orders found", "Create a job order from a won quote or adjust filters.")
    }

    private fun openDetailSheet(job: JSONObject) {
        val ctx = holder.root.context
        val id = job.optString("id")
        val jobNo = job.optString("jobNumber")
        val client = job.optJSONObject("client")?.optString("name").orEmpty().ifBlank { "Client" }
        val status = job.optString("status", "Planned")
        val prod = job.optString("productionStatus", "Pending")
        val bom = job.optString("bomStatus", "Pending")
        val proc = job.optString("procurementStatus", "Pending")
        val canEdit = host.session.canAny("jobOrders.edit", "d2c.orders")

        val sheet = ErpSheetBuilder(ctx)
            .setHeader(jobNo, client, "Value: ${ErpUiUtils.formatInr(job.optDouble("grandTotal", 0.0))}")

        sheet.addSectionCard("Production Overview") { body ->
            sheet.addKeyValueRow(body, "Overall Status", status)
            sheet.addKeyValueRow(body, "Production Stage", prod)
            sheet.addKeyValueRow(body, "BOM Status", bom)
            sheet.addKeyValueRow(body, "Procurement", proc)
            val quoteNo = job.optJSONObject("quotation")?.optString("quotationNumber")?.takeIf { it.isNotBlank() && it != "null" }
            if (quoteNo != null) sheet.addKeyValueRow(body, "Source Quote", quoteNo)
        }

        if (canEdit) {
            sheet.addSectionCard("Update Factory Stages") { body ->
                val spStatus = sheet.addSpinner(body, "Job Status", listOf("Planned", "In Progress", "On Hold", "Completed", "Cancelled"), status)
                val spProd = sheet.addSpinner(body, "Floor Production", listOf("Pending", "Planned", "In Production", "Ready for Dispatch", "Out for Delivery", "Completed"), prod)
                val spBom = sheet.addSpinner(body, "BOM Status", listOf("Pending", "In Progress", "Completed"), bom)
                val spProc = sheet.addSpinner(body, "Procurement", listOf("Pending", "In Progress", "Completed"), proc)

                sheet.addActionButton(body, "Save Stage Updates", ErpBadgeTone.BLACK) {
                    val payload = JSONObject()
                        .put("status", spStatus.selectedItem?.toString() ?: status)
                        .put("productionStatus", spProd.selectedItem?.toString() ?: prod)
                        .put("bomStatus", spBom.selectedItem?.toString() ?: bom)
                        .put("procurementStatus", spProc.selectedItem?.toString() ?: proc)
                    scope.launch {
                        ErpApiGateway.patchJson("/api/job-orders/$id", payload)
                            .onSuccess {
                                Toast.makeText(ctx, "Updated $jobNo", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }
                            .onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Update failed", Toast.LENGTH_SHORT).show()
                            }
                    }
                }

                if (status != "Completed") {
                    sheet.addActionButton(body, "Complete Job & Post FG Inward", ErpBadgeTone.GREEN) {
                        scope.launch {
                            ErpApiGateway.postJson(
                                "/api/d2c-admin/job-orders/$id/complete",
                                JSONObject().put("postFgInward", true)
                            ).onSuccess {
                                Toast.makeText(ctx, "Completed $jobNo & posted FG stock", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }.onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                }
            }
        }
        sheet.show()
    }

    private fun showCreateJobSheet() {
        val ctx = holder.root.context
        val sheet = ErpSheetBuilder(ctx).setHeader("NEW JOB ORDER", "Launch Production Job")
        sheet.addSectionCard("Source & Client") { body ->
            val quoteLabels = listOf("-- Direct Client Job (No Quote) --") +
                wonQuotes.map { "${it.optString("quotationNumber").ifBlank { it.optString("code") }} · ${it.optJSONObject("client")?.optString("name")}" }
            val spQuote = sheet.addSpinner(body, "Approved / Won Quotation", quoteLabels)

            val clientLabels = clients.map { "${it.optString("name")} (${it.optString("clientCode")})" }
            val spClient = sheet.addSpinner(body, "Client (if Direct Job)", clientLabels.ifEmpty { listOf("No clients") })
            val etTotal = sheet.addTextInput(body, "Order Value (INR, if Direct)", "", "e.g. 180000", InputType.TYPE_CLASS_NUMBER)

            sheet.addActionButton(body, "Create Job Order", ErpBadgeTone.ORANGE) {
                val payload = JSONObject()
                val qIdx = spQuote.selectedItemPosition
                if (qIdx > 0 && qIdx - 1 < wonQuotes.size) {
                    payload.put("quotationId", wonQuotes[qIdx - 1].optString("id"))
                } else {
                    val cIdx = spClient.selectedItemPosition
                    if (cIdx !in clients.indices) {
                        Toast.makeText(ctx, "Select a client or quotation", Toast.LENGTH_SHORT).show()
                        return@addActionButton
                    }
                    payload.put("clientId", clients[cIdx].optString("id"))
                    payload.put("grandTotal", etTotal.text.toString().toDoubleOrNull() ?: 0.0)
                }

                scope.launch {
                    ErpApiGateway.postJson("/api/job-orders", payload)
                        .onSuccess { res ->
                            val jn = res.optJSONObject("jobOrder")?.optString("jobNumber").orEmpty()
                            Toast.makeText(ctx, "Created $jn", Toast.LENGTH_SHORT).show()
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

    private fun JSONArray?.toObjList(): List<JSONObject> {
        if (this == null) return emptyList()
        return (0 until length()).mapNotNull { optJSONObject(it) }
    }
}
