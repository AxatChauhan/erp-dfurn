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
import java.net.URLEncoder

class ProductsController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.PRODUCTS
    private lateinit var holder: ErpModuleShellHolder

    private var d2cProducts: List<JSONObject> = emptyList()
    private var masterProducts: List<JSONObject> = emptyList()
    private var activeTab: String = "d2c"
    private var searchQuery: String = ""

    private fun canD2c() = host.session.canAny("d2c.view", "d2c.catalog")
    private fun canEditD2c() = host.session.hasPermission("d2c.catalog") || host.session.role.equals("SUPER_ADMIN", ignoreCase = true)
    private fun canMaster() = host.session.canAny("products.catalogue", "products.hierarchy")

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        if (!canD2c() && canMaster()) activeTab = "master"
        holder.configureHeader(
            title = "Products & Pricing",
            subtitle = "D2C pricing verification & master catalog",
            onRefresh = { onRefresh() }
        )
        holder.enableSearch("Search product name, slug, or code...") { q ->
            searchQuery = q.trim().lowercase()
            renderTab()
        }
        return view
    }

    override fun onShow(deepLinkEntityId: String?) {
        host.updateHeaderStatus("${host.session.role} · Products")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                coroutineScope {
                    val d2cDef = if (canD2c()) async { ErpApiGateway.getJson("/api/d2c-admin/products?limit=60") } else null
                    val masterDef = if (canMaster()) async { ErpApiGateway.getJson("/api/products/master-products") } else null

                    d2cDef?.await()?.onSuccess { obj ->
                        val arr = obj.optJSONArray("products") ?: obj.optJSONArray("rows") ?: JSONArray()
                        d2cProducts = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                    }
                    masterDef?.await()?.onSuccess { obj ->
                        val arr = obj.optJSONArray("products") ?: obj.optJSONArray("items") ?: JSONArray()
                        masterProducts = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                    }
                }
                renderTab()
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderTab() {
        val segs = mutableListOf<ErpSegmentSpec>()
        if (canD2c()) {
            segs.add(ErpSegmentSpec("d2c", "D2C (${d2cProducts.size})", false, activeTab == "d2c") {
                activeTab = "d2c"; renderTab()
            })
        }
        if (canMaster()) {
            segs.add(ErpSegmentSpec("master", "Master (${masterProducts.size})", false, activeTab == "master") {
                activeTab = "master"; renderTab()
            })
        }
        if (segs.none { it.id == activeTab } && segs.isNotEmpty()) activeTab = segs.first().id
        holder.setSegments(segs)

        holder.setKpis(
            listOf(
                ErpKpiSpec("d2c", "D2C SKUs", d2cProducts.size.toString(), accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("master", "Master Catalog", masterProducts.size.toString())
            )
        )
        holder.setChips(emptyList())

        if (activeTab == "master") renderMaster() else renderD2c()
    }

    private fun renderD2c() {
        val filtered = d2cProducts.filter { p ->
            searchQuery.isBlank() ||
                "${p.optString("name")} ${p.optString("slug")}".lowercase().contains(searchQuery)
        }
        val cards = filtered.map { p ->
            val slug = p.optString("slug")
            val name = p.optString("name")
            val cat = p.optJSONObject("category")?.optString("name").orEmpty().ifBlank { "D2C" }
            val variants = p.optJSONArray("variants") ?: JSONArray()
            var unverifiedCount = 0
            for (i in 0 until variants.length()) {
                val v = variants.optJSONObject(i) ?: continue
                val mrp = v.optLong("mrpPaise", 0L)
                val chk = v.optString("checkedById").takeIf { it.isNotBlank() && it != "null" }
                val chkMrp = v.optLong("checkedMrpPaise", -1L)
                if (mrp > 0L && (chk == null || chkMrp != mrp)) unverifiedCount++
            }
            val published = p.optBoolean("isPublished", p.optString("status") == "PUBLISHED")
            ErpCardModel(
                id = slug,
                title = name,
                metaLine = "$slug · $cat · ${variants.length()} variants",
                primaryPill = if (unverifiedCount > 0) "$unverifiedCount Pending" else if (published) "Live" else "Draft",
                primaryPillTone = if (unverifiedCount > 0) ErpBadgeTone.ORANGE else if (published) ErpBadgeTone.GREEN else ErpBadgeTone.NEUTRAL,
                leftValue = "${variants.length()} Variants",
                rightValue = if (unverifiedCount > 0) "Maker-Checker Pending" else "Verified",
                actions = listOf(ErpCardAction("Variants", isPrimary = true) { openD2cVariantsSheet(p) }),
                onCardClick = { openD2cVariantsSheet(p) }
            )
        }
        holder.showList(cards, "No D2C products found", "Adjust search or refresh.")
    }

    private fun renderMaster() {
        val filtered = masterProducts.filter { p ->
            searchQuery.isBlank() ||
                "${p.optString("name")} ${p.optString("code")}".lowercase().contains(searchQuery)
        }
        val cards = filtered.map { p ->
            val l = p.optDouble("length", 0.0).toInt()
            val b = p.optDouble("width", p.optDouble("breadth", 0.0)).toInt()
            val h = p.optDouble("height", 0.0).toInt()
            val dim = if (l > 0 || b > 0 || h > 0) "$l x $b x $h mm" else "Size TBD"
            val cat = p.optJSONObject("category")?.optString("name").orEmpty()
            ErpCardModel(
                id = p.optString("id"),
                title = p.optString("name"),
                metaLine = "${p.optString("code")} · $cat · $dim",
                primaryPill = if (p.optBoolean("isActive", true)) "Active" else "Inactive",
                primaryPillTone = ErpBadgeTone.BLACK,
                leftValue = dim,
                rightValue = p.optString("unit").ifBlank { "Nos" },
                onCardClick = { openMasterDetailSheet(p) }
            )
        }
        holder.showList(cards, "No master products found", "Adjust search or refresh.")
    }

    private fun openD2cVariantsSheet(p: JSONObject) {
        val ctx = holder.root.context
        val slug = p.optString("slug")
        val encodedSlug = URLEncoder.encode(slug, "UTF-8")
        val variants = p.optJSONArray("variants") ?: JSONArray()
        val canEdit = canEditD2c()

        val sheet = ErpSheetBuilder(ctx).setHeader(slug, p.optString("name"), "${variants.length()} Variant(s)")
        val pendingKeys = mutableListOf<String>()
        val variantObjs = mutableListOf<JSONObject>()

        sheet.addSectionCard("Variants & Pricing") { body ->
            for (i in 0 until minOf(variants.length(), 15)) {
                val v = variants.optJSONObject(i) ?: continue
                variantObjs.add(v)
                val vKey = v.optString("variantKey")
                val mrpPaise = v.optLong("mrpPaise", 0L)
                val sellPaise = v.optLong("sellingPaise", 0L)
                val chk = v.optString("checkedById").takeIf { it.isNotBlank() && it != "null" }
                val chkMrp = v.optLong("checkedMrpPaise", -1L)
                if (mrpPaise > 0 && (chk == null || chkMrp != mrpPaise)) {
                    pendingKeys.add(vKey)
                }
                val label = "${v.optString("sizeCode")} / ${v.optString("shadeCode")}"
                sheet.addKeyValueRow(
                    body,
                    label,
                    "MRP ${ErpUiUtils.formatInr(mrpPaise / 100.0)} · Sell ${ErpUiUtils.formatInr(sellPaise / 100.0)}"
                )
            }
            if (canEdit && pendingKeys.isNotEmpty()) {
                sheet.addActionButton(body, "Verify ${pendingKeys.size} Pending Price(s)", ErpBadgeTone.GREEN) {
                    scope.launch {
                        ErpApiGateway.patchJson(
                            "/api/d2c-admin/products/$encodedSlug/variants",
                            JSONObject().put("variantKeys", JSONArray(pendingKeys))
                        ).onSuccess {
                            Toast.makeText(ctx, "Verified ${pendingKeys.size} variant price(s)", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }.onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Verify failed", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }

        if (canEdit && variantObjs.isNotEmpty()) {
            sheet.addSectionCard("Edit Variant Price (Maker-Checker)") { body ->
                val labels = variantObjs.map { "${it.optString("sizeCode")} / ${it.optString("shadeCode")}" }
                val spVar = sheet.addSpinner(body, "Select Variant", labels)
                val etMrp = sheet.addTextInput(body, "New MRP (INR)", "", "e.g. 42000", InputType.TYPE_CLASS_NUMBER)
                val etDisc = sheet.addTextInput(body, "Discount %", "0", "0-50", InputType.TYPE_CLASS_NUMBER)

                sheet.addActionButton(body, "Submit Price Update", ErpBadgeTone.ORANGE) {
                    val v = variantObjs[spVar.selectedItemPosition]
                    val mrp = etMrp.text.toString().toDoubleOrNull() ?: 0.0
                    if (mrp <= 0) {
                        Toast.makeText(ctx, "Enter valid MRP", Toast.LENGTH_SHORT).show()
                        return@addActionButton
                    }
                    scope.launch {
                        val payload = JSONObject()
                            .put("sizeCode", v.optString("sizeCode"))
                            .put("shadeCode", v.optString("shadeCode"))
                            .put("isOwnFabric", v.optBoolean("isOwnFabric", false))
                            .put("mrpInr", mrp)
                            .put("discountPct", etDisc.text.toString().toDoubleOrNull() ?: 0.0)
                        ErpApiGateway.postJson("/api/d2c-admin/products/$encodedSlug/variants", payload)
                            .onSuccess {
                                Toast.makeText(ctx, "Price saved (pending verification)", Toast.LENGTH_SHORT).show()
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
        sheet.show()
    }

    private fun openMasterDetailSheet(p: JSONObject) {
        val ctx = holder.root.context
        val l = p.optDouble("length", 0.0).toInt()
        val b = p.optDouble("width", p.optDouble("breadth", 0.0)).toInt()
        val h = p.optDouble("height", 0.0).toInt()
        val cbm = p.optDouble("cbm", 0.0)
        val sheet = ErpSheetBuilder(ctx).setHeader(p.optString("code"), p.optString("name"), "Master Catalog Specification")
        sheet.addSectionCard("Dimensions & Category") { body ->
            sheet.addKeyValueRow(body, "Category", p.optJSONObject("category")?.optString("name").orEmpty().ifBlank { "-" })
            sheet.addKeyValueRow(body, "Sub-Category", p.optJSONObject("subCategory")?.optString("name").orEmpty().ifBlank { "-" })
            sheet.addKeyValueRow(body, "Dimensions (L x B x H)", "$l x $b x $h mm")
            if (cbm > 0) sheet.addKeyValueRow(body, "Volume (CBM)", String.format(java.util.Locale.US, "%.3f", cbm))
            sheet.addKeyValueRow(body, "Unit", p.optString("unit").ifBlank { "Nos" })
        }
        sheet.show()
    }
}
