package com.dfurn.telephony

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import java.util.concurrent.TimeUnit
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Direct Standalone Cloud Client talking straight to Supabase PostgREST + Supabase Storage + Gemini AI.
 * Enables every feature (Leads, Call Logs, Audio Transcription, Site Visits, GPS Geofencing,
 * Product Quick-Select, Site Photos, WhatsApp/SMS Outreach Logs, Enquiry Conversion)
 * directly from the mobile app without any desktop server dependency.
 */
object SupabaseCloudClient {
    private const val TAG = "DfurnSupabaseCloud"
    private const val STORAGE_BUCKET = "call-recordings"
    private const val SITE_PHOTOS_BUCKET = "site-photos"

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

    val isConfigured: Boolean
        get() = BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_KEY.isNotBlank()

    private fun baseUrl(): String = BuildConfig.SUPABASE_URL.trimEnd('/')
    private fun apiKey(): String = BuildConfig.SUPABASE_KEY.trim()

    private fun isoNow(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }

    private fun todayDateStr(): String {
        return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    }

    private fun JSONObject.cleanStr(key: String): String? {
        if (!has(key) || isNull(key)) return null
        val v = optString(key, "").trim()
        return if (v.isBlank() || v.equals("null", ignoreCase = true)) null else v
    }

    private fun newRequestBuilder(path: String): Request.Builder {
        return Request.Builder()
            .url("${baseUrl()}/rest/v1/$path")
            .addHeader("apikey", apiKey())
            .addHeader("Authorization", "Bearer ${apiKey()}")
            .addHeader("Content-Type", "application/json")
    }

    // ==========================================
    // 1. LEADS QUEUE & CREATION
    // ==========================================

    suspend fun fetchLeads(
        context: Context,
        search: String = "",
        filter: String = "ALL",
        limit: Int = 50,
        session: LoggedInUserSession? = null,
        adminFilterEmployeeId: String? = null,
        categoryFilter: String? = null
    ): Result<List<LeadItem>> = withContext(Dispatchers.IO) {
        if (!isConfigured) return@withContext Result.failure(Exception("Cloud credentials not configured"))
        try {
            val selectCols = URLEncoder.encode(
                "id,leadCode,companyName,contactPerson,phone,address,mapsUrl,category,leadTier,city,status,bossPriority,isStarredByBoss,bossNotes,nextFollowUpAt,assignedToId,jobId," +
                    "siteVisits:LeadSiteVisit(id,visitCode,status,scheduledAt,isGeofenceVerified,distanceToSiteMeters)," +
                    "callSessions:TelephonyCallSession(durationSeconds,durationFormatted,outcome,createdAt,aiSummary,transcription)," +
                    "outreachLogs:LeadOutreachLog(channel,dispatchedAt,templateType,messageContent)",
                "UTF-8"
            )

            val queryParts = mutableListOf(
                "select=$selectCols",
                "doNotCall=eq.false",
                "phone=not.is.null",
                "order=isStarredByBoss.desc,bossPriority.desc,updatedAt.desc",
                "limit=$limit"
            )

            // Enforce role-based Lead Manager scoping
            if (session != null && !session.isAdmin) {
                val empId = session.employeeId
                val cats = session.assignedCategories.filter { it.isNotBlank() }
                if (empId != null && cats.isNotEmpty()) {
                    val catList = cats.joinToString(",")
                    queryParts.add("or=(assignedToId.eq.$empId,category.in.($catList))")
                } else if (empId != null) {
                    queryParts.add("assignedToId=eq.$empId")
                } else if (cats.isNotEmpty()) {
                    queryParts.add("category=in.(${cats.joinToString(",")})")
                } else {
                    return@withContext Result.success(emptyList())
                }
            } else if (!adminFilterEmployeeId.isNullOrBlank()) {
                queryParts.add("assignedToId=eq.$adminFilterEmployeeId")
            }

            if (!categoryFilter.isNullOrBlank() && categoryFilter != "ALL") {
                queryParts.add("category=eq.$categoryFilter")
            }

            if (search.isNotBlank()) {
                val enc = URLEncoder.encode("*$search*", "UTF-8")
                queryParts.add("or=(companyName.ilike.$enc,contactPerson.ilike.$enc,phone.ilike.$enc,city.ilike.$enc,address.ilike.$enc)")
            }

            when (filter) {
                "PRIORITY" -> queryParts.add("or=(isStarredByBoss.eq.true,bossPriority.eq.HIGH,leadTier.in.(A+,A,TIER_1))")
                "FOLLOW_UP" -> queryParts.add("status=in.(IN_DISCUSSION,CONTACTED,FOLLOW_UP)")
                "UNCALLED" -> queryParts.add("status=eq.NEW")
                "TODAY" -> {
                    val day = todayDateStr()
                    queryParts.add("nextFollowUpAt=gte.${day}T00:00:00Z")
                }
            }

            val req = newRequestBuilder("LeadEngineItem?${queryParts.joinToString("&")}")
                .get()
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: ""

            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Cloud HTTP ${res.code}: $body"))
            }

            val arr = JSONArray(body)
            val list = mutableListOf<LeadItem>()
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)

                val visitsArr = obj.optJSONArray("siteVisits") ?: JSONArray()
                val latestVisitObj = if (visitsArr.length() > 0) visitsArr.optJSONObject(0) else null
                val latestVisit = if (latestVisitObj != null) {
                    LeadLatestVisit(
                        id = latestVisitObj.optString("id"),
                        visitCode = latestVisitObj.optString("visitCode"),
                        status = latestVisitObj.optString("status"),
                        scheduledAt = latestVisitObj.optString("scheduledAt"),
                        isGeofenceVerified = latestVisitObj.optBoolean("isGeofenceVerified", false),
                        distanceToSiteMeters = if (latestVisitObj.has("distanceToSiteMeters") && !latestVisitObj.isNull("distanceToSiteMeters")) {
                            latestVisitObj.optInt("distanceToSiteMeters")
                        } else null
                    )
                } else null

                val callsArr = obj.optJSONArray("callSessions") ?: JSONArray()
                val latestCallObj = if (callsArr.length() > 0) callsArr.optJSONObject(0) else null
                val lastCall = if (latestCallObj != null) {
                    LeadLastCall(
                        durationSeconds = latestCallObj.optInt("durationSeconds", 0),
                        durationFormatted = latestCallObj.cleanStr("durationFormatted") ?: "0s",
                        outcome = latestCallObj.cleanStr("outcome"),
                        calledAt = latestCallObj.cleanStr("createdAt"),
                        aiSummary = latestCallObj.cleanStr("aiSummary"),
                        transcription = latestCallObj.cleanStr("transcription")
                    )
                } else null

                val outreachArr = obj.optJSONArray("outreachLogs") ?: JSONArray()
                val latestOutreachObj = if (outreachArr.length() > 0) outreachArr.optJSONObject(0) else null
                val lastOutreach = if (latestOutreachObj != null) {
                    LeadLastOutreach(
                        channel = latestOutreachObj.optString("channel", "WHATSAPP"),
                        dispatchedAt = latestOutreachObj.optString("dispatchedAt", ""),
                        templateType = latestOutreachObj.cleanStr("templateType"),
                        snippet = latestOutreachObj.cleanStr("messageContent")?.take(60)
                    )
                } else null

