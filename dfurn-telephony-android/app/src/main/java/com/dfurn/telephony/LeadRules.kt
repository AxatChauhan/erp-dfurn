package com.dfurn.telephony

data class ConversionEligibility(
    val allowed: Boolean,
    val reason: String? = null
)

data class StageTransitionCheck(
    val allowed: Boolean,
    val reason: String? = null,
    val isCompletedStep: Boolean = false
)

data class ContactChannelSummary(
    val byCall: Boolean,
    val byText: Boolean,
    val isManual: Boolean,
    val hasContact: Boolean,
    val label: String?
)

data class LeadAuditEntry(
    val timestamp: String,
    val action: String,
    val note: String? = null,
    val previousStatus: String? = null,
    val newStatus: String? = null,
    val changedBy: String? = null,
    val userRole: String? = null
)

data class NormalizedSurveyProduct(
    val productId: String? = null,
    val productCode: String? = null,
    val productName: String,
    val categoryName: String? = null,
    val quantity: Int = 1,
    val l: Int? = null,
    val b: Int? = null,
    val h: Int? = null,
    val unit: String = "mm",
    val dimensionsLabel: String? = null,
    val notes: String? = null,
    val unitPrice: Double? = null,
    val thumbnail: String? = null
)

data class NormalizedSurveyMeasurement(
    val areaName: String,
    val l: String? = null,
    val b: String? = null,
    val h: String? = null,
    val unit: String = "mm",
    val quantity: Int = 1,
    val dimensionsLabel: String? = null,
    val notes: String? = null
)

data class MasterProductSnapshot(
    val id: String,
    val code: String? = null,
    val name: String,
    val baseSellingRate: Double = 0.0,
    val nakedDimensions: String? = null,
    val categoryId: String? = null,
    val thumbnail: String? = null
)

data class LeadContactChannel(
    val number: String,
    val label: String,
    val type: String = "MOBILE"
)

object LeadRules {
    val VALID_STATUSES = listOf(
        "NEW",
        "CONTACTED",
        "INTERESTED",
        "FOLLOW_UP",
        "QUALIFIED",
        "CONVERTED",
        "DISQUALIFIED"
    )

    val LEAD_STAGE_RANK = mapOf(
        "NEW" to 0,
        "CONTACTED" to 1,
        "FOLLOW_UP" to 2,
        "INTERESTED" to 3,
        "QUALIFIED" to 4,
        "CONVERTED" to 5
    )

    fun canTransitionLeadStatus(
        currentStatusRaw: String?,
        nextStatusRaw: String?,
        convertedEnquiryId: String? = null
    ): StageTransitionCheck {
        val currentStatus = currentStatusRaw?.trim()?.uppercase()?.ifBlank { "NEW" } ?: "NEW"
        val nextStatus = nextStatusRaw?.trim()?.uppercase()?.ifBlank { "NEW" } ?: "NEW"

        val isAlreadyConverted = currentStatus == "CONVERTED" || !convertedEnquiryId.isNullOrBlank()
        if (isAlreadyConverted) {
            return StageTransitionCheck(
                allowed = false,
                reason = "Lead is already converted to an Enquiry.",
                isCompletedStep = nextStatus != "DISQUALIFIED"
            )
        }
        if (nextStatus == currentStatus) {
            return StageTransitionCheck(allowed = false, reason = "Lead is already at this stage.")
        }
        if (currentStatus == "DISQUALIFIED") {
            return StageTransitionCheck(allowed = false, reason = "Lead is already marked Not a Fit.")
        }
        if (nextStatus == "DISQUALIFIED") {
            return StageTransitionCheck(allowed = true)
        }

        val currentRank = LEAD_STAGE_RANK[currentStatus] ?: 0
        val targetRank = LEAD_STAGE_RANK[nextStatus]
            ?: return StageTransitionCheck(allowed = false, reason = "Unknown stage: $nextStatus")

        if (targetRank < currentRank) {
            return StageTransitionCheck(
                allowed = false,
                reason = "Progress is already ahead (${statusDisplayLabel(currentStatus)}). Cannot move back to ${statusDisplayLabel(nextStatus)}.",
                isCompletedStep = true
            )
        }
        return StageTransitionCheck(allowed = true)
    }

