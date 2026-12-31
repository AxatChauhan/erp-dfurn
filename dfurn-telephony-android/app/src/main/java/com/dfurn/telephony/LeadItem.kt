package com.dfurn.telephony

data class LeadLastCall(
    val durationSeconds: Int = 0,
    val durationFormatted: String = "0s",
    val outcome: String? = null,
    val calledAt: String? = null,
    val aiSummary: String? = null,
    val transcription: String? = null
)

data class LeadLatestVisit(
    val id: String,
    val visitCode: String,
    val status: String,
    val scheduledAt: String,
    val isGeofenceVerified: Boolean = false,
    val distanceToSiteMeters: Int? = null
)

data class LeadCounts(
    val visits: Int = 0,
    val calls: Int = 0,
    val photos: Int = 0,
    val outreach: Int = 0
)

data class LeadLastOutreach(
    val channel: String,
    val dispatchedAt: String,
    val templateType: String? = null,
    val snippet: String? = null
)

data class LeadItem(
    val id: String,
    val leadCode: String = "",
    val companyName: String,
    val contactPerson: String = "Decision Maker",
    val phone: String,
    val whatsappPhone: String? = null,
    val email: String? = null,
    val website: String? = null,
    val address: String? = null,
    val mapsUrl: String? = null,
    val category: String = "Commercial Enterprise",
    val segment: String? = null,
    val scaleSummary: String? = null,
    val officeSqFt: Int? = null,
    val aiStatus: String = "PENDING",
    val leadTier: String = "B",
    val qualityScore: Int = 0,
    val city: String = "Ahmedabad",
    val status: String = "NEW",
    val doNotCall: Boolean = false,
    val doNotCallReason: String? = null,
    val erasedAt: String? = null,
    val bossPriority: String = "NORMAL",
    val isStarredByBoss: Boolean = false,
    val bossNotes: String? = null,
    val nextFollowUpAt: String? = null,
    val assignedToId: String? = null,
    val assignedToName: String? = null,
    val jobId: String? = null,
    val convertedEnquiryId: String? = null,
    val convertedEnquiryNumber: String? = null,
    val contactedAt: String? = null,
    val rawContactChannels: List<String> = emptyList(),
    val auditLog: List<LeadAuditEntry> = emptyList(),
    val counts: LeadCounts = LeadCounts(),
    val latestVisit: LeadLatestVisit? = null,
    val lastCall: LeadLastCall? = null,
    val lastOutreach: LeadLastOutreach? = null
)

data class TodayActivityEventItem(
    val kind: String, // CALL, TEXT, VISIT
    val title: String,
    val subtitle: String,
    val timestampIso: String
)

data class TodayActivitySummary(
    val callsCount: Int = 0,
    val textsCount: Int = 0,
    val visitsCount: Int = 0,
    val touchedLeadsCount: Int = 0,
    val followUpsDueCount: Int = 0,
    val assignedCount: Int = 0,
    val totalTalkSeconds: Int = 0,
    val timeline: List<TodayActivityEventItem> = emptyList()
)

data class LeadKpiSummary(
    val totalLeads: Int = 0,
    val tierHighCount: Int = 0,
    val dueTodayCount: Int = 0,
    val priorityCount: Int = 0
)

data class LeadPageResult(
    val leads: List<LeadItem>,
    val nextCursor: String? = null,
    val hasMore: Boolean = false,
    val kpis: LeadKpiSummary? = null
)

data class SiteCheckInResult(
    val visitId: String?,
    val isGeofenceVerified: Boolean,
    val blocked: Boolean,
    val distanceMeters: Int
)

data class TeamCallingMetrics(
    val totalCalls: Int = 0,
    val connectedCalls: Int = 0,
    val totalTalkSeconds: Int = 0,
    val transcriptsCount: Int = 0
)

data class AppVersionInfo(
    val latestVersionCode: Int,
    val latestVersionName: String,
    val minSupportedVersionCode: Int,
    val downloadPath: String,
    val releaseNotes: String
)

data class AdminNotificationSettings(
    val noteReviewEnabled: Boolean = true,
    val leadConvertedEnabled: Boolean = true,
    val siteVisitCompletedEnabled: Boolean = true,
    val aiLeadsVerifiedEnabled: Boolean = true,
    val dailyDigestEnabled: Boolean = true,
    val dailyDigestTime: String = "18:15",
    val lastDigestSentDate: String? = null
)

data class DailyDigestPreview(
    val dateStr: String,
    val callsCount: Int,
    val connectedCount: Int,
    val visitsCompletedCount: Int,
    val conversionsCount: Int,
    val pendingAiCount: Int,
    val summary: String
)
