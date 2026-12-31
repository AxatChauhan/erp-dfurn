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

class ClientsController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.CLIENTS
    private lateinit var holder: ErpModuleShellHolder

    private var clients: List<JSONObject> = emptyList()
    private var kpisObj: JSONObject = JSONObject()
    private var modeFilter: String = "All"
    private var searchQuery: String = ""
    private var pendingDeepLinkId: String? = null

    private val modeChips = listOf("All", "B2B", "B2B2C", "B2C")

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        val canEdit = host.session.hasPermission("clients.edit")
        holder.configureHeader(
            title = "Clients",
            subtitle = "B2B, B2C, GSTIN & account history",
            primaryActionLabel = if (canEdit) "+ New" else null,
            onPrimaryAction = if (canEdit) { { showCreateClientSheet() } } else null,
            onRefresh = { onRefresh() }
        )
        holder.enableSearch("Search name, code, GSTIN, phone...") { q ->
            searchQuery = q.trim().lowercase()
            renderList()
        }
        return view
    }

    override fun onShow(deepLinkEntityId: String?) {
        pendingDeepLinkId = deepLinkEntityId
        host.updateHeaderStatus("${host.session.role} · Clients")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                ErpApiGateway.getJson("/api/clients?limit=150")
                    .onSuccess { obj ->
                        val arr = obj.optJSONArray("clients") ?: JSONArray()
                        clients = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                        kpisObj = obj.optJSONObject("kpis") ?: JSONObject()
                        renderList()

                        val targetId = pendingDeepLinkId
                        if (!targetId.isNullOrBlank()) {
                            pendingDeepLinkId = null
                            val match = clients.firstOrNull {
                                it.optString("id") == targetId || it.optString("clientCode") == targetId
                            }
                            if (match != null) openDetailSheet(match)
                        }
                    }
                    .onFailure { err ->
                        holder.showError(err.message ?: "Failed to load clients")
                    }
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderList() {
        val total = kpisObj.optInt("total", clients.size)
        val biz = kpisObj.optInt("business", 0)
        val ind = kpisObj.optInt("individual", 0)
        val gstPct = kpisObj.optInt("gstinPct", 0)

        holder.setKpis(
            listOf(
                ErpKpiSpec("tot", "Total", total.toString()),
                ErpKpiSpec("biz", "Business", biz.toString(), accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("ind", "Individual", ind.toString()),
                ErpKpiSpec("gst", "With GSTIN", "$gstPct%", accentColorRes = R.color.dfurn_green)
            )
        )

        holder.setChips(
            modeChips.map { m ->
                ErpChipSpec(m, m, modeFilter == m) {
                    modeFilter = m
                    renderList()
                }
            }
        )

        val filtered = clients.filter { c ->
            val mode = c.optString("businessMode", "B2B")
            if (modeFilter != "All" && !mode.equals(modeFilter, ignoreCase = true)) return@filter false
            if (searchQuery.isBlank()) return@filter true
            val phones = c.optJSONArray("phones")?.toString().orEmpty()
            val hay = "${c.optString("name")} ${c.optString("clientCode")} ${c.optString("taxId")} $phones"
            hay.lowercase().contains(searchQuery)
        }

        val ctx = holder.root.context
        val cards = filtered.map { c ->
            val id = c.optString("id")
            val name = c.optString("name").ifBlank { "Client" }
            val code = c.optString("clientCode").ifBlank { "-" }
            val mode = c.optString("businessMode", "B2B")
            val gstin = c.optString("taxId").takeIf { it.isNotBlank() && it != "null" }
            val phone = c.optJSONArray("phones")?.optString(0).takeIf { !it.isNullOrBlank() && it != "null" }.orEmpty()
            val city = c.optJSONArray("addresses")?.optJSONObject(0)?.optString("city").orEmpty()
            val ordersCount = c.optInt("jobOrderCount", c.optInt("totalJobOrders", 0))
            val orderVal = c.optDouble("totalOrderValue", 0.0)

            val actions = mutableListOf<ErpCardAction>()
            if (phone.isNotBlank()) {
                actions.add(ErpCardAction("Call") { ErpUiUtils.dialPhone(ctx, phone) })
                actions.add(ErpCardAction("WhatsApp") { ErpUiUtils.openWhatsApp(ctx, phone) })
            }
            actions.add(ErpCardAction("Details", isPrimary = true) { openDetailSheet(c) })

            ErpCardModel(
                id = id,
                title = name,
                metaLine = listOfNotNull(code, mode, gstin, city.takeIf { it.isNotBlank() }).joinToString(" · "),
                primaryPill = mode,
                primaryPillTone = if (mode == "B2B") ErpBadgeTone.BLACK else ErpBadgeTone.BLUE,
                secondaryBadge = if (gstin != null) "GSTIN" else null,
                secondaryBadgeTone = ErpBadgeTone.GREEN,
                leftValue = if (orderVal > 0) ErpUiUtils.formatInr(orderVal) else "$ordersCount Jobs",
                rightValue = "Enq ${c.optInt("enquiryCount", 0)} · Quotes ${c.optInt("quoteCount", 0)}",
                actions = actions,
                onCardClick = { openDetailSheet(c) }
            )
        }

        holder.showList(cards, "No clients found", "Tap + New to create a B2B or B2C client.")
    }

    private fun openDetailSheet(c: JSONObject) {
        val ctx = holder.root.context
        val id = c.optString("id")
        val name = c.optString("name").ifBlank { "Client" }
        val code = c.optString("clientCode")
        val mode = c.optString("businessMode", "B2B")
        val phone = c.optJSONArray("phones")?.optString(0).takeIf { !it.isNullOrBlank() && it != "null" }.orEmpty()
        val email = c.optJSONArray("emails")?.optString(0).takeIf { !it.isNullOrBlank() && it != "null" }.orEmpty()
        val addrObj = c.optJSONArray("addresses")?.optJSONObject(0)
        val addrText = listOfNotNull(
            addrObj?.optString("addressLine1")?.takeIf { it.isNotBlank() },
            addrObj?.optString("city")?.takeIf { it.isNotBlank() },
            addrObj?.optString("state")?.takeIf { it.isNotBlank() },
            addrObj?.optString("pincode")?.takeIf { it.isNotBlank() }
        ).joinToString(", ")

        val canEdit = host.session.hasPermission("clients.edit")
        val canDelete = host.session.role.equals("SUPER_ADMIN", ignoreCase = true) ||
            host.session.hasPermission("clients.delete")

        val sheet = ErpSheetBuilder(ctx).setHeader(code, name, "$mode Client Profile")
        sheet.addSectionCard("Account Info") { body ->
            sheet.addKeyValueRow(body, "Phone", phone.ifBlank { "-" })
            sheet.addKeyValueRow(body, "Email", email.ifBlank { "-" })
            sheet.addKeyValueRow(body, "GSTIN / Tax ID", c.optString("taxId").takeIf { it.isNotBlank() && it != "null" } ?: "-")
            sheet.addKeyValueRow(body, "Contact Person", c.optString("contactPerson").takeIf { it.isNotBlank() && it != "null" } ?: "-")
            if (addrText.isNotBlank()) sheet.addKeyValueRow(body, "Address", addrText)
            if (phone.isNotBlank()) {
                sheet.addActionButton(body, "Call Client", ErpBadgeTone.BLACK, outlined = true) {
                    ErpUiUtils.dialPhone(ctx, phone)
                }
                sheet.addActionButton(body, "WhatsApp", ErpBadgeTone.GREEN, outlined = true) {
                    ErpUiUtils.openWhatsApp(ctx, phone)
                }
            }
            if (addrText.isNotBlank()) {
                sheet.addActionButton(body, "Open in Google Maps", ErpBadgeTone.ORANGE, outlined = true) {
                    ErpUiUtils.openMaps(ctx, "$name, $addrText")
                }
            }
        }

        if (canEdit) {
            sheet.addSectionCard("Edit Client") { body ->
                val etName = sheet.addTextInput(body, "Name", name)
                val etContact = sheet.addTextInput(body, "Contact Person", c.optString("contactPerson").takeIf { it != "null" }.orEmpty())
                val etPhone = sheet.addTextInput(body, "Phone", phone, "", InputType.TYPE_CLASS_PHONE)
                val etTax = sheet.addTextInput(body, "GSTIN / Tax ID", c.optString("taxId").takeIf { it != "null" }.orEmpty())
                val spMode = sheet.addSpinner(body, "Business Mode", listOf("B2B", "B2B2C", "B2C"), mode)

                sheet.addActionButton(body, "Save Client Changes", ErpBadgeTone.ORANGE) {
                    val payload = JSONObject()
                        .put("name", etName.text.toString().trim())
                        .put("contactPerson", etContact.text.toString().trim())
                        .put("phones", if (etPhone.text.isNotBlank()) JSONArray().put(etPhone.text.toString().trim()) else JSONArray())
                        .put("taxId", etTax.text.toString().trim().takeIf { it.isNotBlank() } ?: JSONObject.NULL)
                        .put("businessMode", spMode.selectedItem?.toString() ?: mode)
                    scope.launch {
                        ErpApiGateway.putJson("/api/clients/$id", payload)
                            .onSuccess {
                                Toast.makeText(ctx, "Client updated", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }
                            .onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Update failed", Toast.LENGTH_SHORT).show()
                            }
                    }
                }
            }
        }

        if (canDelete) {
            sheet.addSectionCard("Danger Zone") { body ->
                sheet.addActionButton(body, "Delete Client", ErpBadgeTone.RED) {
                    scope.launch {
                        ErpApiGateway.deleteJson("/api/clients/$id")
                            .onSuccess {
                                Toast.makeText(ctx, "Client removed", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }
                            .onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Cannot delete client", Toast.LENGTH_SHORT).show()
                            }
                    }
                }
            }
        }

        sheet.show()
    }

    private fun showCreateClientSheet() {
        val ctx = holder.root.context
        val sheet = ErpSheetBuilder(ctx).setHeader("NEW CLIENT", "Create Client Account")
        sheet.addSectionCard("Profile & GST") { body ->
            val spMode = sheet.addSpinner(body, "Business Mode", listOf("B2B", "B2B2C", "B2C"))
            val etName = sheet.addTextInput(body, "Company / Client Name", "", "Name")
            val etPhone = sheet.addTextInput(body, "Phone Number", "", "10-digit mobile", InputType.TYPE_CLASS_PHONE)
            val etCity = sheet.addTextInput(body, "City", "Ahmedabad")
            val etState = sheet.addTextInput(body, "State", "Gujarat")
            val etPin = sheet.addTextInput(body, "Pincode", "380015", "", InputType.TYPE_CLASS_NUMBER)
            val etTax = sheet.addTextInput(body, "GSTIN (Optional)", "")

            sheet.addActionButton(body, "Create Client", ErpBadgeTone.ORANGE) {
                val cName = etName.text.toString().trim()
                if (cName.isBlank()) {
                    Toast.makeText(ctx, "Client name is required", Toast.LENGTH_SHORT).show()
                    return@addActionButton
                }
                val mode = spMode.selectedItem?.toString() ?: "B2B"
                val cType = if (mode == "B2C") "Individual" else "Business"
                val addr = JSONObject()
                    .put("addressLine1", etCity.text.toString().trim().ifBlank { "India" })
                    .put("city", etCity.text.toString().trim().ifBlank { "Ahmedabad" })
                    .put("state", etState.text.toString().trim().ifBlank { "Gujarat" })
                    .put("pincode", etPin.text.toString().trim().ifBlank { "380015" })
                    .put("country", "India")
                    .put("isBilling", true)
                val payload = JSONObject()
                    .put("clientType", cType)
                    .put("businessMode", mode)
                    .put("name", cName)
                    .put("companyName", if (cType == "Business") cName else JSONObject.NULL)
                    .put("phones", if (etPhone.text.isNotBlank()) JSONArray().put(etPhone.text.toString().trim()) else JSONArray())
                    .put("countryIso2", "IN")
                    .put("country", "India")
                    .put("taxId", etTax.text.toString().trim().takeIf { it.isNotBlank() } ?: JSONObject.NULL)
                    .put("addresses", JSONArray().put(addr))

                scope.launch {
                    ErpApiGateway.postJson("/api/clients", payload)
                        .onSuccess { res ->
                            Toast.makeText(ctx, "Created ${res.optString("clientCode").ifBlank { "Client" }}", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }
                        .onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Could not create client", Toast.LENGTH_SHORT).show()
                        }
                }
            }
        }
        sheet.show()
    }
}