    fun getLeadContactChannels(
        status: String?,
        contactedAt: String?,
        callsCount: Int,
        outreachCount: Int,
        rawContactChannels: List<String>,
        auditEntries: List<LeadAuditEntry>
    ): ContactChannelSummary {
        val channelSet = rawContactChannels.map { it.trim().uppercase() }.toSet()
        val hasAuditCall = auditEntries.any { it.action.equals("CALL_DISPOSITION", ignoreCase = true) || it.action.equals("CALL_LOG", ignoreCase = true) }
        val hasAuditText = auditEntries.any { it.action.equals("OUTREACH_SENT", ignoreCase = true) }

        val byCall = callsCount > 0 || channelSet.contains("CALL") || hasAuditCall
        val byText = outreachCount > 0 || channelSet.contains("TEXT") || hasAuditText

        val currentStatus = status?.trim()?.uppercase() ?: "NEW"
        val hasAnyStage = !contactedAt.isNullOrBlank() || (currentStatus != "NEW" && currentStatus != "DISQUALIFIED")
        val isManual = !byCall && !byText && hasAnyStage
        val hasContact = byCall || byText || isManual

        val label = when {
            byCall && byText -> "Call & Text"
            byCall -> "By Call"
            byText -> "By Text"
            isManual -> "Manual"
            else -> null
        }
        return ContactChannelSummary(
            byCall = byCall,
            byText = byText,
            isManual = isManual,
            hasContact = hasContact,
            label = label
        )
    }

    fun formatCallOutcomeLabel(outcomeRaw: String?): String {
        return when (outcomeRaw?.trim()?.uppercase()) {
            "INTERESTED_CATALOG" -> "Interested - Sent Catalog"
            "QUOTE_REQUESTED" -> "Interested - Quote Requested"
            "FOLLOW_UP" -> "Needs Follow-Up"
            "BUSY_CALLBACK" -> "Busy - Call Later"
            "GATEKEEPER" -> "Receptionist / Re-routed"
            "NO_ANSWER" -> "No Answer"
            "NOT_ICP", "WRONG_NUMBER", "DISQUALIFIED" -> "Not a Fit / Wrong Number"
            else -> outcomeRaw?.replace("_", " ")?.ifBlank { "Call Logged" } ?: "Call Logged"
        }
    }

    fun isManagerOrAdminRole(role: String?): Boolean {
        val upper = role?.trim()?.uppercase() ?: return false
        return upper == "SUPER_ADMIN" || upper == "MANAGER"
    }

    fun isLeadAnalystRole(role: String?): Boolean {
        val upper = role?.trim()?.uppercase() ?: return false
        return upper.startsWith("LEAD_ANALYST")
    }

    fun canViewTeamTelemetry(role: String?): Boolean {
        return isManagerOrAdminRole(role) || isLeadAnalystRole(role)
    }

    /**
     * Enforces exact website conversion gate:
     * A lead can only convert to an Enquiry after being contacted AND reaching INTERESTED or QUALIFIED status.
     */
    fun canConvertToEnquiry(
        status: String?,
        convertedEnquiryId: String?,
        contactedAt: String?,
        callsCount: Int,
        hasCompletedVisit: Boolean,
        auditEntries: List<LeadAuditEntry>,
        outreachCount: Int = 0
    ): ConversionEligibility {
        if (!convertedEnquiryId.isNullOrBlank()) {
            return ConversionEligibility(false, "Lead is already converted to an Enquiry.")
        }

        val currentStatus = status?.ifBlank { "NEW" } ?: "NEW"
        if (currentStatus != "INTERESTED" && currentStatus != "QUALIFIED") {
            return ConversionEligibility(
                false,
                "Contact the lead and mark Interested before converting to Enquiry."
            )
        }

        val hasContactedAudit = auditEntries.any { entry ->
            entry.newStatus == "CONTACTED" ||
                entry.previousStatus == "CONTACTED" ||
                entry.action == "CALL_DISPOSITION" ||
                entry.action == "OUTREACH_SENT"
        }

        val hasContact = !contactedAt.isNullOrBlank() ||
            callsCount > 0 ||
            outreachCount > 0 ||
            hasCompletedVisit ||
            hasContactedAudit

        if (!hasContact) {
            return ConversionEligibility(
                false,
                "Lead must be contacted first before converting to Enquiry."
            )
        }

        return ConversionEligibility(true, null)
    }

