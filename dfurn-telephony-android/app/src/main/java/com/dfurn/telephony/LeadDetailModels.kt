package com.dfurn.telephony

data class CallSessionDetail(
    val id: String,
    val sessionCode: String,
    val status: String,
    val dispatchedAt: String?,
    val durationSeconds: Int = 0,
    val durationFormatted: String = "0s",
    val recordingUrl: String? = null,
    val outcome: String? = null,
    val quickNotes: String? = null,
    val transcription: String? = null,
    val aiSummary: String? = null,
    val createdAt: String
)

data class SiteVisitDetail(
    val id: String,
    val visitCode: String,
    val status: String,
    val scheduledAt: String,
    val checkedInAt: String? = null,
    val isGeofenceVerified: Boolean = false,
    val distanceToSiteMeters: Int? = null,
    val propertyType: String? = null,
    val siteReadiness: String = "Bare Shell",
    val liftAvailable: Boolean = true,
    val loadingBayAccess: Boolean = true,
    val powerReady: Boolean = false,
    val floorPlanAvailable: Boolean = false,
    val metContactName: String? = null,
    val metContactRole: String? = null,
    val metContactPhone: String? = null,
    val visitNotes: String? = null,
    val nextAction: String? = null,
    val nextFollowUpAt: String? = null,
    val photos: List<SitePhotoDetail> = emptyList(),
    val measurements: List<RoomMeasurement> = emptyList(),
    val productRequirements: List<SelectedSurveyProduct> = emptyList(),
    val normalizedProducts: List<NormalizedSurveyProduct> = emptyList(),
    val normalizedMeasurements: List<NormalizedSurveyMeasurement> = emptyList()
)

data class SitePhotoDetail(
    val id: String,
    val url: String,
    val category: String,
    val caption: String? = null,
    val createdAt: String
)

data class RoomMeasurement(
    val areaName: String,
    val l: Int,
    val b: Int,
    val h: Int,
    val unit: String = "mm",
    val qty: Int = 1,
    val notes: String? = null
)

data class OutreachMessageDetail(
    val id: String,
    val channel: String,
    val recipientPhone: String,
    val messageContent: String,
    val templateType: String? = null,
    val dispatchedAt: String
)

data class FullLeadProfile(
    val id: String,
    val leadCode: String,
    val companyName: String,
    val contactPerson: String?,
    val phone: String?,
    val whatsappPhone: String? = null,
    val email: String?,
    val website: String?,
    val mapsUrl: String?,
    val address: String?,
    val city: String,
    val category: String,
    val segment: String? = null,
    val leadTier: String,
    val qualityScore: Int = 0,
    val status: String,
    val bossPriority: String,
    val isStarredByBoss: Boolean,
    val bossNotes: String?,
    val scaleSummary: String?,
    val officeSqFt: Int? = null,
    val businessOverview: String?,
    val icpVerdictReason: String? = null,
    val doNotCall: Boolean,
    val doNotCallReason: String? = null,
    val erasedAt: String? = null,
    val assignedToId: String? = null,
    val assignedToName: String? = null,
    val convertedEnquiryId: String? = null,
    val convertedEnquiryNumber: String? = null,
    val contactedAt: String? = null,
    val rawContactChannels: List<String> = emptyList(),
    val enrichmentLog: String? = null,
    val auditLog: List<LeadAuditEntry> = emptyList(),
    val contactChannels: List<LeadContactChannel> = emptyList(),
    val calls: List<CallSessionDetail> = emptyList(),
    val siteVisits: List<SiteVisitDetail> = emptyList(),
    val outreachLogs: List<OutreachMessageDetail> = emptyList(),
    val photos: List<SitePhotoDetail> = emptyList()
) {
    fun toLeadItem(): LeadItem {
        val latest = siteVisits.firstOrNull()?.let { v ->
            LeadLatestVisit(
                id = v.id,
                visitCode = v.visitCode,
                status = v.status,
                scheduledAt = v.scheduledAt,
                isGeofenceVerified = v.isGeofenceVerified,
                distanceToSiteMeters = v.distanceToSiteMeters
            )
        }
        return LeadItem(
            id = id,
            leadCode = leadCode,
            companyName = companyName,
            contactPerson = contactPerson ?: "Decision Maker",
            phone = phone ?: "",
            whatsappPhone = whatsappPhone,
            email = email,
            website = website,
            address = address,
            mapsUrl = mapsUrl,
            category = category,
            segment = segment,
            scaleSummary = scaleSummary,
            officeSqFt = officeSqFt,
            leadTier = leadTier,
            qualityScore = qualityScore,
            city = city,
            status = status,
            doNotCall = doNotCall,
            doNotCallReason = doNotCallReason,
            erasedAt = erasedAt,
            bossPriority = bossPriority,
            isStarredByBoss = isStarredByBoss,
            bossNotes = bossNotes,
            assignedToId = assignedToId,
            assignedToName = assignedToName,
            convertedEnquiryId = convertedEnquiryId,
            convertedEnquiryNumber = convertedEnquiryNumber,
            contactedAt = contactedAt,
            rawContactChannels = rawContactChannels,
            auditLog = auditLog,
            counts = LeadCounts(
                visits = siteVisits.size,
                calls = calls.size,
                photos = photos.size,
                outreach = outreachLogs.size
            ),
            latestVisit = latest
        )
    }
}

data class LeadManagerSummary(
    val employeeId: String,
    val employeeCode: String,
    val name: String,
    val designation: String,
    val phone: String,
    val assignedCategories: List<String> = emptyList(),
    val isOnDuty: Boolean = false,
    val dutyStartedAt: String? = null,
    val dutyEndedAt: String? = null,
    val lastDutyDurationMins: Int? = null,
    val lastActiveAt: String? = null,
    val lastKnownLat: Double? = null,
    val lastKnownLng: Double? = null,
    val assignedLeadsCount: Int = 0
)

data class LeadBatchSummary(
    val id: String,
    val query: String,
    val category: String,
    val zone: String,
    val commercialCount: Int = 0,
    val assignedToId: String? = null,
    val assignedToName: String? = null,
    val createdAt: String = ""
)

data class AgentActivityItem(
    val id: String,
    val employeeId: String?,
    val employeeName: String,
    val eventType: String,
    val leadId: String?,
    val leadName: String?,
    val description: String,
    val lat: Double?,
    val lng: Double?,
    val createdAt: String
)
