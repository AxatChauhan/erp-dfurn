package com.dfurn.telephony.erp

import android.text.InputType
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.lifecycle.LifecycleCoroutineScope
import com.dfurn.telephony.R
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class InventoryController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.INVENTORY
    private lateinit var holder: ErpModuleShellHolder

    private var rawRows: List<JSONObject> = emptyList()
    private var checksRows: List<JSONObject> = emptyList()
    private var fgRows: List<JSONObject> = emptyList()
    private var activeTab: String = "raw"
    private var searchQuery: String = ""

    private fun canViewRaw() = host.session.hasPermission("inventory.view")
    private fun canEditRaw() = host.session.hasPermission("inventory.edit") || host.session.role.equals("SUPER_ADMIN", ignoreCase = true)
    private fun canViewFg() = host.session.canAny("d2c.view", "d2c.inventory")
    private fun canEditFg() = host.session.hasPermission("d2c.inventory") || host.session.role.equals("SUPER_ADMIN", ignoreCase = true)

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        if (!canViewRaw() && canViewFg()) activeTab = "fg"
        updateHeader()
        holder.enableSearch("Search SKU, material code, name, category...") { q ->
            searchQuery = q.trim().lowercase()
            renderTab()
        }
        return view
    }

    private fun updateHeader() {
        val actionLabel = when {
            activeTab == "raw" && canEditRaw() -> "+ Raw Material"
            activeTab == "fg" && canEditFg() -> "+ FG Inward"
            else -> null
        }
        holder.configureHeader(
            title = "Inventory",
            subtitle = "Raw materials, finished goods & BOM checks",
            primaryActionLabel = actionLabel,
            onPrimaryAction = when {
                activeTab == "raw" && canEditRaw() -> { { showCreateRawSheet() } }
                activeTab == "fg" && canEditFg() -> { { showAdjustFgSheet(null) } }
                else -> null
            },
            onRefresh = { onRefresh() }
        )
    }

    override fun onShow(deepLinkEntityId: String?) {
        host.updateHeaderStatus("${host.session.role} · Inventory")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                coroutineScope {
                    val rawDef = if (canViewRaw()) async { ErpApiGateway.getJson("/api/inventory/raw-materials") } else null
                    val fgDef = if (canViewFg()) async { ErpApiGateway.getJson("/api/d2c-admin/inventory") } else null

                    rawDef?.await()?.onSuccess { obj ->
                        rawRows = obj.optJSONArray("rows").toObjList()
                        checksRows = obj.optJSONArray("recentChecks").toObjList()
                    }
                    fgDef?.await()?.onSuccess { obj ->
                        fgRows = obj.optJSONArray("rows").toObjList()
                    }
                }
                renderTab()
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderTab() {
        updateHeader()
        val segs = mutableListOf<ErpSegmentSpec>()
        if (canViewRaw()) {
            segs.add(ErpSegmentSpec("raw", "Raw (${rawRows.size})", false, activeTab == "raw") {
                activeTab = "raw"; renderTab()
            })
        }
        if (canViewFg()) {
            segs.add(ErpSegmentSpec("fg", "FG (${fgRows.size})", false, activeTab == "fg") {
                activeTab = "fg"; renderTab()
            })
        }
        if (canViewRaw()) {
            segs.add(ErpSegmentSpec("alerts", "BOM (${checksRows.size})", true, activeTab == "alerts") {
                activeTab = "alerts"; renderTab()
            })
        }
        if (segs.none { it.id == activeTab } && segs.isNotEmpty()) {
            activeTab = segs.first().id
        }
        holder.setSegments(segs)

        val lowRaw = rawRows.count {
            val avail = it.optDouble("availableQty", it.optDouble("currentStock", 0.0))
            val reorder = it.optDouble("reorderLevel", 0.0)
            reorder > 0 && avail <= reorder
        }
        holder.setKpis(
            listOf(
                ErpKpiSpec("raw", "Raw Items", rawRows.size.toString()),
                ErpKpiSpec("low", "Low Stock", lowRaw.toString(), accentColorRes = if (lowRaw > 0) R.color.dfurn_red else R.color.dfurn_green),
                ErpKpiSpec("fg", "FG SKUs", fgRows.size.toString(), accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("bom", "BOM Checks", checksRows.size.toString())
            )
        )
        holder.setChips(emptyList())

        when (activeTab) {
            "fg" -> renderFg()
            "alerts" -> renderChecks()
            else -> renderRaw()
        }
    }

    private fun renderRaw() {
        val filtered = rawRows.filter { r ->
            searchQuery.isBlank() ||
                "${r.optString("code")} ${r.optString("name")} ${r.optString("category")}".lowercase().contains(searchQuery)
        }
        val canEdit = canEditRaw()
        val cards = filtered.map { r ->
            val id = r.optString("id")
            val code = r.optString("code")
            val name = r.optString("name")
            val uom = r.optString("uom").ifBlank { "Units" }
            val current = r.optDouble("currentStock", 0.0)
            val reserved = r.optDouble("reservedQty", 0.0)
            val avail = r.optDouble("availableQty", current - reserved)
            val reorder = r.optDouble("reorderLevel", 0.0)
            val isLow = reorder > 0 && avail <= reorder

            ErpCardModel(
                id = id,
                title = name,
                metaLine = "$code · ${r.optString("category")} · Reorder @ ${trimNum(reorder)} $uom",
                primaryPill = if (isLow) "LOW STOCK" else "OK",
                primaryPillTone = if (isLow) ErpBadgeTone.RED else ErpBadgeTone.GREEN,
                leftValue = "Avail: ${trimNum(avail)} $uom",
                rightValue = "On Hand ${trimNum(current)} · Res ${trimNum(reserved)}",
                actions = if (canEdit) listOf(ErpCardAction("Post Ledger", isPrimary = true) { showRawLedgerSheet(r) }) else emptyList(),
                onCardClick = { if (canEdit) showRawLedgerSheet(r) }
            )
        }
        holder.showList(cards, "No raw materials", "Tap + Raw Material to add stock items.")
    }

    private fun renderFg() {
        val filtered = fgRows.filter { r ->
            searchQuery.isBlank() ||
                "${r.optString("title")} ${r.optString("sku")} ${r.optString("shadeName")}".lowercase().contains(searchQuery)
        }
        val canEdit = canEditFg()
        val cards = filtered.map { r ->
            val sku = r.optString("sku")
            val title = r.optString("title").ifBlank { sku }
            val shade = r.optString("shadeName").ifBlank { r.optString("shadeCode") }
            val avail = r.optDouble("availableQty", r.optDouble("onHandQty", 0.0))
            val onHand = r.optDouble("onHandQty", 0.0)
            ErpCardModel(
                id = sku,
                title = title,
                metaLine = "$sku · ${r.optString("sizeLabel")} · $shade",
                primaryPill = "${trimNum(avail)} Avail",
                primaryPillTone = if (avail <= 0) ErpBadgeTone.RED else ErpBadgeTone.BLACK,
                leftValue = "On Hand: ${trimNum(onHand)}",
                rightValue = "Reserved: ${trimNum(r.optDouble("reservedQty", 0.0))}",
                actions = if (canEdit) listOf(ErpCardAction("Adjust Stock", isPrimary = true) { showAdjustFgSheet(sku) }) else emptyList(),
                onCardClick = { if (canEdit) showAdjustFgSheet(sku) }
            )
        }
        holder.showList(cards, "No finished goods SKUs", "Tap + FG Inward to add finished goods stock.")
    }

    private fun renderChecks() {
        val cards = checksRows.filter {
            searchQuery.isBlank() || it.toString().lowercase().contains(searchQuery)
        }.map { c ->
            val status = c.optString("status", "SUFFICIENT")
            val isShort = status.equals("SHORT", ignoreCase = true) || status.equals("SHORTAGE", ignoreCase = true)
            ErpCardModel(
                id = c.optString("id"),
                title = c.optString("orderId").ifBlank { c.optString("jobNumber").ifBlank { "Material Check" } },
                metaLine = ErpUiUtils.formatDateIst(c.optString("createdAt")),
                primaryPill = status,
                primaryPillTone = if (isShort) ErpBadgeTone.RED else ErpBadgeTone.GREEN,
                leftValue = c.optString("summary").takeIf { it.isNotBlank() && it != "null" } ?: "Checked",
                rightValue = "",
                onCardClick = {}
            )
        }
        holder.showList(cards, "No BOM checks logged", "Material reservation checks appear automatically with orders.")
    }

    private fun showRawLedgerSheet(mat: JSONObject) {
        val ctx = holder.root.context
        val id = mat.optString("id")
        val sheet = ErpSheetBuilder(ctx).setHeader(mat.optString("code"), mat.optString("name"), "Post Raw Material Ledger")
        sheet.addSectionCard("Stock Transaction") { body ->
            sheet.addKeyValueRow(body, "Current Stock", "${trimNum(mat.optDouble("currentStock", 0.0))} ${mat.optString("uom")}")
            sheet.addKeyValueRow(body, "Available", "${trimNum(mat.optDouble("availableQty", 0.0))} ${mat.optString("uom")}")
            val spType = sheet.addSpinner(body, "Entry Type", listOf("INWARD", "OUTWARD", "ADJUSTMENT"))
            val etQty = sheet.addTextInput(body, "Quantity", "", "e.g. 25", InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL)
            val etNote = sheet.addTextInput(body, "Ledger Note", "", "PO ref / job issue / audit note")
            sheet.addActionButton(body, "Post Stock Entry", ErpBadgeTone.ORANGE) {
                val qty = etQty.text.toString().toDoubleOrNull() ?: 0.0
                if (qty <= 0) {
                    Toast.makeText(ctx, "Enter valid quantity", Toast.LENGTH_SHORT).show()
                    return@addActionButton
                }
                scope.launch {
                    ErpApiGateway.postJson(
                        "/api/inventory/raw-materials/$id/ledger",
                        JSONObject()
                            .put("entryType", spType.selectedItem?.toString() ?: "INWARD")
                            .put("qty", qty)
                            .put("note", etNote.text.toString().trim())
                    ).onSuccess {
                        Toast.makeText(ctx, "Ledger posted", Toast.LENGTH_SHORT).show()
                        sheet.dialog.dismiss()
                        onRefresh()
                    }.onFailure { err ->
                        Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
        sheet.show()
    }

    private fun showCreateRawSheet() {
        val ctx = holder.root.context
        val sheet = ErpSheetBuilder(ctx).setHeader("NEW RAW MATERIAL", "Add Inventory Material")
        sheet.addSectionCard("Specification") { body ->
            val etCode = sheet.addTextInput(body, "Material Code", "", "e.g. PLY-18MM")
            val etName = sheet.addTextInput(body, "Material Name", "", "18mm BWR Plywood")
            val etCat = sheet.addTextInput(body, "Category", "Board")
            val etUom = sheet.addTextInput(body, "Unit (UOM)", "Sheets")
            val etStock = sheet.addTextInput(body, "Opening Stock", "0", "0", InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL)
            val etReorder = sheet.addTextInput(body, "Reorder Level", "10", "10", InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL)
            val etCost = sheet.addTextInput(body, "Unit Cost (INR)", "0", "0", InputType.TYPE_CLASS_NUMBER)

            sheet.addActionButton(body, "Create Material", ErpBadgeTone.ORANGE) {
                val payload = JSONObject()
                    .put("code", etCode.text.toString().trim())
                    .put("name", etName.text.toString().trim())
                    .put("category", etCat.text.toString().trim())
                    .put("uom", etUom.text.toString().trim())
                    .put("initialStock", etStock.text.toString().toDoubleOrNull() ?: 0.0)
                    .put("reorderLevel", etReorder.text.toString().toDoubleOrNull() ?: 0.0)
                    .put("unitCostInr", etCost.text.toString().toDoubleOrNull() ?: 0.0)
                scope.launch {
                    ErpApiGateway.postJson("/api/inventory/raw-materials", payload)
                        .onSuccess {
                            Toast.makeText(ctx, "Material added", Toast.LENGTH_SHORT).show()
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

    private fun showAdjustFgSheet(prefillSku: String?) {
        val ctx = holder.root.context
        val sheet = ErpSheetBuilder(ctx).setHeader("FG STOCK ENTRY", "Update Finished Goods Stock")
        sheet.addSectionCard("SKU & Quantity") { body ->
            val skuOptions = fgRows.map { it.optString("sku") }.filter { it.isNotBlank() }
            val etSku = sheet.addTextInput(body, "Variant SKU", prefillSku ?: skuOptions.firstOrNull().orEmpty(), "SKU code")
            val etQty = sheet.addTextInput(body, "Quantity (+ Inward / - Outward)", "", "e.g. 5 or -2", InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_SIGNED)
            val etNote = sheet.addTextInput(body, "Note", "", "Production inward or manual correction")
            sheet.addActionButton(body, "Post FG Entry", ErpBadgeTone.ORANGE) {
                val sku = etSku.text.toString().trim()
                val qty = etQty.text.toString().toIntOrNull() ?: 0
                if (sku.isBlank() || qty == 0) {
                    Toast.makeText(ctx, "Valid SKU and non-zero qty required", Toast.LENGTH_SHORT).show()
                    return@addActionButton
                }
                scope.launch {
                    ErpApiGateway.postJson(
                        "/api/d2c-admin/inventory",
                        JSONObject().put("sku", sku).put("qty", qty).put("unitCostInr", 0).put("note", etNote.text.toString().trim())
                    ).onSuccess {
                        Toast.makeText(ctx, "FG stock updated", Toast.LENGTH_SHORT).show()
                        sheet.dialog.dismiss()
                        onRefresh()
                    }.onFailure { err ->
                        Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
        sheet.show()
    }

    private fun trimNum(v: Double): String {
        return if (v % 1.0 == 0.0) v.toInt().toString() else String.format(java.util.Locale.US, "%.1f", v)
    }

    private fun JSONArray?.toObjList(): List<JSONObject> {
        if (this == null) return emptyList()
        return (0 until length()).mapNotNull { optJSONObject(it) }
    }
}