    fun normalizeSurveyProductsFromMaps(rawList: List<Map<String, Any?>>): List<NormalizedSurveyProduct> {
        val out = mutableListOf<NormalizedSurveyProduct>()
        for (prod in rawList) {
            val rawQty = prod["quantity"] ?: prod["qty"] ?: 1
            val quantity = rawQty.toString().toDoubleOrNull()?.toInt()?.coerceAtLeast(1) ?: 1

            @Suppress("UNCHECKED_CAST")
            val dimsMap = prod["dimensions"] as? Map<String, Any?> ?: emptyMap()
            val lVal = dimsMap["l"] ?: dimsMap["length"] ?: prod["l"] ?: prod["length"]
            val bVal = dimsMap["b"] ?: dimsMap["breadth"] ?: dimsMap["width"] ?: prod["b"] ?: prod["breadth"]
            val hVal = dimsMap["h"] ?: dimsMap["height"] ?: prod["h"] ?: prod["height"]

            val l = lVal?.toString()?.toDoubleOrNull()?.toInt()
            val b = bVal?.toString()?.toDoubleOrNull()?.toInt()
            val h = hVal?.toString()?.toDoubleOrNull()?.toInt()
            val unit = (prod["unit"] ?: dimsMap["unit"] ?: "mm").toString().trim().ifBlank { "mm" }

            val dimensionsLabel = if (l != null || b != null || h != null) {
                "L ${l ?: "–"} × B ${b ?: "–"} × H ${h ?: "–"} $unit"
            } else {
                null
            }

            val productId = (prod["productId"] ?: prod["masterProductId"] ?: prod["refId"])?.toString()?.takeIf { it.isNotBlank() && it != "null" }
            val productCode = (prod["productCode"] ?: prod["code"])?.toString()?.takeIf { it.isNotBlank() && it != "null" }
            val categoryName = prod["categoryName"]?.toString()?.takeIf { it.isNotBlank() && it != "null" }
            val productName = (prod["productName"] ?: prod["name"] ?: categoryName ?: "Commercial Furniture Item")
                .toString()
                .trim()
            val notes = (prod["notes"] ?: prod["comment"] ?: prod["clientComment"])?.toString()?.takeIf { it.isNotBlank() && it != "null" }
            val unitPrice = prod["unitPrice"]?.toString()?.toDoubleOrNull()
            val thumbnail = prod["thumbnail"]?.toString()?.takeIf { it.isNotBlank() && it != "null" }

            out.add(
                NormalizedSurveyProduct(
                    productId = productId,
                    productCode = productCode,
                    productName = productName,
                    categoryName = categoryName,
                    quantity = quantity,
                    l = l,
                    b = b,
                    h = h,
                    unit = unit,
                    dimensionsLabel = dimensionsLabel,
                    notes = notes,
                    unitPrice = unitPrice,
                    thumbnail = thumbnail
                )
            )
        }
        return out
    }

    fun normalizeMeasurementsFromMaps(rawList: List<Map<String, Any?>>): List<NormalizedSurveyMeasurement> {
        val out = mutableListOf<NormalizedSurveyMeasurement>()
        for (m in rawList) {
            val areaName = (m["roomName"] ?: m["areaName"] ?: "Site Area").toString().trim().ifBlank { "Site Area" }
            val l = (m["length"] ?: m["l"])?.toString()?.trim()?.takeIf { it.isNotEmpty() && it != "null" }
            val b = (m["breadth"] ?: m["b"] ?: m["width"])?.toString()?.trim()?.takeIf { it.isNotEmpty() && it != "null" }
            val h = (m["height"] ?: m["h"])?.toString()?.trim()?.takeIf { it.isNotEmpty() && it != "null" }
            val unit = (m["unit"] ?: "mm").toString().trim().ifBlank { "mm" }
            val qty = (m["qty"] ?: m["quantity"] ?: 1).toString().toDoubleOrNull()?.toInt()?.coerceAtLeast(1) ?: 1

            val dims = if (l != null || b != null || h != null) {
                "L ${l ?: "–"} × B ${b ?: "–"} × H ${h ?: "–"} $unit"
            } else {
                null
            }
            val notes = m["notes"]?.toString()?.takeIf { it.isNotBlank() && it != "null" }

            out.add(
                NormalizedSurveyMeasurement(
                    areaName = areaName,
                    l = l,
                    b = b,
                    h = h,
                    unit = unit,
                    quantity = qty,
                    dimensionsLabel = dims,
                    notes = notes
                )
            )
        }
        return out
    }

