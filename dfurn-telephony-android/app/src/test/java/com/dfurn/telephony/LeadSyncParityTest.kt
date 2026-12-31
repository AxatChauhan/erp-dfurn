package com.dfurn.telephony

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LeadSyncParityTest {

    @Test
    fun conversionGate_requiresContactedAndInterestedOrQualified() {
        assertFalse(
            LeadRules.canConvertToEnquiry(
                status = "NEW",
                convertedEnquiryId = null,
                contactedAt = null,
                callsCount = 0,
                hasCompletedVisit = false,
                auditEntries = emptyList()
            ).allowed
        )

        assertFalse(
            LeadRules.canConvertToEnquiry(
                status = "CONTACTED",
                convertedEnquiryId = null,
                contactedAt = "2026-12-05T10:00:00Z",
                callsCount = 1,
                hasCompletedVisit = false,
                auditEntries = emptyList()
            ).allowed
        )

        // INTERESTED without prior contact must stay blocked
        assertFalse(
            LeadRules.canConvertToEnquiry(
                status = "INTERESTED",
                convertedEnquiryId = null,
                contactedAt = null,
                callsCount = 0,
                hasCompletedVisit = false,
                auditEntries = emptyList()
            ).allowed
        )

        // Already converted must be blocked
        assertFalse(
            LeadRules.canConvertToEnquiry(
                status = "INTERESTED",
                convertedEnquiryId = "enq-1",
                contactedAt = "2026-12-05T10:00:00Z",
                callsCount = 1,
                hasCompletedVisit = false,
                auditEntries = emptyList()
            ).allowed
        )

        // INTERESTED + contactedAt -> allowed
        assertTrue(
            LeadRules.canConvertToEnquiry(
                status = "INTERESTED",
                convertedEnquiryId = null,
                contactedAt = "2026-12-05T10:00:00Z",
                callsCount = 0,
                hasCompletedVisit = false,
                auditEntries = emptyList()
            ).allowed
        )

        // QUALIFIED + completed visit -> allowed
        assertTrue(
            LeadRules.canConvertToEnquiry(
                status = "QUALIFIED",
                convertedEnquiryId = null,
                contactedAt = null,
                callsCount = 0,
                hasCompletedVisit = true,
                auditEntries = emptyList()
            ).allowed
        )
    }

    @Test
    fun roleChecks_restrictAdminWriteActionsToSuperAdminAndManager_andKeepAnalystAccess() {
        assertTrue(LeadRules.isManagerOrAdminRole("SUPER_ADMIN"))
        assertTrue(LeadRules.isManagerOrAdminRole("MANAGER"))
        assertFalse(LeadRules.isManagerOrAdminRole("LEAD_ANALYST"))
        assertFalse(LeadRules.isManagerOrAdminRole("LEAD_ANALYST_TEST_1"))
        assertFalse(LeadRules.isManagerOrAdminRole("SALES"))

        assertTrue(LeadRules.isLeadAnalystRole("LEAD_ANALYST"))
        assertTrue(LeadRules.isLeadAnalystRole("LEAD_ANALYST_TEST_1"))
        assertTrue(LeadRules.canViewTeamTelemetry("LEAD_ANALYST_TEST_1"))
        assertTrue(LeadRules.canViewTeamTelemetry("MANAGER"))
        assertFalse(LeadRules.canViewTeamTelemetry("SALES"))
    }

    @Test
    fun dispositionMapper_mapsOutcomesToCanonicalStatuses() {
        val u1 = DispositionMapper.resolveDispositionLeadUpdate("INTERESTED_CATALOG", "NEW")
        assertEquals("INTERESTED", u1.nextStatus)
        assertTrue(u1.stampInterestedAt)

        val u2 = DispositionMapper.resolveDispositionLeadUpdate("FOLLOW_UP", "CONTACTED")
        assertEquals("FOLLOW_UP", u2.nextStatus)

        val u3 = DispositionMapper.resolveDispositionLeadUpdate("NOT_ICP", "CONTACTED")
        assertEquals("DISQUALIFIED", u3.nextStatus)

        val u4 = DispositionMapper.resolveDispositionLeadUpdate("GATEKEEPER", "NEW")
        assertEquals("CONTACTED", u4.nextStatus)
    }

    @Test
    fun siteVisitAndConversionMapper_preserveQuantitiesDimensionsPricingAndMetadata() {
        val rawProducts = listOf(
            mapOf(
                "productId" to "mp-flow",
                "productCode" to "WKSP-OCH-0038",
                "productName" to "FlowSpin",
                "quantity" to 3,
                "dimensions" to mapOf("l" to 650, "b" to 650, "h" to 1150)
            )
        )

        val parsed = LeadRules.normalizeSurveyProductsFromMaps(rawProducts)
        assertEquals(1, parsed.size)
        assertEquals(3, parsed[0].quantity)
        assertEquals("L 650 × B 650 × H 1150 mm", parsed[0].dimensionsLabel)
        assertEquals("WKSP-OCH-0038", parsed[0].productCode)

        val masterMap = mapOf(
            "mp-flow" to MasterProductSnapshot(
                id = "mp-flow",
                code = "WKSP-OCH-0038",
                name = "FlowSpin",
                baseSellingRate = 8500.0,
                categoryId = "cat-och",
                thumbnail = null
            )
        )

        val transfer = LeadConversionMapper.buildTransferPayload(
            leadCode = "DF-LEAD-2026-0022",
            companyName = "Apex Workspaces Pvt Ltd",
            contactPerson = "Rohan Mehta",
            phone = "+91 98981 23456",
            whatsappPhone = "+919898123456",
            email = "rohan@apex.in",
            address = "SG Highway, Ahmedabad",
            city = "Ahmedabad",
            category = "CORPORATE_OFFICE",
            segment = "COMM-WKSP",
            qualityScore = 95,
            leadTier = "A+",
            businessOverview = "Corporate headquarters expansion",
            icpVerdictReason = null,
            scaleSummary = "120 seats",
            bossNotes = "Priority account",
            nextFollowUpAt = null,
            pdmName = "Rohan Mehta",
            pdmTitle = "Director",
            pdmDin = "00112233",
            pdmPhone = "+91 98981 23456",
            gstin = "24AAAAA0000A1Z5",
            auditLog = listOf(
                LeadAuditEntry(
                    timestamp = "2026-12-05T07:00:00Z",
                    action = "CALLER_NOTE",
                    note = "Client requested 3 FlowSpin chairs",
                    changedBy = "Pooja Verma"
                )
            ),
            siteVisits = listOf(
                SiteVisitTransferInput(
                    visitCode = "DF-VST-1",
                    status = "COMPLETED",
                    propertyType = "Commercial Office",
                    siteReadiness = "Flooring Done",
                    liftAvailable = true,
                    loadingBayAccess = true,
                    powerReady = false,
                    floorPlanAvailable = true,
                    visitNotes = "Inspected 2nd floor",
                    products = parsed
                )
            ),
            callSessions = listOf(
                CallSessionTransferInput(
                    outcome = "INTERESTED",
                    durationFormatted = "2m 10s",
                    repName = "Pooja Verma",
                    createdAt = "2026-12-05T06:30:00Z"
                )
            ),
            masterById = masterMap,
            fallbackCategoryId = "cat-fallback",
            convertedByName = "Pooja Verma",
            todayDateIso = "2026-12-05"
        )

        assertEquals(1, transfer.enquiryItems.size)
        assertEquals(3, transfer.enquiryItems[0].quantity)
        assertEquals("L 650 × B 650 × H 1150 mm", transfer.enquiryItems[0].expectedDimensions)
        assertEquals(25500.0, transfer.enquiryItems[0].total, 0.01)
        assertEquals(25500.0, transfer.opportunityValue!!, 0.01)
        assertEquals("cat-och", transfer.inferredCategoryId)
        assertEquals("24AAAAA0000A1Z5", transfer.clientTaxId)
        assertEquals(1, transfer.clientAddresses.size)
        assertEquals(3, transfer.communicationLogs.size)
        assertTrue(transfer.notes.contains("Priority account"))

        assertEquals("DF/C/B2B/00008", LeadConversionMapper.nextClientCode("B2B", "DF/C/B2B/00007"))
        assertEquals("DF_ENQ_05122026_03", LeadConversionMapper.nextEnquiryNumber("DF_ENQ_05122026_02", "05122026"))
    }

    @Test
    fun stageTransitionGuard_blocksBackwardStageChangesAndSupportsChannelTracking() {
        // Backward moves from INTERESTED or QUALIFIED must fail
        val backToContacted = LeadRules.canTransitionLeadStatus("INTERESTED", "CONTACTED")
        assertFalse(backToContacted.allowed)
        assertTrue(backToContacted.isCompletedStep)

        val backToFollowUp = LeadRules.canTransitionLeadStatus("QUALIFIED", "FOLLOW_UP")
        assertFalse(backToFollowUp.allowed)
        assertTrue(backToFollowUp.isCompletedStep)

        // Forward moves and DISQUALIFIED from active stages succeed
        assertTrue(LeadRules.canTransitionLeadStatus("CONTACTED", "INTERESTED").allowed)
        assertTrue(LeadRules.canTransitionLeadStatus("INTERESTED", "QUALIFIED").allowed)
        assertTrue(LeadRules.canTransitionLeadStatus("INTERESTED", "DISQUALIFIED").allowed)

        // Simplified labels match web ERP
        assertEquals("Not a Fit", LeadRules.statusDisplayLabel("DISQUALIFIED"))
        assertEquals("Interested - Sent Catalog", LeadRules.formatCallOutcomeLabel("INTERESTED_CATALOG"))
        assertEquals("Not a Fit / Wrong Number", LeadRules.formatCallOutcomeLabel("NOT_ICP"))

        // Disposition mapper preserves ahead stage even on callback outcome
        val keepAhead = DispositionMapper.resolveDispositionLeadUpdate("FOLLOW_UP", "INTERESTED")
        assertEquals("INTERESTED", keepAhead.nextStatus)

        // Contact channels combine Call & Text
        val both = LeadRules.getLeadContactChannels(
            status = "INTERESTED",
            contactedAt = "2026-12-07T06:00:00Z",
            callsCount = 1,
            outreachCount = 1,
            rawContactChannels = listOf("CALL", "TEXT"),
            auditEntries = emptyList()
        )
        assertTrue(both.byCall)
        assertTrue(both.byText)
        assertEquals("Call & Text", both.label)
    }

    @Test
    fun rbacDefaultsAndStatusColors_matchWebsiteLeadsModule() {
        val salesPerms = LeadRules.defaultRolePermissions("SALES")
        assertEquals(true, salesPerms["leads.view"])
        assertEquals(false, salesPerms["leads.todayActivity"])
        assertEquals(false, salesPerms["leads.convert"])
        assertEquals(false, salesPerms["leads.teamActivity"])
        assertEquals(false, salesPerms["clients.view"])
        assertEquals(false, salesPerms["users.manage"])

        val managerPerms = LeadRules.defaultRolePermissions("MANAGER")
        assertEquals(true, managerPerms["leads.view"])
        assertEquals(true, managerPerms["leads.edit"])
        assertEquals(true, managerPerms["leads.todayActivity"])
        assertEquals(true, managerPerms["leads.convert"])
        assertEquals(false, managerPerms["users.manage"])

        val convertedColors = LeadRules.statusBadgeColors("CONVERTED")
        assertEquals("#DCFCE7", convertedColors.first)
        assertEquals("#166534", convertedColors.second)
    }

    @Test
    fun postgrestOrCombiner_preservesAllOrGroupsWithoutOverwriting() {
        val base = listOf("doNotCall=eq.false", "limit=60")

        val zero = LeadRules.combinePostgrestOrGroups(base, emptyList())
        assertEquals(base, zero)

        val single = LeadRules.combinePostgrestOrGroups(base, listOf("assignedToId.eq.e1,category.in.(IT_TECH)"))
        assertEquals(base + "or=(assignedToId.eq.e1,category.in.(IT_TECH))", single)

        val multi = LeadRules.combinePostgrestOrGroups(
            base,
            listOf(
                "assignedToId.eq.e1,category.in.(IT_TECH)",
                "companyName.ilike.*apex*,phone.ilike.*apex*",
                "isStarredByBoss.eq.true,bossPriority.eq.HIGH,leadTier.in.(A%2B,A,TIER_1)"
            )
        )
        assertEquals(
            base + "and=(or(assignedToId.eq.e1,category.in.(IT_TECH)),or(companyName.ilike.*apex*,phone.ilike.*apex*),or(isStarredByBoss.eq.true,bossPriority.eq.HIGH,leadTier.in.(A%2B,A,TIER_1)))",
            multi
        )
    }

    @Test
    fun auditLogFilter_hidesProgressUpdatesAndRestrictsOtherLogsToAdmins() {
        val entries = listOf(
            LeadAuditEntry(timestamp = "t1", action = "STATUS_TRANSITION", changedBy = "Pooja", userRole = "SALES"),
            LeadAuditEntry(timestamp = "t2", action = "CALL_LOG", note = "Dialed 2m", changedBy = "Pooja", userRole = "SALES"),
            LeadAuditEntry(timestamp = "t3", action = "MANUAL_NOTE", note = "Verified MD", changedBy = "Aarav", userRole = "LEAD_ANALYST"),
            LeadAuditEntry(timestamp = "t4", action = "OUTREACH_SENT", note = "WhatsApp sent", changedBy = "Pooja", userRole = "SALES"),
            LeadAuditEntry(timestamp = "t5", action = "STATUS_TRANSITION", changedBy = "Aarav", userRole = "LEAD_ANALYST")
        )

        val repVisible = LeadRules.filterVisibleAuditEntries(entries, isAdmin = false)
        assertEquals(1, repVisible.size)
        assertEquals("Aarav", repVisible[0].changedBy)

        val entriesWithCallerNote = entries + LeadAuditEntry(
            timestamp = "t6",
            action = "CALLER_NOTE",
            note = "Client asked for 30 desks",
            changedBy = "Pooja",
            userRole = "SALES"
        )
        val repVisibleWithNote = LeadRules.filterVisibleAuditEntries(entriesWithCallerNote, isAdmin = false)
        assertEquals(2, repVisibleWithNote.size)
        assertTrue(repVisibleWithNote.any { it.action == "CALLER_NOTE" && it.note == "Client asked for 30 desks" })

        val adminVisible = LeadRules.filterVisibleAuditEntries(entries, isAdmin = true)
        assertEquals(3, adminVisible.size)
        assertFalse(adminVisible.any { it.action == "STATUS_TRANSITION" })
    }

    @Test
    fun complianceParity_handlesOfficeSqFtHashingRedactionAndDncDispositions() {
        assertEquals("15,000 sq.ft", LeadRules.formatOfficeSqFt(15000))
        assertEquals(null, LeadRules.formatOfficeSqFt(null))
        assertEquals(null, LeadRules.formatOfficeSqFt(0))

        val h1 = LeadRules.hashPhoneForSuppression("+91 98250 12345")
        val h2 = LeadRules.hashPhoneForSuppression("9825012345")
        assertTrue(h1 != null && h1.length == 64)
        assertEquals(h1, h2)

        val redacted = LeadRules.redactSensitiveTranscriptText("PAN ABCDE1234F Aadhaar 1234 5678 9012 Call +91 98250 12345")
        assertFalse(redacted.contains("ABCDE1234F"))
        assertFalse(redacted.contains("1234 5678 9012"))
        assertTrue(redacted.contains("+91 98250 12345"))

        val dnc = DispositionMapper.resolveDispositionLeadUpdate("DO_NOT_CALL", "CONTACTED")
        assertEquals("DISQUALIFIED", dnc.nextStatus)
        assertTrue(dnc.markDoNotCall)
        assertEquals("DO_NOT_CALL", dnc.doNotCallReason)
    }
}
