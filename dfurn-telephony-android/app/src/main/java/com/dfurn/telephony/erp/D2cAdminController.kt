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

class D2cAdminController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.D2C_ADMIN
    private lateinit var holder: ErpModuleShellHolder

    private var analyticsObj: JSONObject? = null
    private var configObj: JSONObject? = null
    private var coupons: List<JSONObject> = emptyList()
    private var tickets: List<JSONObject> = emptyList()
    private var dealers: List<JSONObject> = emptyList()
    private var reviews: List<JSONObject> = emptyList()
    private var sets: List<JSONObject> = emptyList()
    private var activeTab: String = "analytics"

    private fun isSuperAdmin() = host.session.role.equals("SUPER_ADMIN", ignoreCase = true)
    private fun canOverview() = host.session.hasPermission("d2c.view") || isSuperAdmin()
    private fun canAnalytics() = canOverview() || host.session.hasPermission("d2c.analytics")
    private fun canCms() = host.session.hasPermission("d2c.cms") || isSuperAdmin()
    private fun canCoupons() = host.session.canAny("d2c.coupons", "d2c.promotions") || isSuperAdmin()
    private fun canSets() = host.session.canAny("d2c.sets", "d2c.promotions") || isSuperAdmin()
    private fun canSupport() = host.session.hasPermission("d2c.support") || isSuperAdmin()

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        holder.hideSearch()
        updateHeader()
        return view
    }

    private fun updateHeader() {
        holder.configureHeader(
            title = "D2C Storefront",
            subtitle = "Analytics, config, coupons, sets & support",
            primaryActionLabel = if (activeTab == "coupons" && canCoupons()) "+ Coupon" else null,
            onPrimaryAction = if (activeTab == "coupons" && canCoupons()) { { showCreateCouponSheet() } } else null,
            onRefresh = { onRefresh() }
        )
    }

    override fun onShow(deepLinkEntityId: String?) {
        host.updateHeaderStatus("${host.session.role} · D2C Storefront")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                coroutineScope {
                    val anaDef = if (canAnalytics()) async { ErpApiGateway.getJson("/api/d2c-admin/analytics?period=30d") } else null
                    val cmsDef = if (canOverview() || canCms()) async { ErpApiGateway.getJson("/api/d2c-admin/cms") } else null
                    val coupDef = if (canOverview() || canCoupons()) async { ErpApiGateway.getJson("/api/d2c-admin/coupons") } else null
                    val setDef = if (canOverview() || canSets()) async { ErpApiGateway.getJson("/api/d2c-admin/sets") } else null
                    val supDef = if (canOverview() || canSupport()) async { ErpApiGateway.getJson("/api/d2c-admin/support") } else null
                    val revDef = if (canOverview() || canSupport()) async { ErpApiGateway.getJson("/api/d2c-admin/reviews") } else null

                    anaDef?.await()?.onSuccess { analyticsObj = it }
                    cmsDef?.await()?.onSuccess { configObj = it.optJSONObject("config") }
                    coupDef?.await()?.onSuccess { coupons = it.optJSONArray("coupons").toObjList() }
                    setDef?.await()?.onSuccess { sets = it.optJSONArray("sets").toObjList() }
                    supDef?.await()?.onSuccess { obj ->
                        tickets = obj.optJSONArray("tickets").toObjList()
                        dealers = obj.optJSONArray("dealers").toObjList()
                    }
                    revDef?.await()?.onSuccess { reviews = it.optJSONArray("reviews").toObjList() }
                }
                renderTab()
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderTab() {
        updateHeader()
        val tabs = mutableListOf<Pair<String, String>>()
        if (canAnalytics()) tabs.add("analytics" to "Analytics")
        if (canOverview() || canCms()) tabs.add("cms" to "Store Config")
        if (canOverview() || canCoupons()) tabs.add("coupons" to "Coupons (${coupons.size})")
        if (canOverview() || canSupport()) tabs.add("tickets" to "Tickets (${tickets.size})")
        if (canOverview() || canSupport()) tabs.add("reviews" to "Reviews (${reviews.size})")
        if (canOverview() || canSets()) tabs.add("sets" to "Sets (${sets.size})")
        if (canOverview() || canSupport()) tabs.add("dealers" to "Dealers (${dealers.size})")

        if (tabs.none { it.first == activeTab } && tabs.isNotEmpty()) activeTab = tabs.first().first

        holder.setSegments(emptyList())
        holder.setChips(
            tabs.map { (id, lbl) ->
                ErpChipSpec(id, lbl, activeTab == id) {
                    activeTab = id
                    renderTab()
                }
            }
        )

        val kpis = analyticsObj?.optJSONObject("kpis")
        val ret = analyticsObj?.optJSONObject("retentionAndFunnel")
        val revInr = (kpis?.optDouble("netRevenuePaise", 0.0) ?: 0.0) / 100.0
        val paidCount = kpis?.optInt("paidOrdersCount", 0) ?: 0
        val sessions = ret?.optJSONObject("funnel")?.optInt("totalSessions", 0) ?: 0
        val repeatPct = ret?.optInt("repeatBuyerPct", 0) ?: 0

        holder.setKpis(
            listOf(
                ErpKpiSpec("rev", "30d Revenue", if (paidCount > 0) ErpUiUtils.formatInr(revInr) else "-", accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("ord", "Paid Orders", paidCount.toString(), accentColorRes = R.color.dfurn_green),
                ErpKpiSpec("sess", "Sessions", sessions.toString()),
                ErpKpiSpec("rep", "Repeat Buyers", "$repeatPct%")
            )
        )

        when (activeTab) {
            "cms" -> renderCms()
            "coupons" -> renderCoupons()
            "tickets" -> renderTickets()
            "reviews" -> renderReviews()
            "sets" -> renderSets()
            "dealers" -> renderDealers()
            else -> renderAnalytics()
        }
    }

    private fun renderAnalytics() {
        val ctx = holder.root.context
        holder.showCustomSections { container ->
            val obj = analyticsObj
            if (obj == null) {
                container.addView(ErpUiUtils.buildSectionCard(ctx, "D2C Analytics", "30-day analytics unavailable or restricted.") {})
                return@showCustomSections
            }
            val kpis = obj.optJSONObject("kpis") ?: JSONObject()
            val ret = obj.optJSONObject("retentionAndFunnel") ?: JSONObject()
            val card = ErpUiUtils.buildSectionCard(ctx, "Storefront Performance (30 Days)") { body ->
                val sheet = ErpSheetBuilder(ctx)
                sheet.addKeyValueRow(body, "Net Revenue", ErpUiUtils.formatInr(kpis.optDouble("netRevenuePaise", 0.0) / 100.0))
                sheet.addKeyValueRow(body, "Paid Orders", kpis.optInt("paidOrdersCount", 0).toString())
                sheet.addKeyValueRow(body, "Average Order Value", ErpUiUtils.formatInr(kpis.optDouble("aovPaise", 0.0) / 100.0))
                sheet.addKeyValueRow(body, "Total Sessions", ret.optJSONObject("funnel")?.optInt("totalSessions", 0).toString())
                sheet.addKeyValueRow(body, "Repeat Buyer Rate", "${ret.optInt("repeatBuyerPct", 0)}%")
            }
            container.addView(card)
        }
    }

    private fun renderCms() {
        val ctx = holder.root.context
        val cfg = configObj ?: JSONObject()
        val editable = canCms()
        holder.showCustomSections { container ->
            val sheetHelper = ErpSheetBuilder(ctx)
            val card = ErpUiUtils.buildSectionCard(
                ctx,
                "Storefront Settings",
                if (editable) "Updates apply immediately to the live D2C storefront" else "Read-only preview"
            ) { body ->
                val cbBanner = sheetHelper.addCheckbox(body, "Show Top Announcement Banner", cfg.optBoolean("announcementActive", false))
                val etBanner = sheetHelper.addTextInput(body, "Announcement Text", cfg.optString("announcementText").takeIf { it != "null" }.orEmpty())
                val freeShipInr = (cfg.optLong("freeShippingThresholdPaise", 5000000L) / 100L).toString()
                val etFreeShip = sheetHelper.addTextInput(body, "Free Shipping Threshold (INR)", freeShipInr, "", InputType.TYPE_CLASS_NUMBER)
                val etLeadDays = sheetHelper.addTextInput(body, "Install Lead Days", cfg.optInt("installLeadDays", 14).toString(), "", InputType.TYPE_CLASS_NUMBER)
                val etSlotCap = sheetHelper.addTextInput(body, "Per-Slot Capacity", cfg.optInt("perSlotCapacity", 2).toString(), "", InputType.TYPE_CLASS_NUMBER)
                val etGa4 = sheetHelper.addTextInput(body, "GA4 Measurement ID", cfg.optString("ga4Id").takeIf { it != "null" }.orEmpty())
                val etPixel = sheetHelper.addTextInput(body, "Meta Pixel ID", cfg.optString("metaPixelId").takeIf { it != "null" }.orEmpty())

                if (editable) {
                    sheetHelper.addActionButton(body, "Save Storefront Settings", ErpBadgeTone.ORANGE) {
                        val payload = JSONObject()
                            .put("kind", "config")
                            .put("announcementActive", cbBanner.isChecked)
                            .put("announcementText", etBanner.text.toString().trim())
                            .put("freeShippingThresholdInr", etFreeShip.text.toString().toIntOrNull() ?: 0)
                            .put("installLeadDays", etLeadDays.text.toString().toIntOrNull() ?: 14)
                            .put("perSlotCapacity", etSlotCap.text.toString().toIntOrNull() ?: 2)
                            .put("ga4Id", etGa4.text.toString().trim())
                            .put("metaPixelId", etPixel.text.toString().trim())
                        scope.launch {
                            ErpApiGateway.putJson("/api/d2c-admin/cms", payload)
                                .onSuccess {
                                    Toast.makeText(ctx, "Storefront config saved", Toast.LENGTH_SHORT).show()
                                    onRefresh()
                                }
                                .onFailure { err ->
                                    Toast.makeText(ctx, err.message ?: "Save failed", Toast.LENGTH_SHORT).show()
                                }
                        }
                    }
                }
            }
            container.addView(card)
        }
    }

    private fun renderCoupons() {
        val canEdit = canCoupons()
        val cards = coupons.map { c ->
            val code = c.optString("code")
            val active = c.optBoolean("active", false)
            val pct = c.optInt("pct", 0)
            val flat = c.optDouble("flatPaise", 0.0) / 100.0
            val discLabel = if (pct > 0) "$pct% OFF" else "${ErpUiUtils.formatInr(flat)} OFF"
            ErpCardModel(
                id = code,
                title = code,
                metaLine = "$discLabel · Uses: ${c.optInt("uses", 0)}",
                primaryPill = if (active) "Active" else "Paused",
                primaryPillTone = if (active) ErpBadgeTone.GREEN else ErpBadgeTone.NEUTRAL,
                leftValue = discLabel,
                rightValue = "Sales: ${ErpUiUtils.formatInr(c.optDouble("salesPaise", 0.0) / 100.0)}",
                actions = if (canEdit) {
                    listOf(ErpCardAction(if (active) "Pause" else "Activate", isPrimary = !active) {
                        scope.launch {
                            ErpApiGateway.patchJson("/api/d2c-admin/coupons", JSONObject().put("code", code).put("active", !active))
                                .onSuccess { onRefresh() }
                                .onFailure { Toast.makeText(holder.root.context, it.message ?: "Failed", Toast.LENGTH_SHORT).show() }
                        }
                    })
                } else emptyList(),
                onCardClick = {}
            )
        }
        holder.showList(cards, "No coupons found", "Tap + Coupon to create a promo code.")
    }

    private fun renderTickets() {
        val canEdit = canSupport()
        val cards = tickets.map { t ->
            val id = t.optString("id")
            val status = t.optString("status", "Open")
            val nextStatus = if (status == "Resolved" || status == "Closed") "Open" else "Resolved"
            ErpCardModel(
                id = id,
                title = t.optString("topic").ifBlank { "Support Ticket" },
                metaLine = "${t.optString("ticketCode")} · ${t.optString("name")} · ${t.optString("mobile")}",
                primaryPill = status,
                primaryPillTone = if (status == "Resolved" || status == "Closed") ErpBadgeTone.GREEN else ErpBadgeTone.ORANGE,
                bodyLine = t.optString("message").takeIf { it.isNotBlank() && it != "null" },
                actions = if (canEdit) {
                    listOf(ErpCardAction(if (nextStatus == "Resolved") "Resolve" else "Reopen", isPrimary = nextStatus == "Resolved") {
                        scope.launch {
                            ErpApiGateway.patchJson(
                                "/api/d2c-admin/support",
                                JSONObject().put("kind", "ticket").put("id", id).put("status", nextStatus)
                            ).onSuccess { onRefresh() }
                        }
                    })
                } else emptyList(),
                onCardClick = {}
            )
        }
        holder.showList(cards, "No support tickets", "Customer tickets will appear here.")
    }

    private fun renderReviews() {
        val canEdit = canSupport()
        val cards = reviews.map { r ->
            val id = r.optString("id")
            val status = r.optString("status", "PENDING")
            val prodName = r.optJSONObject("product")?.optString("name").orEmpty().ifBlank { "Product" }
            val actions = if (canEdit) {
                listOf(
                    ErpCardAction("Approve", isPrimary = true) { moderateReview(id, "APPROVED") },
                    ErpCardAction("Reject", isDanger = true) { moderateReview(id, "REJECTED") }
                )
            } else emptyList()
            ErpCardModel(
                id = id,
                title = "$prodName (${r.optInt("rating", 5)}/5)",
                metaLine = "${r.optString("authorName")} · $status",
                primaryPill = status,
                primaryPillTone = when (status) {
                    "APPROVED" -> ErpBadgeTone.GREEN
                    "REJECTED" -> ErpBadgeTone.RED
                    else -> ErpBadgeTone.ORANGE
                },
                bodyLine = r.optString("comment").takeIf { it.isNotBlank() && it != "null" },
                actions = actions,
                onCardClick = {}
            )
        }
        holder.showList(cards, "No customer reviews", "Storefront product reviews appear here.")
    }

    private fun renderSets() {
        val canEdit = canSets()
        val cards = sets.map { s ->
            val id = s.optString("id")
            val active = s.optBoolean("active", true)
            ErpCardModel(
                id = id,
                title = s.optString("name"),
                metaLine = s.optString("slug"),
                primaryPill = if (active) "Live" else "Paused",
                primaryPillTone = if (active) ErpBadgeTone.GREEN else ErpBadgeTone.NEUTRAL,
                actions = if (canEdit) {
                    listOf(ErpCardAction(if (active) "Pause" else "Activate", isPrimary = !active) {
                        scope.launch {
                            ErpApiGateway.patchJson("/api/d2c-admin/sets", JSONObject().put("id", id).put("active", !active))
                                .onSuccess { onRefresh() }
                        }
                    })
                } else emptyList(),
                onCardClick = {}
            )
        }
        holder.showList(cards, "No bundle sets", "Create room sets on the web D2C workspace.")
    }

    private fun renderDealers() {
        val canEdit = canSupport()
        val cards = dealers.map { d ->
            val id = d.optString("id")
            val status = d.optString("status", "New")
            val isConverted = status.equals("Converted", ignoreCase = true)
            ErpCardModel(
                id = id,
                title = d.optString("company").ifBlank { d.optString("name") },
                metaLine = "${d.optString("name")} · ${d.optString("mobile")} · ${d.optString("city")}",
                primaryPill = status,
                primaryPillTone = if (isConverted) ErpBadgeTone.GREEN else ErpBadgeTone.ORANGE,
                actions = if (canEdit && !isConverted) {
                    listOf(ErpCardAction("Convert to Enquiry", isPrimary = true) {
                        scope.launch {
                            ErpApiGateway.patchJson(
                                "/api/d2c-admin/support",
                                JSONObject().put("kind", "convert_dealer").put("id", id)
                            ).onSuccess { res ->
                                Toast.makeText(holder.root.context, "Converted: ${res.optString("enquiryNumber")}", Toast.LENGTH_SHORT).show()
                                onRefresh()
                            }
                        }
                    })
                } else emptyList(),
                onCardClick = {}
            )
        }
        holder.showList(cards, "No dealer enquiries", "Dealer applications from storefront appear here.")
    }

    private fun moderateReview(id: String, status: String) {
        scope.launch {
            ErpApiGateway.patchJson("/api/d2c-admin/reviews", JSONObject().put("id", id).put("status", status))
                .onSuccess { onRefresh() }
                .onFailure { Toast.makeText(holder.root.context, it.message ?: "Failed", Toast.LENGTH_SHORT).show() }
        }
    }

    private fun showCreateCouponSheet() {
        val ctx = holder.root.context
        val sheet = ErpSheetBuilder(ctx).setHeader("NEW COUPON", "Create Storefront Promo Code")
        sheet.addSectionCard("Discount Rules") { body ->
            val etCode = sheet.addTextInput(body, "Coupon Code", "", "e.g. DIWALI10")
            val etPct = sheet.addTextInput(body, "Percent Discount (%)", "10", "10", InputType.TYPE_CLASS_NUMBER)
            val etMin = sheet.addTextInput(body, "Min Order Value (INR)", "0", "0", InputType.TYPE_CLASS_NUMBER)
            sheet.addActionButton(body, "Create Coupon", ErpBadgeTone.ORANGE) {
                val code = etCode.text.toString().trim().uppercase()
                if (code.isBlank()) {
                    Toast.makeText(ctx, "Coupon code required", Toast.LENGTH_SHORT).show()
                    return@addActionButton
                }
                scope.launch {
                    ErpApiGateway.postJson(
                        "/api/d2c-admin/coupons",
                        JSONObject()
                            .put("code", code)
                            .put("discountType", "percent")
                            .put("pct", etPct.text.toString().toIntOrNull() ?: 10)
                            .put("minOrderInr", etMin.text.toString().toIntOrNull() ?: 0)
                    ).onSuccess {
                        Toast.makeText(ctx, "Created $code", Toast.LENGTH_SHORT).show()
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

    private fun JSONArray?.toObjList(): List<JSONObject> {
        if (this == null) return emptyList()
        return (0 until length()).mapNotNull { optJSONObject(it) }
    }
}
