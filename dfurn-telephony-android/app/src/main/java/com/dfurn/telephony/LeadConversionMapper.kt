package com.dfurn.telephony

data class TransferredEnquiryItem(
    val description: String,
    val quantity: Int,
    val unitPrice: Double,
    val total: Double,
    val expectedDimensions: String? = null,
    val clientComment: String? = null,
    val comment: String? = null,
    val refType: String? = null,
    val refId: String? = null
)

data class TransferredCommLog(
    val stage: String,
    val date: String,
    val mode: String,
    val description: String,
    val comment: String?,
    val loggedByName: String
)

data class ClientAddressEntry(
    val label: String,
    val address: String,
    val city: String,
    val state: String,
    val country: String
)

data class LeadConversionTransferResult(
    val clientPhones: List<String>,
    val clientPhoneDetails: List<LeadContactChannel>,
    val clientEmails: List<String>,
    val clientAddresses: List<ClientAddressEntry>,
    val clientTaxId: String?,
    val clientCompanyName: String,
    val enquiryItems: List<TransferredEnquiryItem>,
    val inferredCategoryId: String?,
    val opportunityValue: Double?,
    val propertyType: String,
    val nextFollowUpAt: String?,
    val brief: String,
    val notes: String,
    val communicationLogs: List<TransferredCommLog>
)

data class SiteVisitTransferInput(
    val visitCode: String?,
    val status: String?,
    val propertyType: String?,
    val siteReadiness: String?,
    val liftAvailable: Boolean = true,
    val loadingBayAccess: Boolean = true,
    val powerReady: Boolean = false,
    val floorPlanAvailable: Boolean = false,
    val metContactName: String? = null,
    val metContactPhone: String? = null,
    val visitNotes: String? = null,
    val nextFollowUpAt: String? = null,
    val products: List<NormalizedSurveyProduct> = emptyList(),
    val measurements: List<NormalizedSurveyMeasurement> = emptyList()
)

data class CallSessionTransferInput(
    val sessionCode: String? = null,
    val status: String? = null,
    val outcome: String? = null,
    val durationSeconds: Int = 0,
    val durationFormatted: String? = null,
    val quickNotes: String? = null,
    val aiSummary: String? = null,
    val transcription: String? = null,
    val recordingUrl: String? = null,
    val repName: String? = null,
    val createdAt: String? = null
)

object LeadConversionMapper {

    fun nextClientCode(businessMode: String = "B2B", latestClientCode: String? = null): String {
        val prefix = if (businessMode.equals("B2C", ignoreCase = true)) "DF/C/B2C/" else "DF/C/B2B/"
        var maxSeq = 0
        if (!latestClientCode.isNullOrBlank()) {
            val tail = Regex("(\\d+)$").find(latestClientCode)?.groupValues?.getOrNull(1)
            maxSeq = tail?.toIntOrNull() ?: 0
        }
        return "$prefix${(maxSeq + 1).toString().padStart(5, '0')}"
    }

    fun nextEnquiryNumber(latestTodayEnquiryNumber: String?, dateStrDdMmYyyy: String): String {
        val prefix = "DF_ENQ_${dateStrDdMmYyyy}_"
        var maxSeq = 0
        if (!latestTodayEnquiryNumber.isNullOrBlank()) {
            val tail = latestTodayEnquiryNumber.split("_").lastOrNull()
            maxSeq = tail?.toIntOrNull() ?: 0
        }
        return "$prefix${(maxSeq + 1).toString().padStart(2, '0')}"
    }

