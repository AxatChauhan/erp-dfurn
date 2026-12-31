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
import java.net.URLEncoder

class OrdersController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.ORDERS
    private lateinit var holder: ErpModuleShellHolder

    private var orders: List<JSONObject> = emptyList()
    private var activeBucket: String = "all"
    private var searchQuery: String = ""
    private var pendingDeepLinkId: String? = null

    private val buckets = listOf(
        "all" to "All",
        "confirmed" to "Confirmed",
        "in_production" to "Production",
        "ready_to_ship" to "Ready Ship",
        "out_for_installation" to "Out Install",
        "installed" to "Installed",
        "flagged" to "Flagged",
        "awaiting_payment" to "Unpaid"
    )

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        val canEdit = host.session.hasPermission("d2c.orders")
        holder.configureHeader(
            title = "D2C Orders",
            subtitle = "Fulfillment, GST invoices, ERP job sync & refunds",
            primaryActionLabel = if (canEdit) "+ New" else null,
            onPrimaryAction = if (canEdit) { { showCreateOrderSheet() } } else null,
            onRefresh = { onRefresh() }
        )
        holder.enableSearch("Search order ID, customer name, mobile...") { q ->
            searchQuery = q.trim().lowercase()
            renderList()
        }
        return view
    }

    override fun onShow(deepLinkEntityId: String?) {
        pendingDeepLinkId = deepLinkEntityId
        host.updateHeaderStatus("${host.session.role} · Orders")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                ErpApiGateway.getJson("/api/d2c-admin/orders")
                    .onSuccess { obj ->
                        val arr = obj.optJSONArray("rows") ?: obj.optJSONArray("orders") ?: JSONArray()
                        orders = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                        renderList()

                        val targetId = pendingDeepLinkId
                        if (!targetId.isNullOrBlank()) {
                            pendingDeepLinkId = null
                            openOrderDetailById(targetId)
                        }
                    }
                    .onFailure { err ->
                        holder.showError(err.message ?: "Failed to load orders")
                    }
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderList() {
        val flagged = orders.count { it.optString("flag").isNotBlank() && it.optString("flag") != "null" }
        val installed = orders.count { it.optString("status") == "installed" }
        val active = orders.count {
            val s = it.optString("status")
            s != "installed" && s != "cancelled" && s != "awaiting_payment"
        }

        holder.setKpis(
            listOf(
                ErpKpiSpec("tot", "Orders", orders.size.toString()),
                ErpKpiSpec("act", "Active", active.toString(), accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("inst", "Installed", installed.toString(), accentColorRes = R.color.dfurn_green),
                ErpKpiSpec("flg", "Flagged", flagged.toString(), accentColorRes = R.color.dfurn_red)
            )
        )

        holder.setChips(
            buckets.map { (id, lbl) ->
                ErpChipSpec(id, lbl, activeBucket == id) {
                    activeBucket = id
                    renderList()
                }
            }
        )

        val filtered = orders.filter { o ->
            val flag = o.optString("flag").takeIf { it.isNotBlank() && it != "null" }
            val status = o.optString("status")
            val matchBucket = when (activeBucket) {
                "all" -> true
                "flagged" -> flag != null
                else -> status == activeBucket
            }
            if (!matchBucket) return@filter false
            if (searchQuery.isBlank()) return@filter true
            val hay = "${o.optString("id")} ${o.optString("customerName")} ${o.optString("mobile")}"
            hay.lowercase().contains(searchQuery)
        }

        val ctx = holder.root.context
        val cards = filtered.map { o ->
            val id = o.optString("id")
            val name = o.optString("customerName").ifBlank { "Customer" }
            val mobile = o.optString("mobile")
            val status = o.optString("status")
            val flag = o.optString("flag").takeIf { it.isNotBlank() && it != "null" }
            val pillLabel = if (flag != null) "Flag: $flag" else orderStatusLabel(status)
            val tone = when {
                flag != null || status == "cancelled" -> ErpBadgeTone.RED
                status == "installed" -> ErpBadgeTone.GREEN
                status == "awaiting_payment" -> ErpBadgeTone.NEUTRAL
                else -> ErpBadgeTone.ORANGE
            }
            val totalInr = o.optDouble("totalPaise", 0.0) / 100.0
            val installDate = o.optString("installDate").takeIf { it.isNotBlank() && it != "null" }

            val actions = mutableListOf<ErpCardAction>()
            if (mobile.isNotBlank()) {
                actions.add(ErpCardAction("Call") { ErpUiUtils.dialPhone(ctx, mobile) })
            }
            actions.add(ErpCardAction("Manage", isPrimary = true) { openOrderDetailById(id) })

            ErpCardModel(
                id = id,
                title = name,
                metaLine = "$id · $mobile",
                primaryPill = pillLabel,
                primaryPillTone = tone,
                leftValue = ErpUiUtils.formatInr(totalInr),
                rightValue = installDate?.let { "Install $it" } ?: "Slot TBD",
                actions = actions,
                onCardClick = { openOrderDetailById(id) }
            )
        }

        holder.showList(cards, "No D2C orders match", "Adjust status bucket or create a showroom order.")
    }

    private fun openOrderDetailById(orderId: String) {
        val ctx = holder.root.context
        scope.launch {
            holder.setLoading(true)
            try {
                val encoded = URLEncoder.encode(orderId, "UTF-8")
                ErpApiGateway.getJson("/api/d2c-admin/orders/$encoded")
                    .onSuccess { res ->
                        val order = res.optJSONObject("order") ?: res
                        showOrderSheet(order)
                    }
                    .onFailure { err ->
                        Toast.makeText(ctx, err.message ?: "Could not load order", Toast.LENGTH_SHORT).show()
                    }
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun showOrderSheet(order: JSONObject) {
        val ctx = holder.root.context
        val id = order.optString("id")
        val encoded = URLEncoder.encode(id, "UTF-8")
        val name = order.optString("customerName")
        val mobile = order.optString("mobile")
        val status = order.optString("status")
        val flag = order.optString("flag").takeIf { it.isNotBlank() && it != "null" }
        val totalPaise = order.optDouble("totalPaise", 0.0)
        val paidPaise = order.optDouble("paidPaise", 0.0)
        val refundedPaise = order.optDouble("refundedPaise", 0.0)
        val canEdit = host.session.hasPermission("d2c.orders")
        val canRefund = host.session.hasPermission("d2c.refunds")
        val isSuperAdmin = host.session.role.equals("SUPER_ADMIN", ignoreCase = true)

        val sheet = ErpSheetBuilder(ctx)
            .setHeader(id, name, "Status: ${orderStatusLabel(status)} · Paid ${ErpUiUtils.formatInr(paidPaise / 100.0)}")

        if (flag != null && canEdit) {
            sheet.addSectionCard("Payment Review Flag: $flag") { body ->
                val etFlagNote = sheet.addTextInput(body, "Verification Note", "", "UTR / Razorpay confirmation reference")
                sheet.addActionButton(body, "Mark Payment Checked & Clear Flag", ErpBadgeTone.ORANGE) {
                    val note = etFlagNote.text.toString().trim()
                    if (note.isBlank()) {
                        Toast.makeText(ctx, "Verification note required", Toast.LENGTH_SHORT).show()
                        return@addActionButton
                    }
                    scope.launch {
                        ErpApiGateway.patchJson(
                            "/api/d2c-admin/orders/$encoded",
                            JSONObject().put("action", "mark_checked").put("note", note)
                        ).onSuccess {
                            Toast.makeText(ctx, "Flag cleared", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }.onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }

        val lines = order.optJSONArray("lines") ?: JSONArray()
        sheet.addSectionCard("Order Items & Totals") { body ->
            for (i in 0 until lines.length()) {
                val l = lines.optJSONObject(i) ?: continue
                sheet.addKeyValueRow(
                    body,
                    "${l.optInt("qty", 1)}x ${l.optString("title")}",
                    ErpUiUtils.formatInr(l.optDouble("linePaise", 0.0) / 100.0)
                )
            }
            sheet.addKeyValueRow(body, "Order Total", ErpUiUtils.formatInr(totalPaise / 100.0))
            sheet.addKeyValueRow(body, "Paid", ErpUiUtils.formatInr(paidPaise / 100.0))
            if (refundedPaise > 0) {
                sheet.addKeyValueRow(body, "Refunded", ErpUiUtils.formatInr(refundedPaise / 100.0))
            }
            if (mobile.isNotBlank()) {
                sheet.addActionButton(body, "Call Customer", ErpBadgeTone.BLACK, outlined = true) {
                    ErpUiUtils.dialPhone(ctx, mobile)
                }
            }
        }

        val docs = order.optJSONArray("documents") ?: JSONArray()
        if (docs.length() > 0) {
            sheet.addSectionCard("GST Invoices & Documents (${docs.length()})") { body ->
                for (i in 0 until docs.length()) {
                    val doc = docs.optJSONObject(i) ?: continue
                    val docId = doc.optString("id")
                    val docNum = doc.optString("number")
                    val kind = doc.optString("kind").uppercase()
                    sheet.addActionButton(body, "Open $kind · $docNum PDF", ErpBadgeTone.ORANGE, outlined = true) {
                        scope.launch {
                            ErpPdfHelper.downloadAndOpenRemotePdf(
                                ctx,
                                "/api/d2c-admin/documents/$docId/pdf",
                                "${kind}_$docNum.pdf"
                            ).onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "PDF unavailable", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                }
            }
        }

        if (canEdit) {
            sheet.addSectionCard("Fulfillment & Notes") { body ->
                val next = nextOrderStatus(status)
                if (next != null && flag == null) {
                    sheet.addActionButton(body, "Move to ${orderStatusLabel(next)}", ErpBadgeTone.ORANGE) {
                        scope.launch {
                            ErpApiGateway.patchJson(
                                "/api/d2c-admin/orders/$encoded",
                                JSONObject().put("action", "move_status").put("toStatus", next)
                            ).onSuccess {
                                Toast.makeText(ctx, "Moved to ${orderStatusLabel(next)}", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }.onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Transition failed", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                }

                val hasJob = order.optString("erpJobOrderId").let { it.isNotBlank() && it != "null" }
                if (!hasJob && status != "awaiting_payment" && status != "cancelled") {
                    sheet.addActionButton(body, "Sync to Factory Job Order", ErpBadgeTone.BLACK, outlined = true) {
                        scope.launch {
                            ErpApiGateway.postJson("/api/d2c-admin/orders/$encoded/sync-job", JSONObject())
                                .onSuccess {
                                    Toast.makeText(ctx, "Synced to ERP JobOrder", Toast.LENGTH_SHORT).show()
                                    sheet.dialog.dismiss()
                                    onRefresh()
                                }
                                .onFailure { err ->
                                    Toast.makeText(ctx, err.message ?: "Sync failed", Toast.LENGTH_SHORT).show()
                                }
                        }
                    }
                }

                val etNote = sheet.addTextInput(body, "Internal Order Note", "", "Add production or delivery note...")
                sheet.addActionButton(body, "Save Note", ErpBadgeTone.BLACK) {
                    val txt = etNote.text.toString().trim()
                    if (txt.isBlank()) return@addActionButton
                    scope.launch {
                        ErpApiGateway.patchJson(
                            "/api/d2c-admin/orders/$encoded",
                            JSONObject().put("action", "add_note").put("text", txt)
                        ).onSuccess {
                            Toast.makeText(ctx, "Note added", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }.onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }

        val refundablePaise = (paidPaise - refundedPaise).coerceAtLeast(0.0)
        if (canRefund && refundablePaise > 0) {
            sheet.addSectionCard("Refund (${if (isSuperAdmin) "Unlimited" else "Up to Rs 5,000"})") { body ->
                val defaultInr = (refundablePaise / 100.0).toInt().toString()
                val etRefundInr = sheet.addTextInput(body, "Refund Amount (INR)", defaultInr, "", InputType.TYPE_CLASS_NUMBER)
                val etReason = sheet.addTextInput(body, "Refund Reason", "", "Reason for refund")
                sheet.addActionButton(body, "Issue Razorpay Refund & Credit Note", ErpBadgeTone.RED) {
                    val inr = etRefundInr.text.toString().toDoubleOrNull() ?: 0.0
                    val reason = etReason.text.toString().trim()
                    if (inr <= 0 || reason.isBlank()) {
                        Toast.makeText(ctx, "Amount and reason required", Toast.LENGTH_SHORT).show()
                        return@addActionButton
                    }
                    scope.launch {
                        ErpApiGateway.postJson(
                            "/api/d2c-admin/orders/$encoded/refund",
                            JSONObject()
                                .put("amountInr", inr)
                                .put("reason", reason)
                                .put("cancelOrder", inr * 100 >= refundablePaise)
                        ).onSuccess {
                            Toast.makeText(ctx, "Refund issued & Credit Note generated", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }.onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Refund failed", Toast.LENGTH_LONG).show()
                        }
                    }
                }
            }
        }

        if (isSuperAdmin && status != "cancelled" && status != "installed") {
            sheet.addSectionCard("Super Admin Cancellation") { body ->
                val etCancel = sheet.addTextInput(body, "Cancel Reason", "", "Reason for cancellation")
                sheet.addActionButton(body, "Cancel Order & Release Stock", ErpBadgeTone.RED, outlined = true) {
                    val reason = etCancel.text.toString().trim()
                    if (reason.isBlank()) {
                        Toast.makeText(ctx, "Cancellation reason required", Toast.LENGTH_SHORT).show()
                        return@addActionButton
                    }
                    scope.launch {
                        ErpApiGateway.patchJson(
                            "/api/d2c-admin/orders/$encoded",
                            JSONObject().put("action", "cancel_order").put("reason", reason)
                        ).onSuccess {
                            Toast.makeText(ctx, "Order cancelled", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }.onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }

        sheet.show()
    }

    private fun showCreateOrderSheet() {
        val ctx = holder.root.context
        val sheet = ErpSheetBuilder(ctx).setHeader("NEW SHOWROOM ORDER", "Create D2C / Showroom Order")
        sheet.addSectionCard("Customer & Item Details") { body ->
            val etName = sheet.addTextInput(body, "Customer Name", "", "Full name")
            val etMobile = sheet.addTextInput(body, "10-digit Mobile", "", "9876543210", InputType.TYPE_CLASS_PHONE)
            val etAddr = sheet.addTextInput(body, "Delivery Address", "", "Street, city")
            val etItem = sheet.addTextInput(body, "Item Title / SKU", "", "e.g. Executive Desk + Pedestal")
            val etQty = sheet.addTextInput(body, "Quantity", "1", "1", InputType.TYPE_CLASS_NUMBER)
            val etPrice = sheet.addTextInput(body, "Unit Price (INR)", "", "e.g. 24500", InputType.TYPE_CLASS_NUMBER)
            val etDate = sheet.addTextInput(body, "Install Date (Optional YYYY-MM-DD)", "")

            sheet.addActionButton(body, "Create & Confirm Order", ErpBadgeTone.ORANGE) {
                val payload = JSONObject()
                    .put("customerName", etName.text.toString().trim())
                    .put("mobile", etMobile.text.toString().trim())
                    .put("addressLine1", etAddr.text.toString().trim())
                    .put("itemTitle", etItem.text.toString().trim())
                    .put("qty", etQty.text.toString().toIntOrNull() ?: 1)
                    .put("unitInr", etPrice.text.toString().toIntOrNull() ?: 0)
                    .put("markPaid", true)
                val dt = etDate.text.toString().trim()
                if (dt.isNotBlank()) payload.put("installDate", dt)

                scope.launch {
                    ErpApiGateway.postJson("/api/d2c-admin/orders", payload)
                        .onSuccess { res ->
                            val id = res.optJSONObject("order")?.optString("id").orEmpty()
                            Toast.makeText(ctx, "Created Order $id", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }
                        .onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Could not create order", Toast.LENGTH_LONG).show()
                        }
                }
            }
        }
        sheet.show()
    }

    private fun orderStatusLabel(status: String): String {
        return when (status) {
            "awaiting_payment" -> "Awaiting Payment"
            "confirmed" -> "Confirmed"
            "in_production" -> "In Production"
            "ready_to_ship" -> "Ready to Ship"
            "out_for_installation" -> "Out for Install"
            "installed" -> "Installed"
            "cancelled" -> "Cancelled"
            else -> status
        }
    }

    private fun nextOrderStatus(status: String): String? {
        return when (status) {
            "confirmed" -> "in_production"
            "in_production" -> "ready_to_ship"
            "ready_to_ship" -> "out_for_installation"
            "out_for_installation" -> "installed"
            else -> null
        }
    }
}
