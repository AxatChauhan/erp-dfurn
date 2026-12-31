package com.dfurn.telephony.erp

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import com.dfurn.telephony.LoggedInUserSession
import java.io.File

enum class ErpModuleId(
    val route: String,
    val title: String,
    val shortLabel: String,
    val group: String,
    val subtitle: String
) {
    HOME("/app", "Command Center", "Home", "Overview", "KPIs, alerts & search"),
    LEADS("/app/leads", "Leads CRM", "Leads", "Sales & CRM", "Calls, recordings & pipeline"),
    ENQUIRIES("/app/enquiries", "Enquiries", "Enquiries", "Sales & CRM", "Scope, stages & PDF"),
    QUOTATIONS("/app/quotations", "Quotations", "Quotes", "Sales & CRM", "Approvals, GST & PDF"),
    CLIENTS("/app/clients", "Clients", "Clients", "Sales & CRM", "B2B, B2C & GSTIN"),
    DELIVERY("/app/delivery", "Delivery & Install", "Delivery", "Operations", "Crew, OTP & site photos"),
    ORDERS("/app/orders", "D2C Orders", "Orders", "Operations", "Status, invoices & refunds"),
    JOB_ORDERS("/app/jobs", "Job Orders", "Jobs", "Operations", "BOM, procurement & floor"),
    INVENTORY("/app/inventory", "Inventory", "Stock", "Factory & Admin", "Raw, FG & BOM alerts"),
    PRODUCTS("/app/products", "Products", "Products", "Factory & Admin", "D2C pricing & catalog"),
    HRM("/app/hrm", "HRM & Attendance", "HRM", "Factory & Admin", "Punches & staff directory"),
    D2C_ADMIN("/app/d2c", "D2C Storefront", "D2C", "Factory & Admin", "Coupons, CMS & support"),
    USERS("/app/users", "Users & Access", "Users", "Factory & Admin", "Accounts & RBAC"),
    MODULES("/app/more", "All Modules", "Modules", "Overview", "Permitted ERP modules");
}

interface ErpHostBridge {
    val session: LoggedInUserSession
    fun openModule(moduleId: ErpModuleId, deepLinkEntityId: String? = null)
    fun updateHeaderStatus(subtitle: String)
    fun requestImagePick(onPicked: (File) -> Unit)
    fun performLogout()
}

interface ErpModuleController {
    val moduleId: ErpModuleId
    fun createView(inflater: LayoutInflater, parent: ViewGroup): View
    fun onShow(deepLinkEntityId: String? = null)
    fun onRefresh()
}

object ErpRbacNavigator {
    fun isModulePermitted(id: ErpModuleId, session: LoggedInUserSession): Boolean {
        val isSuperAdmin = session.role.equals("SUPER_ADMIN", ignoreCase = true)
        return when (id) {
            ErpModuleId.HOME, ErpModuleId.MODULES -> session.canUseMobileApp
            ErpModuleId.LEADS -> session.hasPermission("leads.view")
            ErpModuleId.ENQUIRIES -> session.hasPermission("enquiries.view")
            ErpModuleId.QUOTATIONS -> session.hasPermission("quotations.view")
            ErpModuleId.CLIENTS -> session.hasPermission("clients.view")
            ErpModuleId.DELIVERY -> session.canAny("d2c.view", "d2c.logistics", "d2c.orders")
            ErpModuleId.ORDERS -> session.canAny("d2c.view", "d2c.orders")
            ErpModuleId.JOB_ORDERS -> session.canAny("jobOrders.view", "d2c.orders")
            ErpModuleId.INVENTORY -> session.canAny("inventory.view", "d2c.view", "d2c.inventory")
            ErpModuleId.PRODUCTS -> session.canAny("products.catalogue", "d2c.catalog", "d2c.view")
            ErpModuleId.HRM -> session.canAny("hrm.attendance", "hrm.employees")
            ErpModuleId.D2C_ADMIN -> session.canAny(
                "d2c.view",
                "d2c.analytics",
                "d2c.coupons",
                "d2c.sets",
                "d2c.promotions",
                "d2c.support",
                "d2c.cms"
            )
            ErpModuleId.USERS -> isSuperAdmin
        }
    }

    private val DIRECTORY_ORDER = listOf(
        ErpModuleId.HOME,
        ErpModuleId.LEADS,
        ErpModuleId.DELIVERY,
        ErpModuleId.ORDERS,
        ErpModuleId.JOB_ORDERS,
        ErpModuleId.ENQUIRIES,
        ErpModuleId.QUOTATIONS,
        ErpModuleId.CLIENTS,
        ErpModuleId.INVENTORY,
        ErpModuleId.PRODUCTS,
        ErpModuleId.HRM,
        ErpModuleId.D2C_ADMIN,
        ErpModuleId.USERS
    )

    fun resolvePermittedModules(session: LoggedInUserSession): List<ErpModuleId> {
        return DIRECTORY_ORDER.filter { isModulePermitted(it, session) }
    }