    fun statusDisplayLabel(status: String?): String {
        return when (status?.uppercase()) {
            "NEW" -> "Dial Queue"
            "CONTACTED" -> "Contacted"
            "INTERESTED" -> "Interested"
            "FOLLOW_UP" -> "Follow-Up"
            "QUALIFIED" -> "Qualified"
            "CONVERTED" -> "Converted"
            "DISQUALIFIED" -> "Not a Fit"
            else -> status ?: "NEW"
        }
    }

    /**
     * Exact Triple(bgHex, textHex, borderHex) matching website leadHelpers.ts getStatusBadge().
     */
    fun statusBadgeColors(status: String?): Triple<String, String, String> {
        return when (status?.trim()?.uppercase()) {
            "NEW" -> Triple("#F4F1EC", "#666258", "#DCD5C4")
            "CONTACTED" -> Triple("#EFF6FF", "#1D4ED8", "#BFDBFE")
            "FOLLOW_UP" -> Triple("#FFF7ED", "#C2410C", "#FDBA74")
            "INTERESTED" -> Triple("#EFF6FF", "#1D4ED8", "#BFDBFE")
            "QUALIFIED" -> Triple("#EAF7EF", "#15803D", "#BBF7D0")
            "CONVERTED" -> Triple("#DCFCE7", "#166534", "#86EFAC")
            "DISQUALIFIED" -> Triple("#FEF2F2", "#B91C1C", "#FECACA")
            else -> Triple("#F4F1EC", "#666258", "#DCD5C4")
        }
    }

    val ALL_PERMISSION_KEYS = listOf(
        "dashboard.view",
        "leads.view",
        "leads.edit",
        "leads.todayActivity",
        "leads.teamActivity",
        "leads.addManual",
        "leads.discover",
        "leads.aiQualifier",
        "leads.managePriority",
        "leads.convert",
        "leads.delete",
        "enquiries.view",
        "enquiries.edit",
        "enquiries.delete",
        "quotations.view",
        "quotations.edit",
        "quotations.approve",
        "jobOrders.view",
        "jobOrders.edit",
        "clients.view",
        "clients.edit",
        "clients.import",
        "hrm.employees",
        "hrm.attendance",
        "hrm.register",
        "products.catalogue",
        "products.hierarchy",
        "products.edit",
        "products.processes",
        "inventory.view",
        "inventory.edit",
        "inventory.procure",
        "d2c.view",
        "d2c.analytics",
        "d2c.catalog",
        "d2c.pricingApprove",
        "d2c.orders",
        "d2c.refunds",
        "d2c.inventory",
        "d2c.coupons",
        "d2c.sets",
        "d2c.promotions",
        "d2c.logistics",
        "d2c.support",
        "d2c.cms",
        "d2c.audit",
        "mobileApp.view",
        "users.manage"
    )

    fun normalizePermissionRole(role: String?): String {
        val upper = role?.trim()?.uppercase() ?: "SALES"
        if (upper.startsWith("LEAD_ANALYST")) return "LEAD_ANALYST"
        return when (upper) {
            "SUPER_ADMIN", "MANAGER", "SALES", "USER", "INVENTORY", "FINANCE" -> upper
            else -> "SALES"
        }
    }

    fun defaultRolePermissions(role: String?): Map<String, Boolean> {
        val canonical = normalizePermissionRole(role)
        val map = ALL_PERMISSION_KEYS.associateWith { false }.toMutableMap()
        when (canonical) {
            "SUPER_ADMIN" -> ALL_PERMISSION_KEYS.forEach { map[it] = true }
            "MANAGER" -> {
                ALL_PERMISSION_KEYS.forEach { map[it] = it != "users.manage" }
            }
            "LEAD_ANALYST" -> {
                listOf("leads.view", "leads.teamActivity", "leads.discover", "leads.aiQualifier", "mobileApp.view")
                    .forEach { map[it] = true }
            }
            "SALES", "USER" -> {
                listOf("leads.view", "mobileApp.view").forEach { map[it] = true }
            }
            "INVENTORY" -> {
                listOf(
                    "products.catalogue",
                    "products.hierarchy",
                    "products.edit",
                    "products.processes",
                    "inventory.view",
                    "inventory.edit",
                    "inventory.procure",
                    "mobileApp.view"
                ).forEach { map[it] = true }
            }
            "FINANCE" -> {
                listOf("dashboard.view", "quotations.view", "clients.view", "mobileApp.view")
                    .forEach { map[it] = true }
            }
        }
        return map
    }

