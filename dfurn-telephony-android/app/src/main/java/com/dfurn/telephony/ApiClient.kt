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
        SupabaseCloudClient.init(context.applicationContext)
    }

    suspend fun toggleDutyStatus(
        context: Context,
        onDuty: Boolean,
        lat: Double? = null,
        lng: Double? = null
    ): Result<Boolean> {
        return SupabaseCloudClient.toggleDutyStatus(context, onDuty, lat, lng)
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
            val remote = SupabaseCloudClient.lookupLeadRemote(phoneNumber)
            if (remote.found || remote.doNotCall) {
                return@withContext LeadLookupResult(
                    found = remote.found,
                    companyName = remote.companyName ?: cached?.companyName,
                    businessTitle = remote.businessTitle ?: cached?.category,
                    contactPerson = remote.contactPerson ?: cached?.contactPerson,
                    tier = remote.tier ?: cached?.leadTier,
                    doNotCall = remote.doNotCall || (cached?.doNotCall == true)
                )
            }
            if (cached != null) {
                return@withContext LeadLookupResult(
                    found = true,
                    companyName = cached.companyName,
                    businessTitle = cached.category,
                    contactPerson = cached.contactPerson,
                    tier = cached.leadTier,
                    doNotCall = cached.doNotCall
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
        val res = SupabaseCloudClient.submitCallDispositionDirect(sessionId, phoneNumber, outcome, quickNotes)
        if (res.isFailure && res.exceptionOrNull() is java.io.IOException) {
            appContext?.let { ctx ->
                val payload = JSONObject().apply {
                    if (!sessionId.isNullOrBlank()) put("sessionId", sessionId)
                    if (!phoneNumber.isNullOrBlank()) put("phoneNumber", phoneNumber)
                    put("outcome", outcome)
                    if (!quickNotes.isNullOrBlank()) put("quickNotes", quickNotes)
                }
                val leadKey = sessionId?.takeIf { it.isNotBlank() } ?: (phoneNumber ?: "unknown")
                com.dfurn.telephony.data.sync.MutationSyncWorker.enqueueMutation(ctx, "SUBMIT_DISPOSITION", leadKey, payload)
                return Result.success("QUEUED_OFFLINE")
            }
        }
        return res
    }

    suspend fun fetchLeadsPage(
        search: String = "",
        filter: String = "ALL",
        limit: Int = 30,
        cursor: String? = null,
        session: LoggedInUserSession? = null,
        adminFilterEmployeeId: String? = null,
        categoryFilter: String? = null,
        forceLive: Boolean = false
    ): Result<LeadPageResult> = withContext(Dispatchers.IO) {
        val ctx = appContext ?: return@withContext Result.failure(Exception("App context uninitialized"))
        val cloudRes = SupabaseCloudClient.fetchLeadsPage(
            context = ctx,
            search = search,
            filter = filter,
            limit = limit,
            cursor = cursor,
            session = session,
            adminFilterEmployeeId = adminFilterEmployeeId,
            categoryFilter = categoryFilter
        )
        if (cloudRes.isSuccess) return@withContext cloudRes

        val errMsg = cloudRes.exceptionOrNull()?.message ?: ""
        if (forceLive || !cursor.isNullOrBlank() || errMsg.contains("UNAUTHORIZED_401")) {
            return@withContext cloudRes
        }

        val cached = LocalLeadStore.getCachedLeads(ctx)
        if (cached.isNotEmpty() && search.isBlank() && filter == "ALL") {
            return@withContext Result.success(LeadPageResult(leads = cached, nextCursor = null, hasMore = false))
        }
        cloudRes
    }

    suspend fun fetchLeads(
        search: String = "",
        filter: String = "ALL",
        limit: Int = 200,
        session: LoggedInUserSession? = null,
        adminFilterEmployeeId: String? = null,
        categoryFilter: String? = null,
        forceLive: Boolean = false
    ): Result<List<LeadItem>> {
        return fetchLeadsPage(
            search = search,
            filter = filter,
            limit = limit,
            cursor = null,
            session = session,
            adminFilterEmployeeId = adminFilterEmployeeId,
            categoryFilter = categoryFilter,
            forceLive = forceLive
        ).map { it.leads }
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
        officeSqFt: Int? = null,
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
            officeSqFt = officeSqFt,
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
    ): Result<SiteCheckInResult> {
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
        val res = SupabaseCloudClient.logOutreach(leadId, channel, recipientPhone, messageContent, templateType, repName)
        if (res.isFailure && res.exceptionOrNull() is java.io.IOException) {
            appContext?.let { ctx ->
                val payload = JSONObject().apply {
                    put("channel", channel)
                    put("recipientPhone", recipientPhone)
                    put("messageContent", messageContent)
                    put("templateType", templateType)
                    put("repName", repName)
                }
                com.dfurn.telephony.data.sync.MutationSyncWorker.enqueueMutation(ctx, "LOG_OUTREACH", leadId, payload)
                return Result.success("QUEUED_OFFLINE")
            }
        }
        return res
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
        val res = SupabaseCloudClient.updateLeadStatus(
            leadId,
            newStatus,
            changedBy,
            userRole,
            note,
            nextFollowUpAt,
            contactChannel
        )
        if (res.isFailure && res.exceptionOrNull() is java.io.IOException) {
            appContext?.let { ctx ->
                val payload = JSONObject().apply {
                    put("status", newStatus)
                    put("changedBy", changedBy)
                    put("userRole", userRole)
                    if (!note.isNullOrBlank()) put("note", note)
                    if (!nextFollowUpAt.isNullOrBlank()) put("nextFollowUpAt", nextFollowUpAt)
                    if (!contactChannel.isNullOrBlank()) put("contactChannel", contactChannel)
                }
                com.dfurn.telephony.data.sync.MutationSyncWorker.enqueueMutation(ctx, "STATUS_UPDATE", leadId, payload)
                return Result.success(newStatus)
            }
        }
        return res
    }

    suspend fun addPersistentNote(
        leadId: String,
        note: String,
        changedBy: String,
        userRole: String
    ): Result<List<LeadAuditEntry>> {
        val res = SupabaseCloudClient.addPersistentNote(leadId, note, changedBy, userRole)
        if (res.isFailure && res.exceptionOrNull() is java.io.IOException) {
            appContext?.let { ctx ->
                val payload = JSONObject().apply {
                    put("note", note)
                    put("changedBy", changedBy)
                    put("userRole", userRole)
                }
                com.dfurn.telephony.data.sync.MutationSyncWorker.enqueueMutation(ctx, "ADD_NOTE", leadId, payload)
                return Result.success(
                    listOf(
                        LeadAuditEntry(
                            timestamp = "",
                            action = "NOTE",
                            note = "$note (Queued offline)",
                            changedBy = changedBy,
                            userRole = userRole
                        )
                    )
                )
            }
        }
        return res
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

    suspend fun toggleDoNotCall(
        leadId: String,
        doNotCall: Boolean,
        reason: String? = "USER_OPT_OUT",
        changedBy: String = "Field Agent",
        userRole: String = "SALES"
    ): Result<Boolean> {
        val res = SupabaseCloudClient.toggleDoNotCall(leadId, doNotCall, reason, changedBy, userRole)
        if (res.isFailure && res.exceptionOrNull() is java.io.IOException) {
            appContext?.let { ctx ->
                val payload = JSONObject().apply {
                    put("doNotCall", doNotCall)
                    put("reason", reason ?: "USER_OPT_OUT")
                    put("changedBy", changedBy)
                    put("userRole", userRole)
                }
                com.dfurn.telephony.data.sync.MutationSyncWorker.enqueueMutation(ctx, "TOGGLE_DNC", leadId, payload)
                return Result.success(doNotCall)
            }
        }
        return res
    }

    suspend fun eraseLeadPii(
        leadId: String,
        reason: String = "DPDP_ERASURE",
        changedBy: String = "Admin",
        userRole: String = "SUPER_ADMIN"
    ): Result<String> {
        return SupabaseCloudClient.eraseLeadPii(leadId, reason, changedBy, userRole)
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

    suspend fun fetchTeamMetrics(): Result<TeamCallingMetrics> {
        return SupabaseCloudClient.fetchTeamMetrics()
    }

    suspend fun fetchAppVersion(): Result<AppVersionInfo> {
        return SupabaseCloudClient.fetchAppVersion()
    }

    suspend fun fetchAdminNotificationSettings(): Result<AdminNotificationSettings> {
        return SupabaseCloudClient.fetchAdminNotificationSettings()
    }

    suspend fun updateAdminNotificationSettings(settings: AdminNotificationSettings): Result<AdminNotificationSettings> {
        return SupabaseCloudClient.updateAdminNotificationSettings(settings)
    }

    suspend fun previewDailyDigest(): Result<DailyDigestPreview> {
        return SupabaseCloudClient.previewDailyDigest()
    }

    suspend fun triggerDailyDigestNow(): Result<String> {
        return SupabaseCloudClient.triggerDailyDigestNow()
    }
}

data class LeadLookupResult(
    val found: Boolean,
    val companyName: String? = null,
    val businessTitle: String? = null,
    val contactPerson: String? = null,
    val tier: String? = null,
    val doNotCall: Boolean = false
)