    fun buildTransferPayload(
        leadCode: String,
        companyName: String,
        contactPerson: String?,
        phone: String?,
        whatsappPhone: String?,
        email: String?,
        address: String?,
        city: String?,
        category: String,
        segment: String?,
        qualityScore: Int,
        leadTier: String,
        businessOverview: String?,
        icpVerdictReason: String?,
        scaleSummary: String?,
        bossNotes: String?,
        nextFollowUpAt: String?,
        pdmName: String?,
        pdmTitle: String?,
        pdmDin: String?,
        pdmPhone: String?,
        extraPhones: List<LeadContactChannel> = emptyList(),
        extraEmails: List<String> = emptyList(),
        gstin: String? = null,
        legalEntityName: String? = null,
        auditLog: List<LeadAuditEntry> = emptyList(),
        siteVisits: List<SiteVisitTransferInput> = emptyList(),
        callSessions: List<CallSessionTransferInput> = emptyList(),
        masterById: Map<String, MasterProductSnapshot> = emptyMap(),
        masterByCode: Map<String, MasterProductSnapshot> = emptyMap(),
        fallbackCategoryId: String? = null,
        convertedByName: String,
        todayDateIso: String
    ): LeadConversionTransferResult {
        val phoneSeen = HashSet<String>()
        val clientPhones = mutableListOf<String>()
        val clientPhoneDetails = mutableListOf<LeadContactChannel>()

        fun pushPhone(raw: String?, label: String, type: String = "MOBILE") {
            val cleaned = raw?.trim()?.takeIf { it.isNotBlank() } ?: return
            val digits = cleaned.replace(Regex("\\D"), "").takeLast(10)
            if (digits.length < 7 || !phoneSeen.add(digits)) return
            clientPhones.add(cleaned)
            clientPhoneDetails.add(LeadContactChannel(number = cleaned, label = label, type = type))
        }

        pushPhone(pdmPhone, "${pdmName ?: "Decision Maker"} (Direct)", "MOBILE")
        pushPhone(phone, "Primary Phone", "MOBILE")
        pushPhone(whatsappPhone, "WhatsApp Business", "WHATSAPP")
        extraPhones.forEach { pushPhone(it.number, it.label, it.type) }

        val emailSeen = HashSet<String>()
        val clientEmails = mutableListOf<String>()
        fun pushEmail(raw: String?) {
            val cleaned = raw?.trim()?.takeIf { it.contains("@") } ?: return
            if (emailSeen.add(cleaned.lowercase())) clientEmails.add(cleaned)
        }
        pushEmail(email)
        extraEmails.forEach { pushEmail(it) }

        val clientAddresses = mutableListOf<ClientAddressEntry>()
        if (!address.isNullOrBlank() || !city.isNullOrBlank()) {
            clientAddresses.add(
                ClientAddressEntry(
                    label = "Office",
                    address = address?.takeIf { it.isNotBlank() } ?: city ?: "Ahmedabad",
                    city = city?.takeIf { it.isNotBlank() } ?: "Ahmedabad",
                    state = "Gujarat",
                    country = "India"
                )
            )
        }

        val enquiryItems = mutableListOf<TransferredEnquiryItem>()
        var inferredCategoryId: String? = null
        val productSummaryParts = mutableListOf<String>()

        for (visit in siteVisits) {
            for (prod in visit.products) {
                val master = (prod.productId?.let { masterById[it] })
                    ?: (prod.productCode?.let { masterByCode[it] })

                if (inferredCategoryId == null && master?.categoryId != null) {
                    inferredCategoryId = master.categoryId
                }

                val unitPrice = master?.baseSellingRate ?: (prod.unitPrice ?: 0.0)
                val total = unitPrice * prod.quantity
                val dimensions = prod.dimensionsLabel ?: master?.nakedDimensions
                val code = prod.productCode ?: master?.code
                val commentParts = listOfNotNull(
                    code?.let { "SKU: $it" },
                    visit.visitCode?.let { "Visit: $it" },
                    prod.notes
                )
                val commentText = commentParts.takeIf { it.isNotEmpty() }?.joinToString(" · ")

                enquiryItems.add(
                    TransferredEnquiryItem(
                        description = master?.name ?: prod.productName,
                        quantity = prod.quantity,
                        unitPrice = unitPrice,
                        total = total,
                        expectedDimensions = dimensions,
                        clientComment = commentText,
                        comment = commentText,
                        refType = if (master != null || prod.productId != null) "MasterProduct" else null,
                        refId = master?.id ?: prod.productId
                    )
                )

                val codeTag = code?.let { " ($it)" } ?: ""
                val dimsTag = dimensions?.let { " [$it]" } ?: ""
                productSummaryParts.add("${master?.name ?: prod.productName}$codeTag × ${prod.quantity}$dimsTag")
            }

            for (m in visit.measurements) {
                val commentText = m.notes ?: "Measured during site visit ${visit.visitCode ?: ""}".trim()
                enquiryItems.add(
                    TransferredEnquiryItem(
                        description = "${m.areaName} Measurement",
                        quantity = m.quantity,
                        unitPrice = 0.0,
                        total = 0.0,
                        expectedDimensions = m.dimensionsLabel,
                        clientComment = commentText,
                        comment = commentText,
                        refType = null,
                        refId = null
                    )
                )
            }
        }

        if (inferredCategoryId == null) {
            inferredCategoryId = fallbackCategoryId
        }

        val totalVal = enquiryItems.sumOf { it.total }
        val opportunityValue = if (totalVal > 0.0) totalVal else null
        val latestVisit = siteVisits.firstOrNull()
        val resolvedPropertyType = latestVisit?.propertyType?.takeIf { it.isNotBlank() } ?: "Commercial Office"
        val resolvedFollowUp = nextFollowUpAt?.takeIf { it.isNotBlank() }
            ?: latestVisit?.nextFollowUpAt?.takeIf { it.isNotBlank() }

        val briefParts = listOfNotNull(
            "Converted from Lead ($leadCode) · Category: $category · Score: $qualityScore/100 (Tier $leadTier)",
            businessOverview?.takeIf { it.isNotBlank() } ?: icpVerdictReason?.takeIf { it.isNotBlank() },
            scaleSummary?.takeIf { it.isNotBlank() }?.let { "Scale: $it" },
            productSummaryParts.takeIf { it.isNotEmpty() }?.let { "Scoped Products: ${it.joinToString("; ")}" },
            latestVisit?.let { v ->
                "Site Visit (${v.visitCode ?: "Visit"}): Readiness ${v.siteReadiness ?: "–"} · Lift: ${if (v.liftAvailable) "Yes" else "No"}, Loading Bay: ${if (v.loadingBayAccess) "Yes" else "No"}, Power: ${if (v.powerReady) "Ready" else "Pending"}, Floor Plan: ${if (v.floorPlanAvailable) "Yes" else "No"}"
            }
        )

        val noteLines = listOfNotNull(
            contactPerson?.takeIf { it.isNotBlank() }?.let { "Primary Contact: $it" },
            pdmName?.takeIf { it.isNotBlank() }?.let {
                val t = pdmTitle?.takeIf { ttl -> ttl.isNotBlank() }?.let { ttl -> " ($ttl)" } ?: ""
                val d = pdmDin?.takeIf { din -> din.isNotBlank() }?.let { din -> " · DIN: $din" } ?: ""
                "Decision Maker: $it$t$d"
            },
            clientPhones.takeIf { it.isNotEmpty() }?.let { "Phones: ${it.joinToString(", ")}" },
            clientEmails.takeIf { it.isNotEmpty() }?.let { "Emails: ${it.joinToString(", ")}" },
            (address?.takeIf { it.isNotBlank() } ?: city?.takeIf { it.isNotBlank() })?.let { "Address: $it" },
            gstin?.takeIf { it.isNotBlank() }?.let { "GSTIN: $it" },
            bossNotes?.takeIf { it.isNotBlank() }?.let { "Manager Directive: $it" },
            latestVisit?.metContactName?.takeIf { it.isNotBlank() }?.let {
                val p = latestVisit.metContactPhone?.let { ph -> " ($ph)" } ?: ""
                "Site Visit Met: $it$p"
            },
            latestVisit?.visitNotes?.takeIf { it.isNotBlank() }?.let { "Site Visit Notes: $it" }
        )

        val logs = mutableListOf(
            TransferredCommLog(
                stage = "Enquiry",
                date = todayDateIso,
                mode = if (latestVisit != null) "Site Visit" else "Call",
                description = "Converted from Lead $leadCode${if (productSummaryParts.isNotEmpty()) " · Products: ${productSummaryParts.joinToString(", ")}" else ""}",
                comment = latestVisit?.visitNotes ?: "Converted by $convertedByName",
                loggedByName = convertedByName
            )
        )

        auditLog.take(15).forEach { entry ->
            if (entry.action == "CALLER_NOTE" && !entry.note.isNullOrBlank()) {
                logs.add(
                    TransferredCommLog(
                        stage = "Enquiry",
                        date = entry.timestamp.take(10).ifBlank { todayDateIso },
                        mode = "Note",
                        description = entry.note,
                        comment = "Lead account note",
                        loggedByName = entry.changedBy ?: convertedByName
                    )
                )
            }
        }

        callSessions.take(15).forEach { cs ->
            val parts = listOfNotNull(
                cs.outcome ?: cs.status,
                cs.durationFormatted?.takeIf { it.isNotBlank() }?.let { "Duration: $it" }
                    ?: if (cs.durationSeconds > 0) "${cs.durationSeconds}s" else null,
                cs.aiSummary?.takeIf { it.isNotBlank() } ?: cs.quickNotes?.takeIf { it.isNotBlank() }
            )
            logs.add(
                TransferredCommLog(
                    stage = "Enquiry",
                    date = cs.createdAt?.take(10)?.ifBlank { todayDateIso } ?: todayDateIso,
                    mode = "Call",
                    description = parts.joinToString(" · "),
                    comment = cs.transcription?.take(800),
                    loggedByName = cs.repName ?: convertedByName
                )
            )
        }

        return LeadConversionTransferResult(
            clientPhones = clientPhones,
            clientPhoneDetails = clientPhoneDetails,
            clientEmails = clientEmails,
            clientAddresses = clientAddresses,
            clientTaxId = gstin?.takeIf { it.isNotBlank() },
            clientCompanyName = legalEntityName?.takeIf { it.isNotBlank() } ?: companyName,
            enquiryItems = enquiryItems,
            inferredCategoryId = inferredCategoryId,
            opportunityValue = opportunityValue,
            propertyType = resolvedPropertyType,
            nextFollowUpAt = resolvedFollowUp,
            brief = briefParts.joinToString("\n"),
            notes = noteLines.joinToString("\n"),
            communicationLogs = logs
        )
    }
}