    fun buildEffectivePermissionMap(
        role: String?,
        roleBaselineJson: org.json.JSONObject?,
        customPermissionsJson: org.json.JSONObject?
    ): Map<String, Boolean> {
        val canonical = normalizePermissionRole(role)
        if (canonical == "SUPER_ADMIN") {
            return ALL_PERMISSION_KEYS.associateWith { true }
        }
        val base = defaultRolePermissions(canonical).toMutableMap()
        if (roleBaselineJson != null) {
            for (k in ALL_PERMISSION_KEYS) {
                if (roleBaselineJson.has(k) && !roleBaselineJson.isNull(k)) {
                    base[k] = roleBaselineJson.optBoolean(k, base[k] == true)
                }
            }
        }
        val overridesObj = customPermissionsJson?.optJSONObject("overrides") ?: customPermissionsJson
        if (overridesObj != null) {
            for (k in ALL_PERMISSION_KEYS) {
                if (k != "users.manage" && overridesObj.has(k) && !overridesObj.isNull(k)) {
                    base[k] = overridesObj.optBoolean(k, base[k] == true)
                }
            }
        }
        base["users.manage"] = false
        return base
    }

    /**
     * Combines multiple PostgREST OR groups safely without overwriting duplicate `or=` query keys.
     */
    fun combinePostgrestOrGroups(baseParts: List<String>, orGroupBodies: List<String>): List<String> {
        val out = baseParts.toMutableList()
        val nonEmpty = orGroupBodies.map { it.trim() }.filter { it.isNotEmpty() }
        when (nonEmpty.size) {
            0 -> {}
            1 -> out.add("or=(${nonEmpty[0]})")
            else -> out.add("and=(${nonEmpty.joinToString(",") { "or($it)" }})")
        }
        return out
    }

    /**
     * Excludes noisy STATUS_TRANSITION ("Progress Updated") logs everywhere.
     * Non-admins only see what the Lead Analyst did on the lead; admins see all other activity too.
     */
    fun filterVisibleAuditEntries(entries: List<LeadAuditEntry>, isAdmin: Boolean): List<LeadAuditEntry> {
        return entries.filter { entry ->
            val actionUpper = entry.action.trim().uppercase()
            if (actionUpper == "STATUS_TRANSITION") {
                false
            } else if (isAdmin) {
                true
            } else {
                actionUpper == "CALLER_NOTE" ||
                    isLeadAnalystRole(entry.userRole) ||
                    actionUpper.contains("ANALYST") ||
                    actionUpper == "ENRICHMENT" ||
                    actionUpper == "AI_QUALIFIED"
            }
        }
    }

    fun formatOfficeSqFt(sqft: Int?): String? {
        if (sqft == null || sqft <= 0) return null
        val formatted = java.text.NumberFormat.getNumberInstance(java.util.Locale("en", "IN")).format(sqft)
        return "$formatted sq.ft"
    }

    fun hashPhoneForSuppression(rawPhone: String?): String? {
        if (rawPhone.isNullOrBlank()) return null
        val digits = rawPhone.replace(Regex("\\D"), "")
        if (digits.length < 7) return null
        val canonical = if (digits.length >= 10) digits.takeLast(10) else digits
        val pepper = "dfurn-dpdp-suppression-v1"
        val digest = java.security.MessageDigest.getInstance("SHA-256")
            .digest("$pepper:$canonical".toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    fun normalizeCompanySuppressionKey(name: String?): String? {
        if (name.isNullOrBlank()) return null
        val cleaned = name.lowercase()
            .replace(Regex("\\b(private\\s+limited|pvt\\.?\\s*ltd\\.?|limited|ltd\\.?|llp|co\\.?|and|ahmedabad|gujarat)\\b"), " ")
            .replace(Regex("[^a-z0-9]"), "")
        return if (cleaned.length >= 2) cleaned else null
    }

    fun shouldReuseExistingVisit(status: String?): Boolean {
        val upper = status?.trim()?.uppercase() ?: return false
        return upper == "SCHEDULED" || upper == "IN_PROGRESS"
    }

    fun redactSensitiveTranscriptText(text: String): String {
        if (text.isBlank()) return text
        return text
            .replace(Regex("\\b[A-Z]{5}\\d{4}[A-Z]\\b"), "[REDACTED_PAN]")
            .replace(Regex("\\b(?:\\d{4}[\\s-]?){3}\\d{4}\\b"), "[REDACTED_CARD]")
            .replace(Regex("\\b\\d{4}[\\s-]\\d{4}[\\s-]\\d{4}\\b"), "[REDACTED_AADHAAR]")
    }
}
