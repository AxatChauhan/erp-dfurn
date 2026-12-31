package com.dfurn.telephony.erp

import android.content.res.ColorStateList
import android.graphics.Typeface
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleCoroutineScope
import com.dfurn.telephony.R
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class HomeAndModulesController(
    override val moduleId: ErpModuleId,
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    private lateinit var holder: ErpModuleShellHolder
    private var notifications: List<JSONObject> = emptyList()
    private var unreadCount: Int = 0
    private var searchResults: List<JSONObject> = emptyList()
    private var currentQuery: String = ""
    private var searchJob: Job? = null
    private var statEnquiries: String = "-"
    private var statQuotes: String = "-"
    private var statDeliveries: String = "-"
    private var statJobs: String = "-"
    private var statStock: String = "-"

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        if (moduleId == ErpModuleId.HOME) {
            holder.configureHeader(
                title = "Command Center",
                subtitle = "Global search, alerts & RBAC workspace",
                primaryActionLabel = "All Modules",
                onPrimaryAction = { host.openModule(ErpModuleId.MODULES) },
                onRefresh = { onRefresh() }
            )
            holder.enableSearch("Search orders, jobs, quotes, enquiries, clients...") { q ->
                currentQuery = q.trim()
                searchJob?.cancel()
                if (currentQuery.length < 2) {
                    searchResults = emptyList()
                    renderHome()
                    return@enableSearch
                }
                searchJob = scope.launch {
                    delay(280L)
                    val res = ErpApiGateway.getJson("/api/erp-search?q=${java.net.URLEncoder.encode(currentQuery, "UTF-8")}")
                    res.onSuccess { obj ->
                        val arr = obj.optJSONArray("items") ?: JSONArray()
                        searchResults = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                        renderHome()
                    }
                }
            }
        } else {
            holder.configureHeader(
                title = "ERP Modules",
                subtitle = "${host.session.role} · Permitted workspaces",
                primaryActionLabel = "Command Center",
                onPrimaryAction = { host.openModule(ErpModuleId.HOME) },
                onRefresh = { renderModulesDirectory() }
            )
            holder.hideSearch()
        }
        return view
    }

    override fun onShow(deepLinkEntityId: String?) {
        host.updateHeaderStatus("${host.session.role} · Live Sync")
        if (moduleId == ErpModuleId.HOME) {
            renderHome()
            onRefresh()
        } else {
            renderModulesDirectory()
        }
    }

    override fun onRefresh() {
        if (moduleId != ErpModuleId.HOME) {
            renderModulesDirectory()
            return
        }
        holder.setLoading(true)
        scope.launch {
            try {
                coroutineScope {
                    val notifDef = async { ErpApiGateway.getJson("/api/notifications") }
                    val enqDef = if (host.session.hasPermission("enquiries.view")) {
                        async { ErpApiGateway.getJson("/api/enquiries") }
                    } else null
                    val quoteDef = if (host.session.hasPermission("quotations.view")) {
                        async { ErpApiGateway.getJson("/api/quotations") }
                    } else null
                    val delivDef = if (host.session.canAny("d2c.view", "d2c.logistics", "d2c.orders")) {
                        async { ErpApiGateway.getJson("/api/d2c-admin/logistics") }
                    } else null
                    val jobDef = if (host.session.canAny("jobOrders.view", "d2c.orders")) {
                        async { ErpApiGateway.getJson("/api/job-orders") }
                    } else null
                    val invDef = if (host.session.hasPermission("inventory.view")) {
                        async { ErpApiGateway.getJson("/api/inventory/raw-materials") }
                    } else null

                    notifDef.await().onSuccess { obj ->
                        val arr = obj.optJSONArray("items") ?: JSONArray()
                        notifications = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                        unreadCount = obj.optInt("unreadCount", 0)
                    }
                    enqDef?.await()?.onSuccess { obj ->
                        val tallies = obj.optJSONObject("tallies")
                        val open = (tallies?.optInt("New", 0) ?: 0) +
                            (tallies?.optInt("Qualified", 0) ?: 0) +
                            (tallies?.optInt("Quoted", 0) ?: 0)
                        statEnquiries = "$open open"
                    }
                    quoteDef?.await()?.onSuccess { obj ->
                        val counts = obj.optJSONObject("counts")
                        val pending = (counts?.optInt("Verification Required", 0) ?: 0) +
                            (counts?.optInt("Admin Approval Required", 0) ?: 0)
                        statQuotes = "$pending review"
                    }
                    delivDef?.await()?.onSuccess { obj ->
                        val kpis = obj.optJSONObject("kpis")
                        val today = kpis?.optInt("todayCount", 0) ?: 0
                        val active = (kpis?.optInt("inTransitOrSiteCount", 0) ?: 0) + (kpis?.optInt("unassignedCount", 0) ?: 0)
                        statDeliveries = "$today today / $active active"
                    }
                    jobDef?.await()?.onSuccess { obj ->
                        val arr = obj.optJSONArray("jobOrders") ?: obj.optJSONArray("items") ?: JSONArray()
                        var active = 0
                        for (i in 0 until arr.length()) {
                            val st = arr.optJSONObject(i)?.optString("status").orEmpty()
                            if (st != "Completed" && st != "Cancelled") active++
                        }
                        statJobs = "$active active"
                    }
                    invDef?.await()?.onSuccess { obj ->
                        val arr = obj.optJSONArray("materials") ?: obj.optJSONArray("items") ?: JSONArray()
                        statStock = "${arr.length()} items"
                    }
                }
            } finally {
                holder.setLoading(false)
                renderHome()
            }
        }
    }

    private fun renderHome() {
        val ctx = holder.root.context
        val session = host.session
        val kpis = mutableListOf<ErpKpiSpec>()
        kpis.add(ErpKpiSpec("alerts", "Unread Alerts", unreadCount.toString(), accentColorRes = R.color.dfurn_orange))
        if (session.hasPermission("enquiries.view")) {
            kpis.add(ErpKpiSpec("enq", "Enquiries", statEnquiries) { host.openModule(ErpModuleId.ENQUIRIES) })
        }
        if (session.hasPermission("quotations.view")) {
            kpis.add(ErpKpiSpec("quotes", "Quotes", statQuotes) { host.openModule(ErpModuleId.QUOTATIONS) })
        }
        if (session.canAny("d2c.view", "d2c.logistics", "d2c.orders")) {
            kpis.add(ErpKpiSpec("deliv", "Deliveries", statDeliveries) { host.openModule(ErpModuleId.DELIVERY) })
        }
        if (session.canAny("jobOrders.view", "d2c.orders")) {
            kpis.add(ErpKpiSpec("jobs", "Job Orders", statJobs) { host.openModule(ErpModuleId.JOB_ORDERS) })
        }
        holder.setKpis(kpis)

        holder.showCustomSections { container ->
            // 1. Black Hero Banner
            val heroCard = MaterialCardView(ctx).apply {
                radius = ErpUiUtils.dp(ctx, 14).toFloat()
                cardElevation = 0f
                setCardBackgroundColor(ContextCompat.getColor(ctx, R.color.dfurn_black))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = ErpUiUtils.dp(ctx, 12) }
            }
            val heroInner = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                val p = ErpUiUtils.dp(ctx, 16)
                setPadding(p, p, p, p)
            }
            val badgeTv = TextView(ctx).apply {
                text = "D'FURN ERP · ${session.role}"
                textSize = 10.5f
                setTypeface(null, Typeface.BOLD)
                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_orange))
            }
            val welcomeTv = TextView(ctx).apply {
                text = "Welcome, ${session.name}"
                textSize = 18f
                setTypeface(null, Typeface.BOLD)
                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_card))
                setPadding(0, ErpUiUtils.dp(ctx, 4), 0, ErpUiUtils.dp(ctx, 4))
            }
            val subTv = TextView(ctx).apply {
                text = "Native mobile ERP workspace aligned with live cloud permissions."
                textSize = 12f
                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_border))
                setPadding(0, 0, 0, ErpUiUtils.dp(ctx, 10))
            }
            val jumpTarget = ErpRbacNavigator.resolvePermittedModules(session)
                .firstOrNull { it != ErpModuleId.HOME && it != ErpModuleId.MODULES }
                ?: ErpModuleId.MODULES
            val jumpBtn = MaterialButton(ctx).apply {
                text = "Open ${jumpTarget.title}"
                isAllCaps = false
                textSize = 12.5f
                setTypeface(null, Typeface.BOLD)
                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_card))
                backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(ctx, R.color.dfurn_orange))
                cornerRadius = ErpUiUtils.dp(ctx, 10)
                setOnClickListener { host.openModule(jumpTarget) }
            }
            heroInner.addView(badgeTv)
            heroInner.addView(welcomeTv)
            heroInner.addView(subTv)
            heroInner.addView(jumpBtn)
            heroCard.addView(heroInner)
            container.addView(heroCard)

            // 2. Search Results if active
            if (currentQuery.length >= 2) {
                val searchCard = ErpUiUtils.buildSectionCard(
                    ctx,
                    "Search Results (${searchResults.size})",
                    "Matches across permitted ERP modules for \"$currentQuery\""
                ) { body ->
                    if (searchResults.isEmpty()) {
                        val emptyTv = TextView(ctx).apply {
                            text = "No matching records found."
                            textSize = 12f
                            setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_text_muted))
                        }
                        body.addView(emptyTv)
                    } else {
                        searchResults.forEach { item ->
                            addSearchOrNotifRow(
                                body = body,
                                title = "[${item.optString("kind")}] ${item.optString("title")}",
                                subtitle = "${item.optString("subtitle")} · ${item.optString("badge")}",
                                isUnread = false
                            ) {
                                val appHref = item.optString("appHref")
                                val target = ErpRbacNavigator.moduleForRoute(appHref) ?: ErpModuleId.HOME
                                host.openModule(target, item.optString("id").takeIf { it.isNotBlank() })
                            }
                        }
                    }
                }
                container.addView(searchCard)
            }

            // 3. Notifications Card
            val notifCard = ErpUiUtils.buildSectionCard(
                ctx,
                "In-App Alerts & Notifications",
                if (unreadCount > 0) "$unreadCount unread alert(s)" else "All caught up"
            ) { body ->
                if (unreadCount > 0) {
                    val markAllBtn = MaterialButton(
                        ctx,
                        null,
                        com.google.android.material.R.attr.materialButtonOutlinedStyle
                    ).apply {
                        text = "Mark All Read"
                        isAllCaps = false
                        textSize = 11.5f
                        setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_black))
                        strokeColor = ColorStateList.valueOf(ContextCompat.getColor(ctx, R.color.dfurn_border))
                        cornerRadius = ErpUiUtils.dp(ctx, 8)
                        setOnClickListener { markAllNotificationsRead() }
                    }
                    body.addView(markAllBtn)
                }
                if (notifications.isEmpty()) {
                    val noneTv = TextView(ctx).apply {
                        text = "No recent notifications."
                        textSize = 12f
                        setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_text_muted))
                    }
                    body.addView(noneTv)
                } else {
                    notifications.take(10).forEach { n ->
                        val unread = !n.optBoolean("isRead", false)
                        val route = n.optString("route").ifBlank { n.optString("href") }
                        addSearchOrNotifRow(
                            body = body,
                            title = n.optString("title").ifBlank { "ERP Alert" },
                            subtitle = "${n.optString("body")} · ${ErpUiUtils.formatDateIst(n.optString("createdAt"))}",
                            isUnread = unread
                        ) {
                            markNotificationRead(n.optString("id"))
                            val mod = ErpRbacNavigator.resolveNotificationRoute(
                                mapOf("route" to route, "href" to n.optString("href"))
                            ).let { ErpRbacNavigator.moduleForRoute(it) }
                            if (mod != null && mod != ErpModuleId.HOME) {
                                host.openModule(mod, n.optString("entityId").takeIf { it.isNotBlank() && it != "null" })
                            }
                        }
                    }
                }
            }
            container.addView(notifCard)

            // 4. Permitted Modules Quick Grid
            val permitted = ErpRbacNavigator.resolvePermittedModules(session).filter { it != ErpModuleId.HOME }
            val modCard = ErpUiUtils.buildSectionCard(
                ctx,
                "Quick Modules (${permitted.size})",
                "Tap any workspace to open"
            ) { body ->
                addModuleButtons(body, permitted)
            }
            container.addView(modCard)
        }
    }

    private fun renderModulesDirectory() {
        val ctx = holder.root.context
        val session = host.session
        val permitted = ErpRbacNavigator.resolvePermittedModules(session)
        val grouped = permitted.groupBy { it.group }

        holder.setKpis(
            listOf(
                ErpKpiSpec("role", "Role", session.role),
                ErpKpiSpec("mods", "Enabled Modules", permitted.size.toString(), accentColorRes = R.color.dfurn_orange)
            )
        )

        holder.showCustomSections { container ->
            grouped.forEach { (groupName, list) ->
                val card = ErpUiUtils.buildSectionCard(ctx, groupName) { body ->
                    addModuleButtons(body, list)
                }
                container.addView(card)
            }

            val accountCard = ErpUiUtils.buildSectionCard(
                ctx,
                "Session & Account",
                "${session.name} (@${session.username})"
            ) { body ->
                val logoutBtn = MaterialButton(ctx).apply {
                    text = "Sign Out"
                    isAllCaps = false
                    textSize = 13f
                    setTypeface(null, Typeface.BOLD)
                    setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_card))
                    backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(ctx, R.color.dfurn_red))
                    cornerRadius = ErpUiUtils.dp(ctx, 10)
                    setOnClickListener { host.performLogout() }
                }
                body.addView(logoutBtn)
            }
            container.addView(accountCard)
        }
    }

    private fun addModuleButtons(parent: LinearLayout, modules: List<ErpModuleId>) {
        val ctx = parent.context
        modules.forEachIndexed { idx, mod ->
            val row = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = android.view.Gravity.CENTER_VERTICAL
                setPadding(ErpUiUtils.dp(ctx, 10), ErpUiUtils.dp(ctx, 10), ErpUiUtils.dp(ctx, 10), ErpUiUtils.dp(ctx, 10))
                setBackgroundResource(R.drawable.bg_pill_outline)
                isClickable = true
                isFocusable = true
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    if (idx > 0) topMargin = ErpUiUtils.dp(ctx, 6)
                }
                setOnClickListener { host.openModule(mod) }
            }
            val textCol = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val tTv = TextView(ctx).apply {
                text = mod.title
                textSize = 13.5f
                setTypeface(null, Typeface.BOLD)
                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_black))
            }
            val sTv = TextView(ctx).apply {
                text = mod.subtitle
                textSize = 11f
                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_text_muted))
            }
            textCol.addView(tTv)
            textCol.addView(sTv)
            val goTv = TextView(ctx).apply {
                text = "Open >"
                textSize = 11.5f
                setTypeface(null, Typeface.BOLD)
                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_orange))
            }
            row.addView(textCol)
            row.addView(goTv)
            parent.addView(row)
        }
    }

    private fun addSearchOrNotifRow(
        body: LinearLayout,
        title: String,
        subtitle: String,
        isUnread: Boolean,
        onClick: () -> Unit
    ) {
        val ctx = body.context
        val row = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(ErpUiUtils.dp(ctx, 10), ErpUiUtils.dp(ctx, 8), ErpUiUtils.dp(ctx, 10), ErpUiUtils.dp(ctx, 8))
            setBackgroundResource(if (isUnread) R.drawable.bg_kpi_active else R.drawable.bg_pill_outline)
            isClickable = true
            isFocusable = true
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = ErpUiUtils.dp(ctx, 6)
            }
            setOnClickListener { onClick() }
        }
        val tTv = TextView(ctx).apply {
            text = ErpUiUtils.sanitizeText(title)
            textSize = 12.5f
            setTypeface(null, Typeface.BOLD)
            setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_black))
        }
        val sTv = TextView(ctx).apply {
            text = ErpUiUtils.sanitizeText(subtitle)
            textSize = 11f
            setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_text_secondary))
        }
        row.addView(tTv)
        row.addView(sTv)
        body.addView(row)
    }

    private fun markNotificationRead(id: String) {
        if (id.isBlank()) return
        scope.launch {
            ErpApiGateway.patchJson("/api/notifications", JSONObject().put("id", id))
            onRefresh()
        }
    }

    private fun markAllNotificationsRead() {
        scope.launch {
            ErpApiGateway.patchJson("/api/notifications", JSONObject().put("markAllRead", true))
                .onSuccess {
                    Toast.makeText(holder.root.context, "Notifications cleared", Toast.LENGTH_SHORT).show()
                    onRefresh()
                }
        }
    }
}