                list.add(
                    LeadItem(
                        id = obj.optString("id"),
                        leadCode = obj.cleanStr("leadCode") ?: "",
                        companyName = obj.cleanStr("companyName") ?: "Commercial Prospect",
                        contactPerson = obj.cleanStr("contactPerson") ?: "Decision Maker",
                        phone = obj.cleanStr("phone") ?: "",
                        address = obj.cleanStr("address"),
                        mapsUrl = obj.cleanStr("mapsUrl"),
                        category = obj.cleanStr("category") ?: "Commercial Enterprise",
                        leadTier = obj.cleanStr("leadTier") ?: "B",
                        city = obj.cleanStr("city") ?: "Ahmedabad",
                        status = obj.cleanStr("status") ?: "NEW",
                        bossPriority = obj.cleanStr("bossPriority") ?: "NORMAL",
                        isStarredByBoss = obj.optBoolean("isStarredByBoss", false),
                        bossNotes = obj.cleanStr("bossNotes"),
                        nextFollowUpAt = obj.cleanStr("nextFollowUpAt"),
                        assignedToId = obj.cleanStr("assignedToId"),
                        jobId = obj.cleanStr("jobId"),
                        counts = LeadCounts(
                            visits = visitsArr.length(),
                            calls = callsArr.length(),
                            photos = 0
                        ),
                        latestVisit = latestVisit,
                        lastCall = lastCall,
                        lastOutreach = lastOutreach
                    )
                )
            }

            if (search.isBlank() && filter == "ALL") {
                LocalLeadStore.saveLeadsCache(context, list)
            }
            Result.success(list)
        } catch (e: Exception) {
            Log.e(TAG, "Cloud fetchLeads failed", e)
            Result.failure(e)
        }
    }

    suspend fun createFullLead(
        companyName: String,
        category: String = "CORPORATE_OFFICE",
        segment: String = "COMM-WKSP",
        leadTier: String = "A",
        qualityScore: Int = 85,
        contactPerson: String,
        contactTitle: String? = null,
        phone: String,
        whatsappPhone: String? = null,
        email: String? = null,
        website: String? = null,
        address: String,
        city: String = "Ahmedabad",
        mapsUrl: String? = null,
        scaleSummary: String? = null,
        employeeCount: String? = null,
        bossPriority: String = "HIGH",
        isStarredByBoss: Boolean = true,
        bossNotes: String? = null,
        assignedToId: String? = null
    ): Result<LeadItem> = withContext(Dispatchers.IO) {
        try {
            val id = UUID.randomUUID().toString()
            val rand = (1000..9999).random()
            val leadCode = "DF-LEAD-${SimpleDateFormat("yyyy", Locale.US).format(Date())}-$rand"
            val digits = phone.replace("[^0-9]".toRegex(), "").takeLast(10)
            val normalizedPhone = if (digits.length == 10) "+91 $digits" else phone.trim()
            val waDigits = (whatsappPhone ?: phone).replace("[^0-9]".toRegex(), "").takeLast(10)
            val waPhone = if (waDigits.length == 10) "91$waDigits" else waDigits
            val resolvedContact = if (!contactTitle.isNullOrBlank() && contactPerson.isNotBlank()) {
                "${contactPerson.trim()} (${contactTitle.trim()})"
            } else {
                contactPerson.trim().ifBlank { null }
            }
            val now = isoNow()

            val bodyJson = JSONObject().apply {
                put("id", id)
                put("leadCode", leadCode)
                put("companyName", companyName.trim())
                put("category", category)
                if (resolvedContact != null) put("contactPerson", resolvedContact)
                put("phone", normalizedPhone)
                if (waPhone.isNotBlank()) put("whatsappPhone", waPhone)
                if (!email.isNullOrBlank()) put("email", email.trim())
                if (!website.isNullOrBlank()) put("website", website.trim())
                put("address", address.trim().ifBlank { "$city, Gujarat" })
                put("city", city.trim().ifBlank { "Ahmedabad" })
                if (!mapsUrl.isNullOrBlank()) put("mapsUrl", mapsUrl.trim())
                put("commercialFit", "COMMERCIAL_EXCLUSIVE")
                put("qualityScore", qualityScore)
                put("leadTier", leadTier)
                put("segment", segment)
                if (!scaleSummary.isNullOrBlank()) put("scaleSummary", scaleSummary.trim())
                if (!employeeCount.isNullOrBlank()) put("employeeCount", employeeCount.trim())
                put("bossPriority", bossPriority)
                put("isStarredByBoss", isStarredByBoss)
                if (!bossNotes.isNullOrBlank()) put("bossNotes", bossNotes.trim())
                if (!assignedToId.isNullOrBlank()) put("assignedToId", assignedToId)
                put("status", "NEW")
                put("commercialKeywords", JSONArray().put("Admin Manual Entry"))
                put("createdAt", now)
                put("updatedAt", now)
            }

            val req = newRequestBuilder("LeadEngineItem")
                .addHeader("Prefer", "return=representation")
                .post(bodyJson.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val resText = res.body?.string() ?: ""

            if (res.isSuccessful) {
                Result.success(
                    LeadItem(
                        id = id,
                        leadCode = leadCode,
                        companyName = companyName.trim(),
                        contactPerson = resolvedContact ?: companyName.trim(),
                        phone = normalizedPhone,
                        address = address.trim(),
                        mapsUrl = mapsUrl?.trim(),
                        category = category,
                        leadTier = leadTier,
                        city = city,
                        status = "NEW",
                        bossPriority = bossPriority,
                        isStarredByBoss = isStarredByBoss,
                        bossNotes = bossNotes?.trim(),
                        assignedToId = assignedToId
                    )
                )
            } else {
                Result.failure(Exception("Cloud createFullLead HTTP ${res.code}: $resText"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 2. FULL LEAD PROFILE (WITH LOCAL FALLBACK MERGE)
    // ==========================================

    suspend fun fetchLeadProfile(context: Context, leadId: String): Result<FullLeadProfile> = withContext(Dispatchers.IO) {
        try {
            val selectCols = URLEncoder.encode(
                "*,callSessions:TelephonyCallSession(*),siteVisits:LeadSiteVisit(*,photos:LeadAttachment(*)),outreachLogs:LeadOutreachLog(*)",
                "UTF-8"
            )
            val req = newRequestBuilder("LeadEngineItem?id=eq.$leadId&select=$selectCols")
                .get()
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: ""

            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Cloud profile HTTP ${res.code}: $body"))
            }

            val arr = JSONArray(body)
            if (arr.length() == 0) {
                return@withContext Result.failure(Exception("Lead not found"))
            }
            val leadObj = arr.getJSONObject(0)

            val callsArr = leadObj.optJSONArray("callSessions") ?: JSONArray()
            val calls = mutableListOf<CallSessionDetail>()
            for (i in 0 until callsArr.length()) {
                val c = callsArr.getJSONObject(i)
                calls.add(
                    CallSessionDetail(
                        id = c.optString("id"),
                        sessionCode = c.cleanStr("sessionCode") ?: "",
                        status = c.cleanStr("status") ?: "ENDED",
                        dispatchedAt = c.cleanStr("dispatchedAt"),
                        durationSeconds = c.optInt("durationSeconds", 0),
                        durationFormatted = c.cleanStr("durationFormatted") ?: "${c.optInt("durationSeconds", 0)}s",
                        recordingUrl = c.cleanStr("recordingUrl"),
                        outcome = c.cleanStr("outcome"),
                        quickNotes = c.cleanStr("quickNotes"),
                        transcription = c.cleanStr("transcription"),
                        aiSummary = c.cleanStr("aiSummary"),
                        createdAt = c.cleanStr("createdAt") ?: ""
                    )
                )
            }

            // Merge any locally cached transcripts that haven't synced yet
            val localCalls = LocalLeadStore.getLocalCallTranscripts(context, leadId)
            for (lc in localCalls) {
                if (calls.none { it.id == lc.id }) {
                    calls.add(lc)
                }
            }
            calls.sortByDescending { it.createdAt }

            val visitsArr = leadObj.optJSONArray("siteVisits") ?: JSONArray()
            val visits = mutableListOf<SiteVisitDetail>()
            for (i in 0 until visitsArr.length()) {
                val v = visitsArr.getJSONObject(i)
                val photosArr = v.optJSONArray("photos") ?: JSONArray()
                val photos = mutableListOf<SitePhotoDetail>()
                for (p in 0 until photosArr.length()) {
                    val po = photosArr.getJSONObject(p)
                    photos.add(
                        SitePhotoDetail(
                            id = po.optString("id"),
                            url = po.optString("url"),
                            category = po.optString("category"),
                            caption = po.cleanStr("caption"),
                            createdAt = po.optString("createdAt")
                        )
                    )
                }
                visits.add(
                    SiteVisitDetail(
                        id = v.optString("id"),
                        visitCode = v.optString("visitCode"),
                        status = v.optString("status"),
                        scheduledAt = v.optString("scheduledAt"),
                        checkedInAt = v.cleanStr("checkedInAt"),
                        isGeofenceVerified = v.optBoolean("isGeofenceVerified", false),
                        distanceToSiteMeters = if (v.has("distanceToSiteMeters") && !v.isNull("distanceToSiteMeters")) v.optInt("distanceToSiteMeters") else null,
                        siteReadiness = v.cleanStr("siteReadiness") ?: "Bare Shell",
                        visitNotes = v.cleanStr("visitNotes"),
                        nextAction = v.cleanStr("nextAction"),
                        photos = photos
                    )
                )
            }

            val outreachArr = leadObj.optJSONArray("outreachLogs") ?: JSONArray()
            val messages = mutableListOf<OutreachMessageDetail>()
            for (i in 0 until outreachArr.length()) {
                val m = outreachArr.getJSONObject(i)
                messages.add(
                    OutreachMessageDetail(
                        id = m.optString("id"),
                        channel = m.optString("channel"),
                        recipientPhone = m.optString("recipientPhone"),
                        messageContent = m.optString("messageContent"),
                        templateType = m.cleanStr("templateType"),
                        dispatchedAt = m.optString("dispatchedAt")
                    )
                )
            }
            messages.sortByDescending { it.dispatchedAt }

            Result.success(
                FullLeadProfile(
                    id = leadObj.optString("id"),
                    leadCode = leadObj.cleanStr("leadCode") ?: "",
                    companyName = leadObj.cleanStr("companyName") ?: "",
                    contactPerson = leadObj.cleanStr("contactPerson"),
                    phone = leadObj.cleanStr("phone"),
                    email = leadObj.cleanStr("email"),
                    website = leadObj.cleanStr("website"),
                    mapsUrl = leadObj.cleanStr("mapsUrl"),
                    address = leadObj.cleanStr("address"),
                    city = leadObj.cleanStr("city") ?: "Ahmedabad",
                    category = leadObj.cleanStr("category") ?: "Commercial Enterprise",
                    leadTier = leadObj.cleanStr("leadTier") ?: "B",
                    status = leadObj.cleanStr("status") ?: "NEW",
                    bossPriority = leadObj.cleanStr("bossPriority") ?: "NORMAL",
                    isStarredByBoss = leadObj.optBoolean("isStarredByBoss", false),
                    bossNotes = leadObj.cleanStr("bossNotes"),
                    scaleSummary = leadObj.cleanStr("scaleSummary"),
                    businessOverview = leadObj.cleanStr("businessOverview"),
                    doNotCall = leadObj.optBoolean("doNotCall", false),
                    calls = calls,
                    siteVisits = visits,
                    outreachLogs = messages
                )
            )
        } catch (e: Exception) {
            Log.e(TAG, "Cloud fetchLeadProfile failed", e)
            Result.failure(e)
        }
    }

    // ==========================================
    // 3. STANDALONE AUDIO UPLOAD + ON-PHONE GEMINI TRANSCRIPTION
    // ==========================================

    suspend fun uploadToSupabaseStorage(
        file: File,
        storagePath: String,
        mimeType: String,
        bucket: String = STORAGE_BUCKET
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val uploadUrl = "${baseUrl()}/storage/v1/object/$bucket/$storagePath"
            val req = Request.Builder()
                .url(uploadUrl)
                .addHeader("apikey", apiKey())
                .addHeader("Authorization", "Bearer ${apiKey()}")
                .addHeader("Content-Type", mimeType)
                .addHeader("x-upsert", "true")
                .post(file.asRequestBody(mimeType.toMediaTypeOrNull()))
                .build()

            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: ""
            if (res.isSuccessful) {
                val publicUrl = "${baseUrl()}/storage/v1/object/public/$bucket/$storagePath"
                Result.success(publicUrl)
            } else {
                Result.failure(Exception("Storage HTTP ${res.code}: $body"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    /**
     * Complete standalone audio pipeline:
     * 1) Runs Gemini Verbatim Audio Transcription directly from phone.
     * 2) Uploads audio file directly to Supabase Cloud Storage.
     * 3) Persists TelephonyCallSession row (verbatim transcript + AI summary + audio URL) directly to Supabase DB.
     * 4) Saves locally in 0ms cache so transcript appears immediately even on flaky networks.
     */
    suspend fun processAndSaveRecording(
        context: Context,
        audioFile: File,
        phoneNumber: String,
        knownLeadId: String? = null,
        companyName: String = "Commercial Prospect",
        contactPerson: String? = "Decision Maker",
        durationSeconds: Int = 0,
        repName: String = "Field Agent",
        callStartTime: Long = 0L,
        callEndTime: Long = 0L,
        existingSessionId: String? = null,
        preUploadedRecordingUrl: String? = null
    ): Result<CallSessionDetail> = withContext(Dispatchers.IO) {
        try {
            // 1. Transcribe verbatim via Google Gemini API straight from the phone
            val gemini = GeminiTranscriber.transcribeAudio(
                audioFile = audioFile,
                companyName = companyName,
                contactPerson = contactPerson,
                durationSeconds = durationSeconds
            )

            // 2. Upload recording to Supabase Cloud Storage (or reuse already uploaded URL on retry)
            val recordingUrl = if (!preUploadedRecordingUrl.isNullOrBlank() && preUploadedRecordingUrl.startsWith("http")) {
                preUploadedRecordingUrl
            } else {
                val today = todayDateStr()
                val safeName = audioFile.name.replace("[^a-zA-Z0-9._-]".toRegex(), "_")
                val storagePath = "$today/${System.currentTimeMillis()}_$safeName"
                val mime = GeminiTranscriber.mimeTypeForFile(audioFile.name)

                val storageRes = uploadToSupabaseStorage(audioFile, storagePath, mime)
                storageRes.getOrNull() ?: audioFile.absolutePath
            }

            // 3. Resolve leadId from phone if not provided
            var targetLeadId = knownLeadId
            var resolvedCompany = companyName
            var resolvedContact = contactPerson
            val last10 = phoneNumber.replace("[^0-9]".toRegex(), "").takeLast(10)

            if (targetLeadId.isNullOrBlank() && last10.isNotBlank()) {
                val enc = URLEncoder.encode("*$last10*", "UTF-8")
                val leadLookup = newRequestBuilder("LeadEngineItem?or=(phone.ilike.$enc,whatsappPhone.ilike.$enc)&select=id,companyName,contactPerson&limit=1")
                    .get().build()
                val lRes = client.newCall(leadLookup).execute()
                if (lRes.isSuccessful) {
                    val arr = JSONArray(lRes.body?.string() ?: "[]")
                    if (arr.length() > 0) {
                        val lObj = arr.getJSONObject(0)
                        targetLeadId = lObj.optString("id")
                        resolvedCompany = lObj.cleanStr("companyName") ?: resolvedCompany
                        resolvedContact = lObj.cleanStr("contactPerson") ?: resolvedContact
                    }
                }
            }

            // 4. Insert or Update TelephonyCallSession directly in Supabase PostgreSQL (prevents duplicates on retry/postCallLog)
            val sessionId = existingSessionId?.takeIf { it.isNotBlank() } ?: UUID.randomUUID().toString()
            val sessionCode = "DF-MOB-${System.currentTimeMillis().toString().takeLast(6)}-${(100..999).random()}"
            val nowIso = isoNow()
            val durText = if (durationSeconds > 0) "${durationSeconds}s" else "Recorded"

            val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
            }
            val startIso = if (callStartTime > 0L) sdf.format(Date(callStartTime)) else nowIso
            val endIso = if (callEndTime > 0L) sdf.format(Date(callEndTime)) else nowIso

            val sessionJson = JSONObject().apply {
                if (existingSessionId.isNullOrBlank()) {
                    put("id", sessionId)
                    put("sessionCode", sessionCode)
                    if (!targetLeadId.isNullOrBlank()) put("leadId", targetLeadId)
                    put("companyName", resolvedCompany)
                    if (!resolvedContact.isNullOrBlank()) put("contactPerson", resolvedContact)
                    put("phoneNumber", phoneNumber.ifBlank { last10.ifBlank { "VOICE_MEMO" } })
                    put("phoneType", "MOBILE")
                    put("status", "ENDED")
                    put("dispatchedAt", startIso)
                    put("connectedAt", startIso)
                    put("endedAt", endIso)
                    put("durationSeconds", durationSeconds)
                    put("durationFormatted", durText)
                    put("createdAt", nowIso)
                }
                put("recordingUrl", recordingUrl)
                if (durationSeconds > 0) put("recordingDuration", durationSeconds)
                put("outcome", gemini.detectedOutcome)
                put("detectedOutcome", gemini.detectedOutcome)
                put("aiSummary", gemini.aiSummary)
                put("transcription", gemini.transcription)
                put("aiDispositionReady", true)
                put("quickNotes", "Transcribed standalone via mobile Gemini AI ($repName)")
                put("updatedAt", nowIso)
            }

            val writeReq = if (!existingSessionId.isNullOrBlank()) {
                newRequestBuilder("TelephonyCallSession?id=eq.$sessionId")
                    .patch(sessionJson.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            } else {
                newRequestBuilder("TelephonyCallSession")
                    .post(sessionJson.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            }
            val insertRes = client.newCall(writeReq).execute()
            if (!insertRes.isSuccessful) {
                Log.w(TAG, "Cloud session save warning HTTP ${insertRes.code}: ${insertRes.body?.string()}")
            }

            if (!targetLeadId.isNullOrBlank()) {
                val leadPatch = JSONObject().apply {
                    put("status", "CONTACTED")
                    put("updatedAt", nowIso)
                }
                val pReq = newRequestBuilder("LeadEngineItem?id=eq.$targetLeadId")
                    .patch(leadPatch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
                client.newCall(pReq).execute().close()
            }

            val detail = CallSessionDetail(
                id = sessionId,
                sessionCode = sessionCode,
                status = "ENDED",
                dispatchedAt = startIso,
                durationSeconds = durationSeconds,
                durationFormatted = durText,
                recordingUrl = recordingUrl,
                outcome = gemini.detectedOutcome,
                quickNotes = "Transcribed standalone via mobile Gemini AI",
                transcription = gemini.transcription,
                aiSummary = gemini.aiSummary,
                createdAt = nowIso
            )

            if (!targetLeadId.isNullOrBlank()) {
                LocalLeadStore.saveLocalCallTranscript(context, targetLeadId, detail)
            }

            Result.success(detail)
        } catch (e: Exception) {
            Log.e(TAG, "processAndSaveRecording failed", e)
            Result.failure(e)
        }
    }

    // ==========================================
    // 4. CALL LOGGING & DISPOSITION
    // ==========================================

    suspend fun postCallLog(
        phoneNumber: String,
        durationSeconds: Int,
        callType: String,
        repName: String,
        callStartTime: Long,
        callEndTime: Long,
        knownLeadId: String? = null,
        knownCompanyName: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val last10 = phoneNumber.replace("[^0-9]".toRegex(), "").takeLast(10)
            var targetLeadId: String? = knownLeadId
            var companyName = knownCompanyName?.takeIf { it.isNotBlank() } ?: phoneNumber
            var contactPerson: String? = null

            if (targetLeadId.isNullOrBlank() && last10.isNotBlank()) {
                val enc = URLEncoder.encode("*$last10*", "UTF-8")
                val req = newRequestBuilder("LeadEngineItem?or=(phone.ilike.$enc,whatsappPhone.ilike.$enc)&select=id,companyName,contactPerson&order=createdAt.desc&limit=1").get().build()
                val res = client.newCall(req).execute()
                if (res.isSuccessful) {
                    val arr = JSONArray(res.body?.string() ?: "[]")
                    if (arr.length() > 0) {
                        val o = arr.getJSONObject(0)
                        targetLeadId = o.optString("id")
                        companyName = o.cleanStr("companyName") ?: companyName
                        contactPerson = o.cleanStr("contactPerson")
                    }
                }
            }

            val sessionId = UUID.randomUUID().toString()
            val sessionCode = "DF-MOB-${System.currentTimeMillis().toString().takeLast(6)}-${(100..999).random()}"
            val nowIso = isoNow()
            val durLabel = if (durationSeconds <= 0) "0s (Unanswered)" else "${durationSeconds}s"

            val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
            }
            val startIso = if (callStartTime > 0L) sdf.format(Date(callStartTime)) else nowIso
            val endIso = if (callEndTime > 0L) sdf.format(Date(callEndTime)) else nowIso

            val bodyJson = JSONObject().apply {
                put("id", sessionId)
                put("sessionCode", sessionCode)
                if (targetLeadId != null) put("leadId", targetLeadId)
                put("companyName", companyName)
                if (contactPerson != null) put("contactPerson", contactPerson)
                put("phoneNumber", phoneNumber)
                put("phoneType", "MOBILE")
                put("status", "ENDED")
                put("dispatchedAt", startIso)
                put("connectedAt", startIso)
                put("endedAt", endIso)
                put("durationSeconds", durationSeconds)
                put("durationFormatted", durLabel)
                put("quickNotes", "Direct Mobile Call ($callType) by $repName")
                put("createdAt", nowIso)
                put("updatedAt", nowIso)
            }

            val req = newRequestBuilder("TelephonyCallSession")
                .post(bodyJson.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()

            if (targetLeadId != null) {
                val leadPatch = JSONObject().apply {
                    put("status", "CONTACTED")
                    put("updatedAt", nowIso)
                }
                client.newCall(
                    newRequestBuilder("LeadEngineItem?id=eq.$targetLeadId")
                        .patch(leadPatch.toString().toRequestBody("application/json".toMediaType()))
                        .build()
                ).execute().close()
            }

            if (res.isSuccessful) Result.success(sessionId)
            else Result.failure(Exception("Cloud call-log HTTP ${res.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun logOutreach(
        leadId: String,
        channel: String,
        recipientPhone: String,
        messageContent: String,
        templateType: String,
        repName: String
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            var resolvedLeadId = leadId
            if (leadId.startsWith("PHONE-")) {
                val last10 = leadId.removePrefix("PHONE-").replace("[^0-9]".toRegex(), "").takeLast(10)
                if (last10.isNotBlank()) {
                    val enc = URLEncoder.encode("*$last10*", "UTF-8")
                    val lReq = newRequestBuilder("LeadEngineItem?or=(phone.ilike.$enc,whatsappPhone.ilike.$enc)&select=id&limit=1").get().build()
                    val lRes = client.newCall(lReq).execute()
                    if (lRes.isSuccessful) {
                        val arr = JSONArray(lRes.body?.string() ?: "[]")
                        if (arr.length() > 0) resolvedLeadId = arr.getJSONObject(0).optString("id")
                    }
                }
            }
            if (resolvedLeadId.startsWith("PHONE-")) {
                return@withContext Result.success("SKIPPED_NO_LEAD")
            }

            val id = UUID.randomUUID().toString()
            val nowIso = isoNow()
            val payload = JSONObject().apply {
                put("id", id)
                put("leadId", resolvedLeadId)
                put("channel", channel)
                put("recipientPhone", recipientPhone)
                put("messageContent", messageContent)
                put("templateType", templateType)
                put("repName", repName)
                put("dispatchedAt", nowIso)
                put("createdAt", nowIso)
            }

            val req = newRequestBuilder("LeadOutreachLog")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            if (res.isSuccessful) Result.success(id)
            else Result.failure(Exception("Cloud logOutreach HTTP ${res.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 5. D'FURN PRODUCTS CATALOGUE
    // ==========================================

    suspend fun fetchProducts(context: Context): Result<List<DfurnProductCategory>> = withContext(Dispatchers.IO) {
        try {
            val selectCols = URLEncoder.encode(
                "id,name,code,masterProducts:MasterProduct(id,code,name,nakedDimensions,unitOfMeasurement,baseSellingRate,thumbnail,images)",
                "UTF-8"
            )
            val req = newRequestBuilder("Category?select=$selectCols&order=name.asc").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: ""
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Cloud products HTTP ${res.code}: $body"))
            }

            val arr = JSONArray(body)
            val categories = mutableListOf<DfurnProductCategory>()
            for (i in 0 until arr.length()) {
                val c = arr.getJSONObject(i)
                val prodArr = c.optJSONArray("masterProducts") ?: JSONArray()
                val prods = mutableListOf<DfurnProductItem>()
                for (j in 0 until prodArr.length()) {
                    val p = prodArr.getJSONObject(j)
                    val dimObj = p.optJSONObject("nakedDimensions")
                    val l = dimObj?.optInt("l", 1200) ?: 1200
                    val b = dimObj?.optInt("b", dimObj.optInt("w", 600)) ?: 600
                    val h = dimObj?.optInt("h", 750) ?: 750
                    val dims = DfurnDimensions(l, b, h)

                    var resolvedImageUrl = p.cleanStr("thumbnail")
                    if (resolvedImageUrl == null) {
                        val imgArr = p.optJSONArray("images")
                        if (imgArr != null && imgArr.length() > 0) {
                            for (k in 0 until imgArr.length()) {
                                val imgObj = imgArr.optJSONObject(k)
                                if (imgObj != null) {
                                    if (imgObj.optBoolean("isPrimary", false)) {
                                        resolvedImageUrl = imgObj.cleanStr("url")
                                        break
                                    }
                                } else {
                                    val rawUrl = imgArr.optString(k)
                                    if (rawUrl.startsWith("http")) {
                                        resolvedImageUrl = rawUrl
                                        break
                                    }
                                }
                            }
                            if (resolvedImageUrl == null) {
                                resolvedImageUrl = imgArr.optJSONObject(0)?.cleanStr("url")
                                    ?: imgArr.optString(0).takeIf { it.startsWith("http") }
                            }
                        }
                    }

                    prods.add(
                        DfurnProductItem(
                            id = p.optString("id"),
                            code = p.optString("code"),
                            name = p.optString("name"),
                            dimensions = dims,
                            dimensionsFormatted = dims.toFormattedString(),
                            unit = p.cleanStr("unitOfMeasurement") ?: "Nos",
                            rate = p.optDouble("baseSellingRate", 0.0),
                            imageUrl = ProductImageLoader.toFastThumbUrl(resolvedImageUrl)
                        )
                    )
                }
                categories.add(
                    DfurnProductCategory(
                        id = c.optString("id"),
                        name = c.optString("name"),
                        code = c.cleanStr("code") ?: "CAT",
                        products = prods
                    )
                )
            }

            LocalLeadStore.saveProductsCache(context, categories)
            Result.success(categories)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 6. GPS GEOFENCED SITE VISITS & SITE PHOTOS
    // ==========================================

    private fun extractCoordsFromMapsUrl(url: String?): Pair<Double, Double>? {
        if (url.isNullOrBlank()) return null
        val regex = Regex("@(-?\\d+\\.\\d+),(-?\\d+\\.\\d+)")
        val m = regex.find(url) ?: Regex("[?&]q=(-?\\d+\\.\\d+),(-?\\d+\\.\\d+)").find(url)
        return m?.let { it.groupValues[1].toDoubleOrNull()?.let { lat -> it.groupValues[2].toDoubleOrNull()?.let { lng -> lat to lng } } }
    }

    private fun haversineMeters(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Int {
        val r = 6371000.0
        val dLat = Math.toRadians(lat2 - lat1)
        val dLon = Math.toRadians(lon2 - lon1)
        val a = sin(dLat / 2) * sin(dLat / 2) +
            cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) *
            sin(dLon / 2) * sin(dLon / 2)
        val c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return (r * c).roundToInt()
    }

    suspend fun checkInSiteVisit(
        visitId: String?,
        leadId: String,
        lat: Double,
        lng: Double,
        address: String?,
        leadMapsUrl: String? = null
    ): Result<JSONObject> = withContext(Dispatchers.IO) {
        try {
            val targetCoords = extractCoordsFromMapsUrl(leadMapsUrl)
            val distMeters: Int
            val verified: Boolean
            if (targetCoords != null) {
                distMeters = haversineMeters(lat, lng, targetCoords.first, targetCoords.second)
                verified = distMeters <= 200
            } else {
                distMeters = 0
                verified = true
            }

            if (!verified) {
                return@withContext Result.success(JSONObject().apply {
                    put("success", false)
                    put("blocked", true)
                    put("isGeofenceVerified", false)
                    put("distanceMeters", distMeters)
                })
            }

            val nowIso = isoNow()
            val resolvedVisitId: String
            val visitCode: String

            if (!visitId.isNullOrBlank()) {
                resolvedVisitId = visitId
                visitCode = "DF-VST-UPD"
                val patch = JSONObject().apply {
                    put("status", "IN_PROGRESS")
                    put("checkedInAt", nowIso)
                    put("checkInLat", lat)
                    put("checkInLng", lng)
                    if (!address.isNullOrBlank()) put("checkInAddress", address)
                    put("distanceToSiteMeters", distMeters)
                    put("isGeofenceVerified", verified)
                    put("updatedAt", nowIso)
                }
                val req = newRequestBuilder("LeadSiteVisit?id=eq.$resolvedVisitId")
                    .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
                val res = client.newCall(req).execute()
                if (!res.isSuccessful) {
                    return@withContext Result.failure(Exception("Cloud check-in HTTP ${res.code}"))
                }
            } else {
                resolvedVisitId = UUID.randomUUID().toString()
                visitCode = "DF-VST-${SimpleDateFormat("yyyyMMdd", Locale.US).format(Date())}-${(1000..9999).random()}"
                val insert = JSONObject().apply {
                    put("id", resolvedVisitId)
                    put("visitCode", visitCode)
                    put("leadId", leadId)
                    put("status", "IN_PROGRESS")
                    put("scheduledAt", nowIso)
                    put("checkedInAt", nowIso)
                    put("checkInLat", lat)
                    put("checkInLng", lng)
                    if (!address.isNullOrBlank()) put("checkInAddress", address)
                    put("distanceToSiteMeters", distMeters)
                    put("isGeofenceVerified", verified)
                    put("propertyType", "Commercial Office")
                    put("createdAt", nowIso)
                    put("updatedAt", nowIso)
                }
                val req = newRequestBuilder("LeadSiteVisit")
                    .post(insert.toString().toRequestBody("application/json".toMediaType()))
                    .build()
                val res = client.newCall(req).execute()
                if (!res.isSuccessful) {
                    return@withContext Result.failure(Exception("Cloud check-in insert HTTP ${res.code}"))
                }
            }

            Result.success(JSONObject().apply {
                put("success", true)
                put("isGeofenceVerified", verified)
                put("distanceMeters", distMeters)
                put("visit", JSONObject().apply {
                    put("id", resolvedVisitId)
                    put("visitCode", visitCode)
                    put("status", "IN_PROGRESS")
                })
            })
        } catch (e: Exception) {
            Result.failure(e)
        }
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
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val nowIso = isoNow()
            val patch = JSONObject().apply {
                put("status", "COMPLETED")
                put("checkedOutAt", nowIso)
                put("siteReadiness", siteReadiness)
                put("productRequirements", productRequirements)
                put("measurements", measurements)
                if (!metContactName.isNullOrBlank()) put("metContactName", metContactName)
                if (!metContactRole.isNullOrBlank()) put("metContactRole", metContactRole)
                if (!metContactPhone.isNullOrBlank()) put("metContactPhone", metContactPhone)
                if (!visitNotes.isNullOrBlank()) put("visitNotes", visitNotes)
                put("nextAction", nextAction)
                put("updatedAt", nowIso)
            }

            val req = newRequestBuilder("LeadSiteVisit?id=eq.$visitId")
                .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            if (res.isSuccessful) Result.success("COMPLETED")
            else Result.failure(Exception("Cloud complete visit HTTP ${res.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun uploadSitePhoto(
        photoFile: File,
        leadId: String,
        siteVisitId: String?,
        category: String,
        caption: String?,
        agentName: String
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val uploadReadyFile = compressSitePhotoIfLarge(photoFile)
            val today = todayDateStr()
            val safeName = uploadReadyFile.name.replace("[^a-zA-Z0-9._-]".toRegex(), "_")
            val storagePath = "$today/${System.currentTimeMillis()}_$safeName"
            val urlRes = uploadToSupabaseStorage(
                file = uploadReadyFile,
                storagePath = storagePath,
                mimeType = "image/jpeg",
                bucket = SITE_PHOTOS_BUCKET
            )
            val publicUrl = urlRes.getOrElse { return@withContext Result.failure(it) }

            val attachId = UUID.randomUUID().toString()
            val payload = JSONObject().apply {
                put("id", attachId)
                put("leadId", leadId)
                if (!siteVisitId.isNullOrBlank()) put("siteVisitId", siteVisitId)
                put("category", category)
                put("originalName", photoFile.name)
                put("mimeType", "image/jpeg")
                put("sizeBytes", uploadReadyFile.length())
                put("url", publicUrl)
                if (!caption.isNullOrBlank()) put("caption", caption)
                put("uploadedByName", agentName)
                put("createdAt", isoNow())
            }

            val req = newRequestBuilder("LeadAttachment")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            if (uploadReadyFile.absolutePath != photoFile.absolutePath) {
                uploadReadyFile.delete()
            }
            if (res.isSuccessful) Result.success(publicUrl)
            else Result.failure(Exception("Cloud photo link HTTP ${res.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    private fun compressSitePhotoIfLarge(source: File): File {
        if (!source.exists() || source.length() <= 450_000L) return source
        return try {
            val bounds = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
            android.graphics.BitmapFactory.decodeFile(source.absolutePath, bounds)
            val maxDim = maxOf(bounds.outWidth, bounds.outHeight)
            var sampleSize = 1
            while (maxDim / sampleSize > 1600) {
                sampleSize *= 2
            }
            val decodeOpts = android.graphics.BitmapFactory.Options().apply {
                inSampleSize = sampleSize
            }
            val bitmap = android.graphics.BitmapFactory.decodeFile(source.absolutePath, decodeOpts) ?: return source
            val outFile = File(source.parentFile ?: source.absoluteFile.parentFile, "cmp_${source.nameWithoutExtension}.jpg")
            java.io.FileOutputStream(outFile).use { fos ->
                bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, 82, fos)
            }
            bitmap.recycle()
            if (outFile.exists() && outFile.length() > 1024L && outFile.length() < source.length()) {
                outFile
            } else {
                outFile.delete()
                source
            }
        } catch (_: Exception) {
            source
        }
    }

    // ==========================================
    // 7. STANDALONE LEAD -> ENQUIRY CONVERSION
    // ==========================================

    suspend fun convertToEnquiry(leadId: String, repName: String = "Mobile Sales Rep"): Result<String> = withContext(Dispatchers.IO) {
        try {
            val lReq = newRequestBuilder("LeadEngineItem?id=eq.$leadId&limit=1").get().build()
            val lRes = client.newCall(lReq).execute()
            val lBody = lRes.body?.string() ?: "[]"
            val lArr = JSONArray(lBody)
            if (lArr.length() == 0) return@withContext Result.failure(Exception("Lead not found"))
            val lead = lArr.getJSONObject(0)

            val existingEnq = lead.cleanStr("convertedEnquiryId")
            if (existingEnq != null) {
                return@withContext Result.failure(Exception("Lead is already converted to an enquiry"))
            }

            val companyName = lead.cleanStr("companyName") ?: "Commercial Client"
            val phone = lead.cleanStr("phone") ?: lead.cleanStr("whatsappPhone")
            val email = lead.cleanStr("email")
            val nowIso = isoNow()

            // 1. Create Client
            val clientId = UUID.randomUUID().toString()
            val clientCode = "DF/C/B2B/${(10000..99999).random()}"
            val clientJson = JSONObject().apply {
                put("id", clientId)
                put("clientCode", clientCode)
                put("clientType", "Business")
                put("businessMode", "B2B")
                put("name", companyName)
                put("companyName", companyName)
                if (lead.cleanStr("contactPerson") != null) put("contactPerson", lead.cleanStr("contactPerson"))
                put("phones", JSONArray().apply { if (phone != null) put(phone) })
                put("emails", JSONArray().apply { if (email != null) put(email) })
                put("sourceCategory", "LEAD_ENGINE")
                put("sourceName", lead.cleanStr("category") ?: "MOBILE_FIELD")
                put("country", "India")
                put("state", "Gujarat")
                put("createdAt", nowIso)
                put("updatedAt", nowIso)
            }
            val cRes = client.newCall(
                newRequestBuilder("Client").post(clientJson.toString().toRequestBody("application/json".toMediaType())).build()
            ).execute()
            if (!cRes.isSuccessful) {
                return@withContext Result.failure(Exception("Client create HTTP ${cRes.code}: ${cRes.body?.string()}"))
            }

            // 2. Create Enquiry
            val enqId = UUID.randomUUID().toString()
            val enqNum = "DF_ENQ_${System.currentTimeMillis().toString().takeLast(6)}"
            val leadCode = lead.cleanStr("leadCode") ?: "LEAD"
            val enqJson = JSONObject().apply {
                put("id", enqId)
                put("enquiryNumber", enqNum)
                put("clientId", clientId)
                put("stage", "Qualified")
                put("outcome", "Open")
                put("brief", "Converted standalone from Mobile App ($leadCode) · Category: ${lead.cleanStr("category") ?: "Commercial"}")
                put("enteredByName", repName)
                put("origin", JSONObject().apply {
                    put("channel", "MOBILE_STANDALONE")
                    put("leadCode", leadCode)
                    put("convertedAt", nowIso)
                })
                put("originKey", "lead_engine:${leadCode.lowercase()}")
                put("createdAt", nowIso)
                put("updatedAt", nowIso)
            }
            val eRes = client.newCall(
                newRequestBuilder("Enquiry").post(enqJson.toString().toRequestBody("application/json".toMediaType())).build()
            ).execute()
            if (!eRes.isSuccessful) {
                return@withContext Result.failure(Exception("Enquiry create HTTP ${eRes.code}: ${eRes.body?.string()}"))
            }

            // 3. Link back to LeadEngineItem
            val leadPatch = JSONObject().apply {
                put("status", "CONVERTED")
                put("convertedEnquiryId", enqId)
                put("updatedAt", nowIso)
            }
            client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId")
                    .patch(leadPatch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute().close()

            Result.success(enqNum)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 8. AUTHENTICATION, TELEMETRY & ADMIN MONITOR
    // ==========================================

    suspend fun authenticateUser(username: String, password: String): Result<LoggedInUserSession> = withContext(Dispatchers.IO) {
        try {
            val encUser = URLEncoder.encode(username, "UTF-8")
            val selectCols = URLEncoder.encode(
                "id,name,username,password,role,employeeId,employee:Employee(id,name,assignedCategories)",
                "UTF-8"
            )
            val req = newRequestBuilder("User?username=eq.$encUser&select=$selectCols&limit=1").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "[]"
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Auth HTTP ${res.code}"))
            }

            val arr = JSONArray(body)
            if (arr.length() == 0) {
                return@withContext Result.failure(Exception("Username not found"))
            }

            val u = arr.getJSONObject(0)
            val storedPass = u.optString("password", "")
            if (!AuthSessionManager.verifyPassword(password, storedPass)) {
                return@withContext Result.failure(Exception("Incorrect password"))
            }

            val empObj = u.optJSONObject("employee")
            val catList = mutableListOf<String>()
            val catArr = empObj?.optJSONArray("assignedCategories")
            if (catArr != null) {
                for (i in 0 until catArr.length()) {
                    val c = catArr.optString(i, "").trim()
                    if (c.isNotBlank()) catList.add(c)
                }
            }

            Result.success(
                LoggedInUserSession(
                    userId = u.optString("id"),
                    name = u.cleanStr("name") ?: username,
                    username = u.optString("username"),
                    role = u.cleanStr("role") ?: "SALES",
                    employeeId = u.cleanStr("employeeId"),
                    assignedCategories = catList
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun insertActivityLog(
        userId: String?,
        employeeId: String?,
        employeeName: String,
        eventType: String,
        leadId: String? = null,
        leadName: String? = null,
        description: String,
        metadata: JSONObject? = null,
        lat: Double? = null,
        lng: Double? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val id = UUID.randomUUID().toString()
            val payload = JSONObject().apply {
                put("id", id)
                if (!userId.isNullOrBlank()) put("userId", userId)
                if (!employeeId.isNullOrBlank()) put("employeeId", employeeId)
                put("employeeName", employeeName)
                put("eventType", eventType)
                if (!leadId.isNullOrBlank()) put("leadId", leadId)
                if (!leadName.isNullOrBlank()) put("leadName", leadName)
                put("description", description)
                if (metadata != null) put("metadata", metadata)
                if (lat != null) put("lat", lat)
                if (lng != null) put("lng", lng)
                put("createdAt", isoNow())
            }

            val req = newRequestBuilder("AgentActivityLog")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            if (res.isSuccessful) Result.success(id)
            else Result.failure(Exception("Activity insert HTTP ${res.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun recordLocationPing(
        employeeId: String?,
        employeeName: String,
        lat: Double,
        lng: Double,
        accuracyMeters: Double?,
        speedMps: Double?,
        batteryPct: Int?,
        isMoving: Boolean
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val id = UUID.randomUUID().toString()
            val nowIso = isoNow()
            val payload = JSONObject().apply {
                put("id", id)
                if (!employeeId.isNullOrBlank()) put("employeeId", employeeId)
                put("employeeName", employeeName)
                put("lat", lat)
                put("lng", lng)
                if (accuracyMeters != null) put("accuracyMeters", accuracyMeters)
                if (speedMps != null) put("speedMps", speedMps)
                if (batteryPct != null) put("batteryPct", batteryPct)
                put("isMoving", isMoving)
                put("recordedAt", nowIso)
            }
            client.newCall(
                newRequestBuilder("AgentLocationPing")
                    .post(payload.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute().close()

            if (!employeeId.isNullOrBlank()) {
                val empPatch = JSONObject().apply {
                    put("lastActiveAt", nowIso)
                    put("lastKnownLat", lat)
                    put("lastKnownLng", lng)
                    put("updatedAt", nowIso)
                }
                client.newCall(
                    newRequestBuilder("Employee?id=eq.$employeeId")
                        .patch(empPatch.toString().toRequestBody("application/json".toMediaType()))
                        .build()
                ).execute().close()
            }
            Result.success(id)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun submitCallDispositionDirect(
        sessionId: String?,
        phoneNumber: String?,
        outcome: String,
        quickNotes: String?
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val nowIso = isoNow()
            val patch = JSONObject().apply {
                put("outcome", outcome)
                if (!quickNotes.isNullOrBlank()) put("quickNotes", quickNotes)
                put("dispositionSaved", true)
                put("updatedAt", nowIso)
            }

            if (!sessionId.isNullOrBlank() && !sessionId.startsWith("MOBILE-") && !sessionId.startsWith("DIRECT-")) {
                val req = newRequestBuilder("TelephonyCallSession?id=eq.$sessionId")
                    .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
                val res = client.newCall(req).execute()
                if (res.isSuccessful) return@withContext Result.success("SAVED")
            }

            val last10 = (phoneNumber ?: "").replace("[^0-9]".toRegex(), "").takeLast(10)
            if (last10.isNotBlank()) {
                val enc = URLEncoder.encode("*$last10*", "UTF-8")
                val findReq = newRequestBuilder("TelephonyCallSession?phoneNumber=ilike.$enc&order=createdAt.desc&limit=1").get().build()
                val findRes = client.newCall(findReq).execute()
                val arr = JSONArray(findRes.body?.string() ?: "[]")
                if (arr.length() > 0) {
                    val foundId = arr.getJSONObject(0).optString("id")
                    val pReq = newRequestBuilder("TelephonyCallSession?id=eq.$foundId")
                        .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                        .build()
                    client.newCall(pReq).execute().close()
                }
            }
            Result.success("SAVED")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchLeadManagers(): Result<List<LeadManagerSummary>> = withContext(Dispatchers.IO) {
        try {
            val selectCols = URLEncoder.encode(
                "id,username,role,employee:Employee!inner(id,employeeCode,name,designation,phone,assignedCategories,lastActiveAt,lastKnownLat,lastKnownLng,isActive)",
                "UTF-8"
            )
            val req = newRequestBuilder("User?role=eq.SALES&employeeId=not.is.null&select=$selectCols").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "[]"
            if (!res.isSuccessful) return@withContext Result.failure(Exception("Managers HTTP ${res.code}"))

            val arr = JSONArray(body)
            val list = mutableListOf<LeadManagerSummary>()
            for (i in 0 until arr.length()) {
                val u = arr.getJSONObject(i)
                val o = u.optJSONObject("employee") ?: continue
                if (!o.optBoolean("isActive", true)) continue

                val cats = mutableListOf<String>()
                val catArr = o.optJSONArray("assignedCategories")
                if (catArr != null) {
                    for (j in 0 until catArr.length()) {
                        val c = catArr.optString(j, "").trim()
                        if (c.isNotBlank()) cats.add(c)
                    }
                }
                list.add(
                    LeadManagerSummary(
                        employeeId = o.optString("id"),
                        employeeCode = o.cleanStr("employeeCode") ?: "",
                        name = o.cleanStr("name") ?: "Lead Manager",
                        designation = o.cleanStr("designation") ?: "Sales",
                        phone = o.cleanStr("phone") ?: "",
                        assignedCategories = cats,
                        lastActiveAt = o.cleanStr("lastActiveAt"),
                        lastKnownLat = if (o.has("lastKnownLat") && !o.isNull("lastKnownLat")) o.optDouble("lastKnownLat") else null,
                        lastKnownLng = if (o.has("lastKnownLng") && !o.isNull("lastKnownLng")) o.optDouble("lastKnownLng") else null
                    )
                )
            }
            Result.success(list.sortedBy { it.name.lowercase() })
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun createSalesManagerAccount(
        fullName: String,
        phone: String?,
        designation: String,
        username: String,
        password: String,
        role: String,
        categories: List<String>
    ): Result<LeadManagerSummary> = withContext(Dispatchers.IO) {
        try {
            val cleanUsername = username.trim()
            val encUser = URLEncoder.encode(cleanUsername, "UTF-8")
            val checkReq = newRequestBuilder("User?username=eq.$encUser&select=id&limit=1").get().build()
            val checkRes = client.newCall(checkReq).execute()
            val existingArr = JSONArray(checkRes.body?.string() ?: "[]")
            if (existingArr.length() > 0) {
                return@withContext Result.failure(Exception("Username '@$cleanUsername' already exists."))
            }

            val nowIso = isoNow()
            val empId = UUID.randomUUID().toString()
            val empCode = "SLS-${(1000..9999).random()}"

            val deptReq = newRequestBuilder("Department?code=eq.DEP-OFFC&select=id&limit=1").get().build()
            val deptRes = client.newCall(deptReq).execute()
            val deptArr = JSONArray(deptRes.body?.string() ?: "[]")
            val salesDeptId = if (deptArr.length() > 0) {
                deptArr.getJSONObject(0).optString("id", "6a7ed5f0-40d5-4f4c-aab2-521ef695067a")
            } else {
                val anyDeptReq = newRequestBuilder("Department?select=id&limit=1").get().build()
                val anyDeptArr = JSONArray(client.newCall(anyDeptReq).execute().body?.string() ?: "[]")
                if (anyDeptArr.length() > 0) anyDeptArr.getJSONObject(0).optString("id")
                else "6a7ed5f0-40d5-4f4c-aab2-521ef695067a"
            }

            val catArr = JSONArray()
            categories.forEach { catArr.put(it) }
            val safePhone = phone?.trim()?.ifBlank { "Not provided" } ?: "Not provided"

            val empPayload = JSONObject().apply {
                put("id", empId)
                put("employeeCode", empCode)
                put("name", fullName.trim())
                put("departmentId", salesDeptId)
                put("designation", designation.trim().ifBlank { "Commercial Sales Executive" })
                put("phone", safePhone)
                put("isActive", true)
                put("telephonyEnabled", true)
                put("assignedCategories", catArr)
                put("createdAt", nowIso)
                put("updatedAt", nowIso)
            }
            val empReq = newRequestBuilder("Employee")
                .post(empPayload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val empRes = client.newCall(empReq).execute()
            if (!empRes.isSuccessful) {
                val errBody = empRes.body?.string() ?: ""
                return@withContext Result.failure(Exception("Employee create HTTP ${empRes.code}: $errBody"))
            }

            val userId = UUID.randomUUID().toString()
            val hashedPassword = AuthSessionManager.hashPassword(password)
            val userPayload = JSONObject().apply {
                put("id", userId)
                put("name", fullName.trim())
                put("username", cleanUsername)
                put("password", hashedPassword)
                put("role", role)
                put("employeeId", empId)
                put("telephonyEnabled", true)
                put("createdAt", nowIso)
                put("updatedAt", nowIso)
            }
            val userReq = newRequestBuilder("User")
                .post(userPayload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val userRes = client.newCall(userReq).execute()
            if (!userRes.isSuccessful) {
                val errBody = userRes.body?.string() ?: ""
                client.newCall(newRequestBuilder("Employee?id=eq.$empId").delete().build()).execute().close()
                return@withContext Result.failure(Exception("User create HTTP ${userRes.code}: $errBody"))
            }

            Result.success(
                LeadManagerSummary(
                    employeeId = empId,
                    employeeCode = empCode,
                    name = fullName.trim(),
                    designation = designation.trim().ifBlank { "Commercial Sales Executive" },
                    phone = phone?.trim() ?: "",
                    assignedCategories = categories
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun removeSalesManagerAccount(employeeId: String): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val clearLeadPatch = JSONObject().apply { put("assignedToId", JSONObject.NULL) }
            client.newCall(
                newRequestBuilder("LeadEngineItem?assignedToId=eq.$employeeId")
                    .patch(clearLeadPatch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute().close()
            client.newCall(
                newRequestBuilder("LeadGenerationJob?assignedToId=eq.$employeeId")
                    .patch(clearLeadPatch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute().close()

            client.newCall(
                newRequestBuilder("User?employeeId=eq.$employeeId").delete().build()
            ).execute().close()

            val empPatch = JSONObject().apply {
                put("isActive", false)
                put("telephonyEnabled", false)
                put("updatedAt", isoNow())
            }
            val empRes = client.newCall(
                newRequestBuilder("Employee?id=eq.$employeeId")
                    .patch(empPatch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute()
            if (empRes.isSuccessful) Result.success(true)
            else Result.failure(Exception("Deactivate HTTP ${empRes.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchLeadBatches(): Result<List<LeadBatchSummary>> = withContext(Dispatchers.IO) {
        try {
            val selectCols = URLEncoder.encode(
                "id,query,category,zone,commercialCount,assignedToId,createdAt,assignedTo:Employee(name)",
                "UTF-8"
            )
            val req = newRequestBuilder("LeadGenerationJob?select=$selectCols&order=createdAt.desc&limit=30").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "[]"
            if (!res.isSuccessful) return@withContext Result.failure(Exception("Batches HTTP ${res.code}"))

            val arr = JSONArray(body)
            val list = mutableListOf<LeadBatchSummary>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val emp = o.optJSONObject("assignedTo")
                list.add(
                    LeadBatchSummary(
                        id = o.optString("id"),
                        query = o.cleanStr("query") ?: "Lead Batch",
                        category = o.cleanStr("category") ?: "CORPORATE_OFFICE",
                        zone = o.cleanStr("zone") ?: "Ahmedabad",
                        commercialCount = o.optInt("commercialCount", 0),
                        assignedToId = o.cleanStr("assignedToId"),
                        assignedToName = emp?.cleanStr("name"),
                        createdAt = o.cleanStr("createdAt") ?: ""
                    )
                )
            }
            Result.success(list)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchAgentActivities(employeeId: String? = null): Result<List<AgentActivityItem>> = withContext(Dispatchers.IO) {
        try {
            val filterPart = if (!employeeId.isNullOrBlank()) "employeeId=eq.$employeeId&" else ""
            val req = newRequestBuilder("AgentActivityLog?${filterPart}order=createdAt.desc&limit=40").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "[]"
            if (!res.isSuccessful) return@withContext Result.failure(Exception("Activities HTTP ${res.code}"))

            val arr = JSONArray(body)
            val list = mutableListOf<AgentActivityItem>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                list.add(
                    AgentActivityItem(
                        id = o.optString("id"),
                        employeeId = o.cleanStr("employeeId"),
                        employeeName = o.cleanStr("employeeName") ?: "Agent",
                        eventType = o.cleanStr("eventType") ?: "EVENT",
                        leadId = o.cleanStr("leadId"),
                        leadName = o.cleanStr("leadName"),
                        description = o.cleanStr("description") ?: "",
                        lat = if (o.has("lat") && !o.isNull("lat")) o.optDouble("lat") else null,
                        lng = if (o.has("lng") && !o.isNull("lng")) o.optDouble("lng") else null,
                        createdAt = o.cleanStr("createdAt") ?: ""
                    )
                )
            }
            Result.success(list)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun assignBatchAndCategoriesToManager(
        employeeId: String,
        batchId: String?,
        categories: List<String>
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val nowIso = isoNow()
            val catJson = JSONArray()
            categories.forEach { catJson.put(it) }

            val empPatch = JSONObject().apply {
                put("assignedCategories", catJson)
                put("updatedAt", nowIso)
            }
            val empRes = client.newCall(
                newRequestBuilder("Employee?id=eq.$employeeId")
                    .patch(empPatch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute()
            if (!empRes.isSuccessful) {
                return@withContext Result.failure(Exception("Update manager categories HTTP ${empRes.code}"))
            }

            if (!batchId.isNullOrBlank()) {
                val jobPatch = JSONObject().apply {
                    put("assignedToId", employeeId)
                    put("updatedAt", nowIso)
                }
                client.newCall(
                    newRequestBuilder("LeadGenerationJob?id=eq.$batchId")
                        .patch(jobPatch.toString().toRequestBody("application/json".toMediaType()))
                        .build()
                ).execute().close()

                val leadPatch = JSONObject().apply {
                    put("assignedToId", employeeId)
                    put("updatedAt", nowIso)
                }
                client.newCall(
                    newRequestBuilder("LeadEngineItem?jobId=eq.$batchId")
                        .patch(leadPatch.toString().toRequestBody("application/json".toMediaType()))
                        .build()
                ).execute().close()
            }

            Result.success("ASSIGNED")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
