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
    val transcription: String? = null, // Complete verbatim dialogue without truncation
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
    val siteReadiness: String = "Bare Shell",
    val visitNotes: String? = null,
    val nextAction: String? = null,
    val photos: List<SitePhotoDetail> = emptyList(),
    val measurements: List<RoomMeasurement> = emptyList(),
    val productRequirements: List<SelectedSurveyProduct> = emptyList()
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
    val channel: String, // WHATSAPP, SMS, EMAIL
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
    val email: String?,
    val website: String?,
    val mapsUrl: String?,
    val address: String?,
    val city: String,
    val category: String,
    val leadTier: String,
    val status: String,
    val bossPriority: String,
    val isStarredByBoss: Boolean,
    val bossNotes: String?,
    val scaleSummary: String?,
    val businessOverview: String?,
    val doNotCall: Boolean,
    val calls: List<CallSessionDetail> = emptyList(),
    val siteVisits: List<SiteVisitDetail> = emptyList(),
    val outreachLogs: List<OutreachMessageDetail> = emptyList(),
    val photos: List<SitePhotoDetail> = emptyList()
)

data class LeadManagerSummary(
    val employeeId: String,
    val employeeCode: String,
    val name: String,
    val designation: String,
    val phone: String,
    val assignedCategories: List<String> = emptyList(),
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
