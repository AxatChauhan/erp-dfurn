package com.dfurn.telephony

data class ConversionEligibility(
    val allowed: Boolean,
    val reason: String? = null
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
        auditEntries: List<LeadAuditEntry>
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
                entry.action == "CALL_DISPOSITION"
        }

        val hasContact = !contactedAt.isNullOrBlank() ||
            callsCount > 0 ||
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
            "DISQUALIFIED" -> "Not ICP"
            else -> status ?: "NEW"
        }
    }
}
