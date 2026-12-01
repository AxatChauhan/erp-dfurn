package com.dfurn.telephony

data class LeadLastCall(
    val durationSeconds: Int = 0,
    val durationFormatted: String = "0s",
    val outcome: String? = null,
    val calledAt: String? = null,
    val aiSummary: String? = null,
    val transcription: String? = null // Complete verbatim dialogue without truncation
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
    val photos: Int = 0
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
    val address: String? = null,
    val mapsUrl: String? = null,
    val category: String = "Commercial Enterprise",
    val leadTier: String = "B",
    val city: String = "Ahmedabad",
    val status: String = "NEW",
    val bossPriority: String = "NORMAL",
    val isStarredByBoss: Boolean = false,
    val bossNotes: String? = null,
    val nextFollowUpAt: String? = null,
    val assignedToId: String? = null,
    val jobId: String? = null,
    val counts: LeadCounts = LeadCounts(),
    val latestVisit: LeadLatestVisit? = null,
    val lastCall: LeadLastCall? = null,
    val lastOutreach: LeadLastOutreach? = null
)
