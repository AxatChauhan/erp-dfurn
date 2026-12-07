package com.dfurn.telephony

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Pure DB-Native Standalone Cloud API Facade.
 * Zero desktop bridge dependency: every read, call log, Gemini transcript,
 * product fetch, site visit, photo, outreach log, and conversion executes directly against Supabase DB.
 */
object ApiClient {
    private var appContext: Context? = null

    fun init(context: Context) {
        appContext = context.applicationContext
    }

    suspend fun postCallLog(
        phoneNumber: String,
        durationSeconds: Int,
        callType: String = "Outgoing",
        repName: String = "Company Mobile",
        callStartTime: Long = 0L,
        callEndTime: Long = 0L,
        knownLeadId: String? = null,
        knownCompanyName: String? = null
    ): Result<String> {
        return SupabaseCloudClient.postCallLog(
            phoneNumber = phoneNumber,
            durationSeconds = durationSeconds,
            callType = callType,
            repName = repName,
            callStartTime = callStartTime,
            callEndTime = callEndTime,
            knownLeadId = knownLeadId,
            knownCompanyName = knownCompanyName
        )
    }

    suspend fun uploadRecording(
        audioFile: File,
        phoneNumber: String,
        durationSeconds: Int,
        repName: String = "Company Mobile",
        callStartTime: Long = 0L,
        callEndTime: Long = 0L,
        knownLeadId: String? = null,
        companyName: String = "Commercial Prospect",
        contactPerson: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        val ctx = appContext ?: return@withContext Result.failure(Exception("App context uninitialized"))
        val res = SupabaseCloudClient.processAndSaveRecording(
            context = ctx,
            audioFile = audioFile,
            phoneNumber = phoneNumber,
            knownLeadId = knownLeadId,
            companyName = companyName,
            contactPerson = contactPerson,
            durationSeconds = durationSeconds,
            repName = repName,
            callStartTime = callStartTime,
            callEndTime = callEndTime
        )
        res.map { it.id }
    }

    suspend fun transcribeAudioForLead(
        context: Context,
        lead: LeadItem,
        audioFile: File,
        durationSeconds: Int,
        repName: String
    ): Result<CallSessionDetail> {
        appContext = context.applicationContext
        return SupabaseCloudClient.processAndSaveRecording(
            context = context.applicationContext,
            audioFile = audioFile,
            phoneNumber = lead.phone,
            knownLeadId = lead.id,
            companyName = lead.companyName,
            contactPerson = lead.contactPerson,
            durationSeconds = durationSeconds,
            repName = repName,
            callStartTime = System.currentTimeMillis() - (durationSeconds * 1000L),
            callEndTime = System.currentTimeMillis()
        )
    }

    suspend fun lookupLead(phoneNumber: String): LeadLookupResult = withContext(Dispatchers.IO) {
        val cleanDigits = phoneNumber.replace("\\D".toRegex(), "").takeLast(10)
        if (cleanDigits.isEmpty()) return@withContext LeadLookupResult(found = false)

        val ctx = appContext
        if (ctx != null) {
            val cached = LocalLeadStore.getCachedLeads(ctx).find {
                it.phone.replace("\\D".toRegex(), "").takeLast(10) == cleanDigits
            }
            if (cached != null) {
                return@withContext LeadLookupResult(
                    found = true,
                    companyName = cached.companyName,
                    businessTitle = cached.category,
                    contactPerson = cached.contactPerson,
                    tier = cached.leadTier
                )
            }

            val res = SupabaseCloudClient.fetchLeads(ctx, search = cleanDigits, filter = "ALL", limit = 1)
            val match = res.getOrNull()?.firstOrNull()
            if (match != null) {
                return@withContext LeadLookupResult(
                    found = true,
                    companyName = match.companyName,
                    businessTitle = match.category,
                    contactPerson = match.contactPerson,
                    tier = match.leadTier
                )
            }
        }
        LeadLookupResult(found = false)
    }

    suspend fun submitDisposition(
        sessionId: String?,
        phoneNumber: String?,
        outcome: String,
        quickNotes: String? = null
    ): Result<String> {
        return SupabaseCloudClient.submitCallDispositionDirect(sessionId, phoneNumber, outcome, quickNotes)
    }

    suspend fun fetchLeads(
        search: String = "",
        filter: String = "ALL",
        limit: Int = 60,
        session: LoggedInUserSession? = null,
        adminFilterEmployeeId: String? = null,
        categoryFilter: String? = null
    ): Result<List<LeadItem>> = withContext(Dispatchers.IO) {
        val ctx = appContext ?: return@withContext Result.failure(Exception("App context uninitialized"))
        val cloudRes = SupabaseCloudClient.fetchLeads(
            context = ctx,
            search = search,
            filter = filter,
            limit = limit,
            session = session,
            adminFilterEmployeeId = adminFilterEmployeeId,
            categoryFilter = categoryFilter
        )
        if (cloudRes.isSuccess) return@withContext cloudRes

        val cached = LocalLeadStore.getCachedLeads(ctx)
        if (cached.isNotEmpty()) return@withContext Result.success(cached)
        cloudRes
    }