    private val MIDDLE_TAB_CANDIDATES = listOf(
        ErpModuleId.LEADS,
        ErpModuleId.DELIVERY,
        ErpModuleId.ENQUIRIES,
        ErpModuleId.QUOTATIONS,
        ErpModuleId.ORDERS,
        ErpModuleId.INVENTORY,
        ErpModuleId.PRODUCTS,
        ErpModuleId.HRM,
        ErpModuleId.CLIENTS,
        ErpModuleId.JOB_ORDERS
    )

    fun resolveBottomNavTabs(session: LoggedInUserSession): List<ErpModuleId> {
        val tabs = mutableListOf(ErpModuleId.HOME)
        for (candidate in MIDDLE_TAB_CANDIDATES) {
            if (tabs.size >= 4) break
            if (isModulePermitted(candidate, session)) {
                tabs.add(candidate)
            }
        }
        tabs.add(ErpModuleId.MODULES)
        return tabs
    }

    fun moduleForRoute(rawRoute: String?): ErpModuleId? {
        val route = sanitizeAppRoute(rawRoute) ?: return null
        return when {
            route == "/app" -> ErpModuleId.HOME
            route.startsWith("/app/leads") -> ErpModuleId.LEADS
            route.startsWith("/app/enquiries") -> ErpModuleId.ENQUIRIES
            route.startsWith("/app/quotations") -> ErpModuleId.QUOTATIONS
            route.startsWith("/app/clients") -> ErpModuleId.CLIENTS
            route.startsWith("/app/delivery") -> ErpModuleId.DELIVERY
            route.startsWith("/app/orders") -> ErpModuleId.ORDERS
            route.startsWith("/app/jobs") -> ErpModuleId.JOB_ORDERS
            route.startsWith("/app/inventory") -> ErpModuleId.INVENTORY
            route.startsWith("/app/products") -> ErpModuleId.PRODUCTS
            route.startsWith("/app/hrm") -> ErpModuleId.HRM
            route.startsWith("/app/d2c") -> ErpModuleId.D2C_ADMIN
            route.startsWith("/app/users") -> ErpModuleId.USERS
            route.startsWith("/app/more") -> ErpModuleId.MODULES
            else -> null
        }
    }

    fun resolveDefaultModule(
        session: LoggedInUserSession,
        openLeadId: String?,
        openRoute: String?
    ): ErpModuleId {
        if (!openLeadId.isNullOrBlank() && isModulePermitted(ErpModuleId.LEADS, session)) {
            return ErpModuleId.LEADS
        }
        val requested = moduleForRoute(openRoute)
        if (requested != null && isModulePermitted(requested, session)) {
            return requested
        }
        if (isModulePermitted(ErpModuleId.LEADS, session)) {
            return ErpModuleId.LEADS
        }
        val firstOperational = MIDDLE_TAB_CANDIDATES.firstOrNull { isModulePermitted(it, session) }
        return firstOperational ?: ErpModuleId.HOME
    }

    fun sanitizeAppRoute(raw: String?): String? {
        val candidate = raw?.trim()?.takeIf { it.isNotBlank() } ?: return null
        if (!candidate.startsWith("/app")) return null
        if (candidate.length > 4) {
            val next = candidate[4]
            if (next != '/' && next != '?' && next != '#') return null
        }
        if (candidate.contains("..") ||
            candidate.contains("//") ||
            candidate.contains('\\') ||
            candidate.contains("://") ||
            candidate.contains('\r') ||
            candidate.contains('\n')
        ) {
            return null
        }
        val lower = candidate.lowercase()
        if (lower.contains("%2e") || lower.contains("%2f") || lower.contains("%5c") ||
            lower.contains("%0d") || lower.contains("%0a")
        ) {
            return null
        }
        return candidate
    }

    fun resolveNotificationRoute(data: Map<String, String?>): String {
        sanitizeAppRoute(data["route"])?.let { return it }
        val href = data["href"]?.trim() ?: ""
        sanitizeAppRoute(href)?.let { return it }
        return when {
            href.startsWith("/d2c/logistics") -> "/app/delivery"
            href.startsWith("/d2c/orders") -> "/app/orders"
            href.startsWith("/d2c") -> "/app/d2c"
            href.startsWith("/inventory") -> "/app/inventory"
            href.startsWith("/enquiries") -> "/app/enquiries"
            href.startsWith("/quotations") -> "/app/quotations"
            href.startsWith("/job-orders") -> "/app/jobs"
            href.startsWith("/lead-engine") || href.startsWith("/leads") -> "/app/leads"
            href.startsWith("/clients") -> "/app/clients"
            href.startsWith("/hrm") -> "/app/hrm"
            href.startsWith("/products") -> "/app/products"
            href.startsWith("/users") -> "/app/users"
            !data["leadId"].isNullOrBlank() -> "/app/leads"
            !data["orderId"].isNullOrBlank() -> "/app/orders"
            else -> "/app"
        }
    }
}