    suspend fun createFullLead(
        companyName: String,
        category: String,
        segment: String,
        leadTier: String,
        qualityScore: Int,
        contactPerson: String,
        contactTitle: String?,
        phone: String,
        whatsappPhone: String?,
        email: String?,
        website: String?,
        address: String,
        city: String,
        mapsUrl: String?,
        scaleSummary: String?,
        employeeCount: String?,
        bossPriority: String,
        isStarredByBoss: Boolean,
        bossNotes: String?,
        assignedToId: String?
    ): Result<LeadItem> {
        return SupabaseCloudClient.createFullLead(
            companyName = companyName,
            category = category,
            segment = segment,
            leadTier = leadTier,
            qualityScore = qualityScore,
            contactPerson = contactPerson,
            contactTitle = contactTitle,
            phone = phone,
            whatsappPhone = whatsappPhone,
            email = email,
            website = website,
            address = address,
            city = city,
            mapsUrl = mapsUrl,
            scaleSummary = scaleSummary,
            employeeCount = employeeCount,
            bossPriority = bossPriority,
            isStarredByBoss = isStarredByBoss,
            bossNotes = bossNotes,
            assignedToId = assignedToId
        )
    }

    suspend fun fetchProducts(): Result<List<DfurnProductCategory>> = withContext(Dispatchers.IO) {
        val ctx = appContext ?: return@withContext Result.failure(Exception("App context uninitialized"))
        val cloudRes = SupabaseCloudClient.fetchProducts(ctx)
        if (cloudRes.isSuccess) return@withContext cloudRes

        val cached = LocalLeadStore.getCachedProducts(ctx)
        if (cached != null) return@withContext Result.success(cached)
        cloudRes
    }

    suspend fun fetchLeadProfile(leadId: String): Result<FullLeadProfile> {
        val ctx = appContext ?: return Result.failure(Exception("App context uninitialized"))
        return SupabaseCloudClient.fetchLeadProfile(ctx, leadId)
    }

    suspend fun checkInSiteVisit(
        visitId: String?,
        leadId: String,
        lat: Double,
        lng: Double,
        address: String? = null,
        leadMapsUrl: String? = null
    ): Result<JSONObject> {
        return SupabaseCloudClient.checkInSiteVisit(visitId, leadId, lat, lng, address, leadMapsUrl)
    }

    suspend fun completeSiteVisit(
        visitId: String,
        siteReadiness: String,
        productRequirements: JSONArray,
        measurements: JSONArray,
        checklist: JSONObject,
        metContactName: String?,
        metContactRole: String?,
        metContactPhone: String?,
        visitNotes: String?,
        nextAction: String,
        nextFollowUpAt: String?
    ): Result<String> {
        return SupabaseCloudClient.completeSiteVisit(
            visitId, siteReadiness, productRequirements, measurements, checklist,
            metContactName, metContactRole, metContactPhone, visitNotes, nextAction, nextFollowUpAt
        )
    }

    suspend fun uploadSitePhoto(
        photoFile: File,
        leadId: String,
        siteVisitId: String?,
        category: String = "SITE_PHOTO",
        caption: String? = null,
        agentName: String = "Field Agent"
    ): Result<String> {
        return SupabaseCloudClient.uploadSitePhoto(photoFile, leadId, siteVisitId, category, caption, agentName)
    }

    suspend fun logOutreach(
        leadId: String,
        channel: String,
        recipientPhone: String,
        messageContent: String,
        templateType: String = "CUSTOM",
        repName: String = "Field Sales Rep"
    ): Result<String> {
        return SupabaseCloudClient.logOutreach(leadId, channel, recipientPhone, messageContent, templateType, repName)
    }

    suspend fun updateLeadStatus(
        leadId: String,
        newStatus: String,
        changedBy: String,
        userRole: String,
        note: String? = null,
        nextFollowUpAt: String? = null,
        contactChannel: String? = null
    ): Result<String> {
        return SupabaseCloudClient.updateLeadStatus(
            leadId,
            newStatus,
            changedBy,
            userRole,
            note,
            nextFollowUpAt,
            contactChannel
        )
    }

    suspend fun addPersistentNote(
        leadId: String,
        note: String,
        changedBy: String,
        userRole: String
    ): Result<List<LeadAuditEntry>> {
        return SupabaseCloudClient.addPersistentNote(leadId, note, changedBy, userRole)
    }

    suspend fun assignOrUnassignLead(
        leadId: String,
        assignedToId: String?,
        changedBy: String,
        userRole: String
    ): Result<String> {
        return SupabaseCloudClient.assignOrUnassignLead(leadId, assignedToId, changedBy, userRole)
    }

    suspend fun updateLeadPriorityAndDirective(
        leadId: String,
        isStarredByBoss: Boolean,
        bossPriority: String,
        bossNotes: String?,
        userRole: String
    ): Result<String> {
        return SupabaseCloudClient.updateLeadPriorityAndDirective(leadId, isStarredByBoss, bossPriority, bossNotes, userRole)
    }

    suspend fun deleteLead(leadId: String, userRole: String): Result<String> {
        return SupabaseCloudClient.deleteLead(leadId, userRole)
    }

    suspend fun convertToEnquiry(
        leadId: String,
        repName: String = "Mobile Sales Rep",
        enteredByUserId: String? = null,
        sessionEmployeeId: String? = null,
        userRole: String = "SALES"
    ): Result<String> {
        return SupabaseCloudClient.convertToEnquiry(
            leadId = leadId,
            repName = repName,
            enteredByUserId = enteredByUserId,
            sessionEmployeeId = sessionEmployeeId,
            userRole = userRole
        )
    }

    suspend fun refreshUserSessionPermissions(session: LoggedInUserSession): Result<LoggedInUserSession> {
        return SupabaseCloudClient.refreshUserSessionPermissions(session)
    }

    suspend fun fetchTodayActivitySummary(userId: String, employeeId: String?): Result<TodayActivitySummary> {
        return SupabaseCloudClient.fetchTodayActivitySummary(userId, employeeId)
    }
}

data class LeadLookupResult(
    val found: Boolean,
    val companyName: String? = null,
    val businessTitle: String? = null,
    val contactPerson: String? = null,
    val tier: String? = null
)
