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
import java.util.Calendar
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

    private fun JSONObject.toKotlinMap(): Map<String, Any?> {
        val map = mutableMapOf<String, Any?>()
        val keys = keys()
        while (keys.hasNext()) {
            val k = keys.next()
            val v = opt(k)
            map[k] = when (v) {
                null, JSONObject.NULL -> null
                is JSONObject -> v.toKotlinMap()
                is JSONArray -> v.toKotlinList()
                else -> v
            }
        }
        return map
    }

    private fun JSONArray.toKotlinList(): List<Any?> {
        val list = mutableListOf<Any?>()
        for (i in 0 until length()) {
            val v = opt(i)
            list.add(
                when (v) {
                    null, JSONObject.NULL -> null
                    is JSONObject -> v.toKotlinMap()
                    is JSONArray -> v.toKotlinList()
                    else -> v
                }
            )
        }
        return list
    }

    private fun JSONArray?.toListOfMaps(): List<Map<String, Any?>> {
        if (this == null) return emptyList()
        val list = mutableListOf<Map<String, Any?>>()
        for (i in 0 until length()) {
            optJSONObject(i)?.let { list.add(it.toKotlinMap()) }
        }
        return list
    }

    private fun parseAuditEntries(arr: JSONArray?): List<LeadAuditEntry> {
        if (arr == null) return emptyList()
        val list = mutableListOf<LeadAuditEntry>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            list.add(
                LeadAuditEntry(
                    timestamp = o.cleanStr("timestamp") ?: "",
                    action = o.cleanStr("action") ?: o.cleanStr("step") ?: "UPDATE",
                    note = o.cleanStr("note") ?: o.cleanStr("details"),
                    previousStatus = o.cleanStr("previousStatus"),
                    newStatus = o.cleanStr("newStatus"),
                    changedBy = o.cleanStr("changedBy"),
                    userRole = o.cleanStr("userRole")
                )
            )
        }
        return list
    }

    private fun prependAuditEntry(existingArr: JSONArray?, entry: LeadAuditEntry): JSONArray {
        val out = JSONArray()
        out.put(JSONObject().apply {
            put("timestamp", entry.timestamp)
            put("action", entry.action)
            if (!entry.note.isNullOrBlank()) put("note", entry.note)
            if (!entry.previousStatus.isNullOrBlank()) put("previousStatus", entry.previousStatus)
            if (!entry.newStatus.isNullOrBlank()) put("newStatus", entry.newStatus)
            if (!entry.changedBy.isNullOrBlank()) put("changedBy", entry.changedBy)
            if (!entry.userRole.isNullOrBlank()) put("userRole", entry.userRole)
        })
        if (existingArr != null) {
            for (i in 0 until minOf(existingArr.length(), 49)) {
                existingArr.opt(i)?.let { out.put(it) }
            }
        }
        return out
    }

    private fun withStageTimestamp(rawIntel: JSONObject?, key: String, iso: String): JSONObject {
        val base = if (rawIntel != null) JSONObject(rawIntel.toString()) else JSONObject()
        val existingDates = base.optJSONObject("leadStageDates")
        val datesCopy = if (existingDates != null) JSONObject(existingDates.toString()) else JSONObject()
        if (datesCopy.optString(key, "").isBlank()) {
            datesCopy.put(key, iso)
        }
        base.put("leadStageDates", datesCopy)
        return base
    }

    private fun parseStringArray(arr: JSONArray?): List<String> {
        if (arr == null) return emptyList()
        val out = mutableListOf<String>()
        for (i in 0 until arr.length()) {
            val s = arr.optString(i, "").trim()
            if (s.isNotBlank() && s != "null") out.add(s)
        }
        return out
    }

    private fun withContactChannel(rawIntel: JSONObject?, channel: String?): JSONObject {
        val base = if (rawIntel != null) JSONObject(rawIntel.toString()) else JSONObject()
        val ch = channel?.trim()?.uppercase()
        if (ch != "CALL" && ch != "TEXT") return base
        val existing = parseStringArray(base.optJSONArray("contactChannels"))
        val merged = JSONArray()
        (existing + ch).distinct().forEach { merged.put(it) }
        base.put("contactChannels", merged)
        return base
    }

    private fun todayDateCodeDdMmYyyy(): String {
        val sdf = SimpleDateFormat("ddMMyyyy", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("Asia/Kolkata")
        return sdf.format(Date())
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
                "id,leadCode,companyName,contactPerson,phone,whatsappPhone,email,website,address,mapsUrl,category,segment,aiStatus,leadTier,qualityScore,city,status,bossPriority,isStarredByBoss,bossNotes,nextFollowUpAt,assignedToId,jobId,convertedEnquiryId,rawIntelligence,auditLog," +
                    "assignedTo:Employee(id,name)," +
                    "convertedEnquiry:Enquiry(id,enquiryNumber,stage)," +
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
            val orGroupBodies = mutableListOf<String>()

            // Enforce role-based scoping (Super Admin / Manager / Analyst can inspect team queue; Callers see own assigned + category scope)
            if (session != null && !session.canViewTelemetryAndRecordings) {
                val empId = session.employeeId
                val cats = session.assignedCategories.filter { it.isNotBlank() }
                if (empId != null && cats.isNotEmpty()) {
                    val catList = cats.joinToString(",") { URLEncoder.encode(it, "UTF-8") }
                    orGroupBodies.add("assignedToId.eq.$empId,category.in.($catList)")
                } else if (empId != null) {
                    queryParts.add("assignedToId=eq.$empId")
                } else if (cats.isNotEmpty()) {
                    val catList = cats.joinToString(",") { URLEncoder.encode(it, "UTF-8") }
                    queryParts.add("category=in.($catList)")
                } else {
                    return@withContext Result.success(emptyList())
                }
            } else if (!adminFilterEmployeeId.isNullOrBlank()) {
                if (adminFilterEmployeeId == "UNASSIGNED") {
                    queryParts.add("assignedToId=is.null")
                } else {
                    queryParts.add("assignedToId=eq.$adminFilterEmployeeId")
                }
            }

            if (!categoryFilter.isNullOrBlank() && categoryFilter != "ALL") {
                queryParts.add("category=eq.${URLEncoder.encode(categoryFilter, "UTF-8")}")
            }

            if (search.isNotBlank()) {
                val enc = URLEncoder.encode("*$search*", "UTF-8")
                orGroupBodies.add("companyName.ilike.$enc,contactPerson.ilike.$enc,phone.ilike.$enc,city.ilike.$enc,address.ilike.$enc")
            }

            when (filter) {
                "TIER_HIGH" -> queryParts.add("leadTier=in.(A%2B,A,TIER_1)")
                "PRIORITY" -> orGroupBodies.add("isStarredByBoss.eq.true,bossPriority.eq.HIGH,leadTier.in.(A%2B,A,TIER_1)")
                "FOLLOW_UP" -> queryParts.add("status=eq.FOLLOW_UP")
                "INTERESTED" -> queryParts.add("status=eq.INTERESTED")
                "QUALIFIED" -> queryParts.add("status=eq.QUALIFIED")
                "CONVERTED" -> queryParts.add("status=eq.CONVERTED")
                "UNASSIGNED" -> queryParts.add("assignedToId=is.null")
                "UNCALLED" -> queryParts.add("status=eq.NEW")
                "TODAY" -> {
                    val istTz = TimeZone.getTimeZone("Asia/Kolkata")
                    val cal = Calendar.getInstance(istTz).apply {
                        set(Calendar.HOUR_OF_DAY, 0)
                        set(Calendar.MINUTE, 0)
                        set(Calendar.SECOND, 0)
                        set(Calendar.MILLISECOND, 0)
                    }
                    val utcFmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
                        timeZone = TimeZone.getTimeZone("UTC")
                    }
                    val startIso = URLEncoder.encode(utcFmt.format(cal.time), "UTF-8")
                    queryParts.add("nextFollowUpAt=gte.$startIso")
                    queryParts.add("status=not.in.(CONVERTED,DISQUALIFIED)")
                }
            }

            val finalQueryParts = LeadRules.combinePostgrestOrGroups(queryParts, orGroupBodies)
            val req = newRequestBuilder("LeadEngineItem?${finalQueryParts.joinToString("&")}")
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

                val rawIntelObj = obj.optJSONObject("rawIntelligence")
                val contactedAt = rawIntelObj?.optJSONObject("leadStageDates")?.cleanStr("contactedAt")
                val rawContactChannels = parseStringArray(rawIntelObj?.optJSONArray("contactChannels"))
                val auditList = parseAuditEntries(obj.optJSONArray("auditLog"))
                val assignedEmpObj = obj.optJSONObject("assignedTo")
                val convertedEnqObj = obj.optJSONObject("convertedEnquiry")

                list.add(
                    LeadItem(
                        id = obj.optString("id"),
                        leadCode = obj.cleanStr("leadCode") ?: "",
                        companyName = obj.cleanStr("companyName") ?: "Commercial Prospect",
                        contactPerson = obj.cleanStr("contactPerson") ?: "Decision Maker",
                        phone = obj.cleanStr("phone") ?: "",
                        whatsappPhone = obj.cleanStr("whatsappPhone"),
                        email = obj.cleanStr("email"),
                        website = obj.cleanStr("website"),
                        address = obj.cleanStr("address"),
                        mapsUrl = obj.cleanStr("mapsUrl"),
                        category = obj.cleanStr("category") ?: "Commercial Enterprise",
                        segment = obj.cleanStr("segment"),
                        aiStatus = obj.cleanStr("aiStatus") ?: "PENDING",
                        leadTier = obj.cleanStr("leadTier") ?: "B",
                        qualityScore = obj.optInt("qualityScore", 0),
                        city = obj.cleanStr("city") ?: "Ahmedabad",
                        status = obj.cleanStr("status") ?: "NEW",
                        bossPriority = obj.cleanStr("bossPriority") ?: "NORMAL",
                        isStarredByBoss = obj.optBoolean("isStarredByBoss", false),
                        bossNotes = obj.cleanStr("bossNotes"),
                        nextFollowUpAt = obj.cleanStr("nextFollowUpAt"),
                        assignedToId = obj.cleanStr("assignedToId"),
                        assignedToName = assignedEmpObj?.cleanStr("name"),
                        jobId = obj.cleanStr("jobId"),
                        convertedEnquiryId = obj.cleanStr("convertedEnquiryId"),
                        convertedEnquiryNumber = convertedEnqObj?.cleanStr("enquiryNumber"),
                        contactedAt = contactedAt,
                        rawContactChannels = rawContactChannels,
                        auditLog = auditList,
                        counts = LeadCounts(
                            visits = visitsArr.length(),
                            calls = callsArr.length(),
                            photos = 0,
                            outreach = outreachArr.length()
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
                "*,assignedTo:Employee(id,name),convertedEnquiry:Enquiry(id,enquiryNumber,stage),callSessions:TelephonyCallSession(*),siteVisits:LeadSiteVisit(*,photos:LeadAttachment(*)),outreachLogs:LeadOutreachLog(*)",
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
            val rawVisitProdsAll = mutableListOf<NormalizedSurveyProduct>()
            for (i in 0 until visitsArr.length()) {
                val v = visitsArr.getJSONObject(i)
                rawVisitProdsAll.addAll(
                    LeadRules.normalizeSurveyProductsFromMaps(v.optJSONArray("productRequirements").toListOfMaps())
                )
            }

            val masterById = mutableMapOf<String, MasterProductSnapshot>()
            val masterByCode = mutableMapOf<String, MasterProductSnapshot>()
            val lookupIds = rawVisitProdsAll.mapNotNull { it.productId }.distinct()
            val lookupCodes = rawVisitProdsAll.mapNotNull { it.productCode }.distinct()
            if (lookupIds.isNotEmpty() || lookupCodes.isNotEmpty()) {
                val (mIdMap, mCodeMap) = fetchMasterProductSnapshots(lookupIds, lookupCodes)
                masterById.putAll(mIdMap)
                masterByCode.putAll(mCodeMap)
            }

            val visits = mutableListOf<SiteVisitDetail>()
            val allPhotos = mutableListOf<SitePhotoDetail>()
            for (i in 0 until visitsArr.length()) {
                val v = visitsArr.getJSONObject(i)
                val photosArr = v.optJSONArray("photos") ?: JSONArray()
                val photos = mutableListOf<SitePhotoDetail>()
                for (p in 0 until photosArr.length()) {
                    val po = photosArr.getJSONObject(p)
                    val detail = SitePhotoDetail(
                        id = po.optString("id"),
                        url = po.optString("url"),
                        category = po.optString("category"),
                        caption = po.cleanStr("caption"),
                        createdAt = po.optString("createdAt")
                    )
                    photos.add(detail)
                    allPhotos.add(detail)
                }

                val normProds = LeadRules.normalizeSurveyProductsFromMaps(
                    v.optJSONArray("productRequirements").toListOfMaps()
                ).map { prod ->
                    val master = (prod.productId?.let { masterById[it] }) ?: (prod.productCode?.let { masterByCode[it] })
                    prod.copy(
                        productCode = prod.productCode ?: master?.code,
                        productName = prod.productName.ifBlank { master?.name ?: "Commercial Furniture Item" },
                        unitPrice = prod.unitPrice ?: master?.baseSellingRate,
                        thumbnail = prod.thumbnail ?: master?.thumbnail
                    )
                }
                val normMeasurements = LeadRules.normalizeMeasurementsFromMaps(
                    v.optJSONArray("measurements").toListOfMaps()
                )

                visits.add(
                    SiteVisitDetail(
                        id = v.optString("id"),
                        visitCode = v.optString("visitCode"),
                        status = v.optString("status"),
                        scheduledAt = v.optString("scheduledAt"),
                        checkedInAt = v.cleanStr("checkedInAt"),
                        isGeofenceVerified = v.optBoolean("isGeofenceVerified", false),
                        distanceToSiteMeters = if (v.has("distanceToSiteMeters") && !v.isNull("distanceToSiteMeters")) v.optInt("distanceToSiteMeters") else null,
                        propertyType = v.cleanStr("propertyType"),
                        siteReadiness = v.cleanStr("siteReadiness") ?: "Bare Shell",
                        liftAvailable = v.optBoolean("liftAvailable", true),
                        loadingBayAccess = v.optBoolean("loadingBayAccess", true),
                        powerReady = v.optBoolean("powerReady", false),
                        floorPlanAvailable = v.optBoolean("floorPlanAvailable", false),
                        metContactName = v.cleanStr("metContactName"),
                        metContactRole = v.cleanStr("metContactRole"),
                        metContactPhone = v.cleanStr("metContactPhone"),
                        visitNotes = v.cleanStr("visitNotes"),
                        nextAction = v.cleanStr("nextAction"),
                        nextFollowUpAt = v.cleanStr("nextFollowUpAt"),
                        photos = photos,
                        normalizedProducts = normProds,
                        normalizedMeasurements = normMeasurements
                    )
                )
            }
            visits.sortByDescending { it.scheduledAt }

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

            val channels = mutableListOf<LeadContactChannel>()
            val seenDigits = HashSet<String>()
            fun pushChannel(raw: String?, label: String, type: String = "MOBILE") {
                val clean = raw?.trim()?.takeIf { it.isNotBlank() && it != "null" } ?: return
                val digits = clean.replace(Regex("\\D"), "").takeLast(10)
                if (digits.length < 7 || !seenDigits.add(digits)) return
                channels.add(LeadContactChannel(number = clean, label = label, type = type))
            }

            val pdmObj = leadObj.optJSONObject("primaryDecisionMaker")
            val socialObj = leadObj.optJSONObject("socialLinks")
            pushChannel(pdmObj?.cleanStr("phone"), "${pdmObj?.cleanStr("name") ?: "Decision Maker"} (Direct)", "MOBILE")
            pushChannel(leadObj.cleanStr("phone"), "Primary Phone", "MOBILE")
            pushChannel(leadObj.cleanStr("whatsappPhone"), "WhatsApp Business", "WHATSAPP")
            for (arrKey in listOf("allLabeledPhones", "labeledPhones")) {
                val lpArr = socialObj?.optJSONArray(arrKey) ?: continue
                for (i in 0 until lpArr.length()) {
                    val po = lpArr.optJSONObject(i) ?: continue
                    pushChannel(
                        po.cleanStr("number"),
                        po.cleanStr("label") ?: "Office / Alternate",
                        po.cleanStr("type") ?: "OFFICE"
                    )
                }
            }

            val rawIntel = leadObj.optJSONObject("rawIntelligence")
            val contactedAt = rawIntel?.optJSONObject("leadStageDates")?.cleanStr("contactedAt")
            val rawContactChannels = parseStringArray(rawIntel?.optJSONArray("contactChannels"))
            val assignedEmp = leadObj.optJSONObject("assignedTo")
            val convertedEnq = leadObj.optJSONObject("convertedEnquiry")
            val auditList = parseAuditEntries(leadObj.optJSONArray("auditLog"))

            Result.success(
                FullLeadProfile(
                    id = leadObj.optString("id"),
                    leadCode = leadObj.cleanStr("leadCode") ?: "",
                    companyName = leadObj.cleanStr("companyName") ?: "",
                    contactPerson = leadObj.cleanStr("contactPerson"),
                    phone = leadObj.cleanStr("phone"),
                    whatsappPhone = leadObj.cleanStr("whatsappPhone"),
                    email = leadObj.cleanStr("email"),
                    website = leadObj.cleanStr("website"),
                    mapsUrl = leadObj.cleanStr("mapsUrl"),
                    address = leadObj.cleanStr("address"),
                    city = leadObj.cleanStr("city") ?: "Ahmedabad",
                    category = leadObj.cleanStr("category") ?: "Commercial Enterprise",
                    segment = leadObj.cleanStr("segment"),
                    leadTier = leadObj.cleanStr("leadTier") ?: "B",
                    qualityScore = leadObj.optInt("qualityScore", 0),
                    status = leadObj.cleanStr("status") ?: "NEW",
                    bossPriority = leadObj.cleanStr("bossPriority") ?: "NORMAL",
                    isStarredByBoss = leadObj.optBoolean("isStarredByBoss", false),
                    bossNotes = leadObj.cleanStr("bossNotes"),
                    scaleSummary = leadObj.cleanStr("scaleSummary"),
                    businessOverview = leadObj.cleanStr("businessOverview"),
                    icpVerdictReason = leadObj.cleanStr("icpVerdictReason"),
                    doNotCall = leadObj.optBoolean("doNotCall", false),
                    assignedToId = leadObj.cleanStr("assignedToId"),
                    assignedToName = assignedEmp?.cleanStr("name"),
                    convertedEnquiryId = leadObj.cleanStr("convertedEnquiryId"),
                    convertedEnquiryNumber = convertedEnq?.cleanStr("enquiryNumber"),
                    contactedAt = contactedAt,
                    rawContactChannels = rawContactChannels,
                    enrichmentLog = leadObj.cleanStr("enrichmentLog"),
                    auditLog = auditList,
                    contactChannels = channels,
                    calls = calls,
                    siteVisits = visits,
                    outreachLogs = messages,
                    photos = allPhotos
                )
            )
        } catch (e: Exception) {
            Log.e(TAG, "Cloud fetchLeadProfile failed", e)
            Result.failure(e)
        }
    }

    private fun fetchMasterProductSnapshots(
        productIds: List<String>,
        productCodes: List<String>
    ): Pair<Map<String, MasterProductSnapshot>, Map<String, MasterProductSnapshot>> {
        val byId = mutableMapOf<String, MasterProductSnapshot>()
        val byCode = mutableMapOf<String, MasterProductSnapshot>()
        try {
            val orClauses = mutableListOf<String>()
            if (productIds.isNotEmpty()) {
                orClauses.add("id.in.(${productIds.joinToString(",")})")
            }
            if (productCodes.isNotEmpty()) {
                orClauses.add("code.in.(${productCodes.joinToString(",")})")
            }
            if (orClauses.isEmpty()) return byId to byCode

            val select = URLEncoder.encode("id,code,name,baseSellingRate,nakedDimensions,categoryId,thumbnail", "UTF-8")
            val filter = if (orClauses.size == 1) {
                if (productIds.isNotEmpty()) "id=in.(${productIds.joinToString(",")})"
                else "code=in.(${productCodes.joinToString(",")})"
            } else {
                "or=(${orClauses.joinToString(",")})"
            }
            val req = newRequestBuilder("MasterProduct?select=$select&$filter").get().build()
            val res = client.newCall(req).execute()
            if (!res.isSuccessful) return byId to byCode
            val arr = JSONArray(res.body?.string() ?: "[]")
            for (i in 0 until arr.length()) {
                val m = arr.getJSONObject(i)
                val dimObj = m.optJSONObject("nakedDimensions")
                val nakedStr = if (dimObj != null) {
                    val l = dimObj.optInt("l", 0)
                    val b = dimObj.optInt("b", dimObj.optInt("w", 0))
                    val h = dimObj.optInt("h", 0)
                    if (l > 0 || b > 0 || h > 0) "L $l × B $b × H $h mm" else null
                } else null
                val snap = MasterProductSnapshot(
                    id = m.optString("id"),
                    code = m.cleanStr("code"),
                    name = m.cleanStr("name") ?: "Commercial Furniture Item",
                    baseSellingRate = m.optDouble("baseSellingRate", 0.0),
                    nakedDimensions = nakedStr,
                    categoryId = m.cleanStr("categoryId"),
                    thumbnail = ProductImageLoader.toFastThumbUrl(m.cleanStr("thumbnail"))
                )
                byId[snap.id] = snap
                snap.code?.let { byCode[it] = snap }
            }
        } catch (_: Exception) {}
        return byId to byCode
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
                markLeadContactedInCloud(
                    leadId = targetLeadId,
                    outcome = gemini.detectedOutcome,
                    changedBy = repName,
                    nowIso = nowIso
                )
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
                markLeadContactedInCloud(
                    leadId = targetLeadId,
                    outcome = null,
                    changedBy = repName,
                    nowIso = nowIso
                )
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
            if (res.isSuccessful) {
                try {
                    val lRes = client.newCall(
                        newRequestBuilder("LeadEngineItem?id=eq.$resolvedLeadId&select=id,status,rawIntelligence,auditLog&limit=1").get().build()
                    ).execute()
                    val lObj = JSONArray(lRes.body?.string() ?: "[]").optJSONObject(0)
                    if (lObj != null) {
                        val prevStatus = lObj.cleanStr("status") ?: "NEW"
                        val nextStatus = if (prevStatus == "NEW") "CONTACTED" else prevStatus
                        var updatedRaw = withStageTimestamp(lObj.optJSONObject("rawIntelligence"), "contactedAt", nowIso)
                        updatedRaw = withContactChannel(updatedRaw, "TEXT")
                        val updatedAudit = prependAuditEntry(
                            lObj.optJSONArray("auditLog"),
                            LeadAuditEntry(
                                timestamp = nowIso,
                                action = "OUTREACH_SENT",
                                previousStatus = prevStatus,
                                newStatus = nextStatus,
                                changedBy = repName,
                                note = "${channel.uppercase()} sent to $recipientPhone"
                            )
                        )
                        val leadPatch = JSONObject().apply {
                            put("status", nextStatus)
                            put("rawIntelligence", updatedRaw)
                            put("auditLog", updatedAudit)
                            put("updatedAt", nowIso)
                        }
                        client.newCall(
                            newRequestBuilder("LeadEngineItem?id=eq.$resolvedLeadId")
                                .patch(leadPatch.toString().toRequestBody("application/json".toMediaType()))
                                .build()
                        ).execute().close()
                    }
                } catch (_: Exception) {}
                Result.success(id)
            }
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
                if (checklist.has("liftAvailable")) put("liftAvailable", checklist.optBoolean("liftAvailable", true))
                if (checklist.has("loadingBayAccess")) put("loadingBayAccess", checklist.optBoolean("loadingBayAccess", true))
                if (checklist.has("powerReady")) put("powerReady", checklist.optBoolean("powerReady", false))
                if (checklist.has("floorPlanAvailable")) put("floorPlanAvailable", checklist.optBoolean("floorPlanAvailable", false))
                if (!metContactName.isNullOrBlank()) put("metContactName", metContactName)
                if (!metContactRole.isNullOrBlank()) put("metContactRole", metContactRole)
                if (!metContactPhone.isNullOrBlank()) put("metContactPhone", metContactPhone)
                if (!visitNotes.isNullOrBlank()) put("visitNotes", visitNotes)
                put("nextAction", nextAction)
                if (!nextFollowUpAt.isNullOrBlank()) put("nextFollowUpAt", nextFollowUpAt)
                put("updatedAt", nowIso)
            }

            val req = newRequestBuilder("LeadSiteVisit?id=eq.$visitId")
                .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                .addHeader("Prefer", "return=representation")
                .build()
            val res = client.newCall(req).execute()
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Cloud complete visit HTTP ${res.code}"))
            }

            // Stamp contactedAt / qualifiedAt on parent LeadEngineItem cleanly (matches web site-visits route)
            try {
                val visitArr = JSONArray(res.body?.string() ?: "[]")
                val leadId = visitArr.optJSONObject(0)?.cleanStr("leadId")
                if (!leadId.isNullOrBlank()) {
                    val lRes = client.newCall(
                        newRequestBuilder("LeadEngineItem?id=eq.$leadId&select=id,status,rawIntelligence,enrichmentLog,auditLog&limit=1").get().build()
                    ).execute()
                    val lObj = JSONArray(lRes.body?.string() ?: "[]").optJSONObject(0)
                    if (lObj != null) {
                        val prevStatus = lObj.cleanStr("status") ?: "NEW"
                        val nextStatus = if (prevStatus == "NEW") "QUALIFIED" else prevStatus
                        var updatedRaw = withStageTimestamp(lObj.optJSONObject("rawIntelligence"), "contactedAt", nowIso)
                        if (nextStatus == "QUALIFIED") {
                            updatedRaw = withStageTimestamp(updatedRaw, "qualifiedAt", nowIso)
                        }
                        val summaryTag = "Site Visit Completed ($siteReadiness) · Products: ${productRequirements.length()} items · Measurements: ${measurements.length()} rooms"
                        val prevLog = lObj.cleanStr("enrichmentLog") ?: ""
                        val updatedAudit = prependAuditEntry(
                            lObj.optJSONArray("auditLog"),
                            LeadAuditEntry(
                                timestamp = nowIso,
                                action = "SITE_VISIT_COMPLETED",
                                previousStatus = prevStatus,
                                newStatus = nextStatus,
                                note = summaryTag
                            )
                        )
                        val leadPatch = JSONObject().apply {
                            put("status", nextStatus)
                            if (!nextFollowUpAt.isNullOrBlank()) put("nextFollowUpAt", nextFollowUpAt)
                            put("enrichmentLog", "$prevLog · [$summaryTag]".trim())
                            put("rawIntelligence", updatedRaw)
                            put("auditLog", updatedAudit)
                            put("updatedAt", nowIso)
                        }
                        client.newCall(
                            newRequestBuilder("LeadEngineItem?id=eq.$leadId")
                                .patch(leadPatch.toString().toRequestBody("application/json".toMediaType()))
                                .build()
                        ).execute().close()
                    }
                }
            } catch (_: Exception) {}

            Result.success("COMPLETED")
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

    private fun markLeadContactedInCloud(
        leadId: String,
        outcome: String?,
        changedBy: String,
        nowIso: String
    ) {
        try {
            val lRes = client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId&select=id,status,rawIntelligence,auditLog&limit=1").get().build()
            ).execute()
            val lObj = JSONArray(lRes.body?.string() ?: "[]").optJSONObject(0) ?: return
            val prevStatus = lObj.cleanStr("status") ?: "NEW"
            val mapped = if (!outcome.isNullOrBlank()) {
                DispositionMapper.resolveDispositionLeadUpdate(outcome, prevStatus)
            } else {
                DispositionLeadUpdate(
                    nextStatus = if (prevStatus == "NEW") "CONTACTED" else prevStatus,
                    outcomeLabel = "Call Logged",
                    stampContactedAt = true,
                    stampInterestedAt = false,
                    stampFollowUpAt = false
                )
            }

            var updatedRaw = withStageTimestamp(lObj.optJSONObject("rawIntelligence"), "contactedAt", nowIso)
            updatedRaw = withContactChannel(updatedRaw, "CALL")
            if (mapped.stampInterestedAt) {
                updatedRaw = withStageTimestamp(updatedRaw, "interestedAt", nowIso)
            }
            if (mapped.stampFollowUpAt) {
                updatedRaw = withStageTimestamp(updatedRaw, "followUpAt", nowIso)
            }

            val updatedAudit = prependAuditEntry(
                lObj.optJSONArray("auditLog"),
                LeadAuditEntry(
                    timestamp = nowIso,
                    action = if (!outcome.isNullOrBlank()) "CALL_DISPOSITION" else "CALL_LOG",
                    previousStatus = prevStatus,
                    newStatus = mapped.nextStatus,
                    changedBy = changedBy,
                    note = mapped.outcomeLabel
                )
            )

            val leadPatch = JSONObject().apply {
                put("status", mapped.nextStatus)
                put("rawIntelligence", updatedRaw)
                put("auditLog", updatedAudit)
                put("updatedAt", nowIso)
            }
            client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId")
                    .patch(leadPatch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute().close()
        } catch (_: Exception) {}
    }

    suspend fun updateLeadStatus(
        leadId: String,
        newStatus: String,
        changedBy: String,
        userRole: String,
        note: String? = null,
        nextFollowUpAt: String? = null,
        contactChannel: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            if (!LeadRules.VALID_STATUSES.contains(newStatus)) {
                return@withContext Result.failure(Exception("Invalid status: $newStatus"))
            }
            val nowIso = isoNow()
            val lRes = client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId&select=id,status,convertedEnquiryId,rawIntelligence,auditLog&limit=1").get().build()
            ).execute()
            val lObj = JSONArray(lRes.body?.string() ?: "[]").optJSONObject(0)
                ?: return@withContext Result.failure(Exception("Lead not found"))
            val prevStatus = lObj.cleanStr("status") ?: "NEW"
            val convertedEnqId = lObj.cleanStr("convertedEnquiryId")
            val check = LeadRules.canTransitionLeadStatus(prevStatus, newStatus, convertedEnqId)
            if (!check.allowed) {
                return@withContext Result.failure(Exception(check.reason ?: "Stage transition not allowed"))
            }

            var updatedRaw = lObj.optJSONObject("rawIntelligence") ?: JSONObject()
            val stageKey = when (newStatus) {
                "CONTACTED" -> "contactedAt"
                "INTERESTED" -> "interestedAt"
                "FOLLOW_UP" -> "followUpAt"
                "QUALIFIED" -> "qualifiedAt"
                "DISQUALIFIED" -> "disqualifiedAt"
                else -> "${newStatus.lowercase()}At"
            }
            updatedRaw = withStageTimestamp(updatedRaw, stageKey, nowIso)
            if (newStatus in listOf("CONTACTED", "FOLLOW_UP")) {
                updatedRaw = withStageTimestamp(updatedRaw, "contactedAt", nowIso)
            }
            if (contactChannel != null) {
                updatedRaw = withContactChannel(updatedRaw, contactChannel)
            }
            if (!nextFollowUpAt.isNullOrBlank()) {
                updatedRaw.put("nextFollowUpAt", nextFollowUpAt)
            }

            val channelTag = when (contactChannel?.trim()?.uppercase()) {
                "CALL" -> " (By Call)"
                "TEXT" -> " (By Text)"
                else -> ""
            }
            val updatedAudit = prependAuditEntry(
                lObj.optJSONArray("auditLog"),
                LeadAuditEntry(
                    timestamp = nowIso,
                    action = "STATUS_TRANSITION",
                    previousStatus = prevStatus,
                    newStatus = newStatus,
                    changedBy = changedBy,
                    userRole = userRole,
                    note = note?.trim()?.takeIf { it.isNotBlank() } ?: "Moved to ${LeadRules.statusDisplayLabel(newStatus)}$channelTag"
                )
            )

            val patch = JSONObject().apply {
                put("status", newStatus)
                if (!nextFollowUpAt.isNullOrBlank()) put("nextFollowUpAt", nextFollowUpAt)
                put("rawIntelligence", updatedRaw)
                put("auditLog", updatedAudit)
                put("updatedAt", nowIso)
            }
            val res = client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId")
                    .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute()
            if (res.isSuccessful) Result.success(newStatus)
            else Result.failure(Exception("Update status HTTP ${res.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun addPersistentNote(
        leadId: String,
        note: String,
        changedBy: String,
        userRole: String
    ): Result<List<LeadAuditEntry>> = withContext(Dispatchers.IO) {
        try {
            val trimmed = note.trim()
            if (trimmed.isBlank()) {
                return@withContext Result.failure(Exception("Note cannot be empty"))
            }
            val nowIso = isoNow()
            val lRes = client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId&select=id,auditLog,enrichmentLog&limit=1").get().build()
            ).execute()
            val lObj = JSONArray(lRes.body?.string() ?: "[]").optJSONObject(0)
                ?: return@withContext Result.failure(Exception("Lead not found"))

            val entry = LeadAuditEntry(
                timestamp = nowIso,
                action = "CALLER_NOTE",
                note = trimmed,
                changedBy = changedBy,
                userRole = userRole
            )
            val updatedAudit = prependAuditEntry(lObj.optJSONArray("auditLog"), entry)
            val prevLog = lObj.cleanStr("enrichmentLog") ?: ""
            val updatedEnrich = if (prevLog.isNotBlank()) "$prevLog · Note ($changedBy): $trimmed" else "Note ($changedBy): $trimmed"

            val patch = JSONObject().apply {
                put("auditLog", updatedAudit)
                put("enrichmentLog", updatedEnrich.takeLast(1800))
                put("updatedAt", nowIso)
            }
            val res = client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId")
                    .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute()
            if (res.isSuccessful) Result.success(parseAuditEntries(updatedAudit))
            else Result.failure(Exception("Save note HTTP ${res.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun assignOrUnassignLead(
        leadId: String,
        assignedToId: String?,
        changedBy: String,
        userRole: String
    ): Result<String> = withContext(Dispatchers.IO) {
        if (!LeadRules.isManagerOrAdminRole(userRole)) {
            return@withContext Result.failure(Exception("Forbidden: Super Admin or Manager access required"))
        }
        try {
            val nowIso = isoNow()
            val lRes = client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId&select=id,rawIntelligence,auditLog&limit=1").get().build()
            ).execute()
            val lObj = JSONArray(lRes.body?.string() ?: "[]").optJSONObject(0)
                ?: return@withContext Result.failure(Exception("Lead not found"))

            var updatedRaw = lObj.optJSONObject("rawIntelligence") ?: JSONObject()
            if (!assignedToId.isNullOrBlank()) {
                updatedRaw = withStageTimestamp(updatedRaw, "assignedAt", nowIso)
            }
            val updatedAudit = prependAuditEntry(
                lObj.optJSONArray("auditLog"),
                LeadAuditEntry(
                    timestamp = nowIso,
                    action = if (assignedToId.isNullOrBlank()) "UNASSIGNED" else "ASSIGNED",
                    changedBy = changedBy,
                    userRole = userRole,
                    note = if (assignedToId.isNullOrBlank()) "Moved back to General Queue" else "Assigned to caller $assignedToId"
                )
            )
            val patch = JSONObject().apply {
                put("assignedToId", assignedToId ?: JSONObject.NULL)
                put("rawIntelligence", updatedRaw)
                put("auditLog", updatedAudit)
                put("updatedAt", nowIso)
            }
            val res = client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId")
                    .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute()
            if (res.isSuccessful) Result.success("UPDATED")
            else Result.failure(Exception("Assignment HTTP ${res.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun updateLeadPriorityAndDirective(
        leadId: String,
        isStarredByBoss: Boolean,
        bossPriority: String,
        bossNotes: String?,
        userRole: String
    ): Result<String> = withContext(Dispatchers.IO) {
        if (!LeadRules.isManagerOrAdminRole(userRole)) {
            return@withContext Result.failure(Exception("Forbidden: Super Admin or Manager access required"))
        }
        try {
            val patch = JSONObject().apply {
                put("isStarredByBoss", isStarredByBoss)
                put("bossPriority", bossPriority)
                put("bossNotes", bossNotes?.trim()?.takeIf { it.isNotBlank() } ?: JSONObject.NULL)
                put("updatedAt", isoNow())
            }
            val res = client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId")
                    .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                    .build()
            ).execute()
            if (res.isSuccessful) Result.success("SAVED")
            else Result.failure(Exception("Save directive HTTP ${res.code}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun deleteLead(leadId: String, userRole: String): Result<String> = withContext(Dispatchers.IO) {
        if (!LeadRules.isManagerOrAdminRole(userRole)) {
            return@withContext Result.failure(Exception("Forbidden: Super Admin or Manager access required"))
        }
        try {
            val lRes = client.newCall(
                newRequestBuilder("LeadEngineItem?id=eq.$leadId&select=id,leadCode,convertedEnquiryId&limit=1").get().build()
            ).execute()
            val lObj = JSONArray(lRes.body?.string() ?: "[]").optJSONObject(0)
                ?: return@withContext Result.failure(Exception("Lead not found"))
            val convertedEnqId = lObj.cleanStr("convertedEnquiryId")
            if (convertedEnqId != null) {
                return@withContext Result.failure(Exception("Cannot delete lead ${lObj.cleanStr("leadCode") ?: leadId} because it is already converted to an Enquiry."))
            }

            val res = client.newCall(newRequestBuilder("LeadEngineItem?id=eq.$leadId").delete().build()).execute()
            if (res.isSuccessful) Result.success("DELETED")
            else Result.failure(Exception("Delete lead HTTP ${res.code}: ${res.body?.string()}"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun convertToEnquiry(
        leadId: String,
        repName: String = "Mobile Sales Rep",
        enteredByUserId: String? = null,
        sessionEmployeeId: String? = null,
        userRole: String = "SALES"
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val selectCols = URLEncoder.encode(
                "*,assignedTo:Employee(id,name),callSessions:TelephonyCallSession(*),siteVisits:LeadSiteVisit(*,photos:LeadAttachment(*)),attachments:LeadAttachment(*)",
                "UTF-8"
            )
            val lReq = newRequestBuilder("LeadEngineItem?id=eq.$leadId&select=$selectCols&limit=1").get().build()
            val lRes = client.newCall(lReq).execute()
            val lArr = JSONArray(lRes.body?.string() ?: "[]")
            if (lArr.length() == 0) return@withContext Result.failure(Exception("Lead not found"))
            val lead = lArr.getJSONObject(0)

            val callsArr = lead.optJSONArray("callSessions") ?: JSONArray()
            val visitsArr = lead.optJSONArray("siteVisits") ?: JSONArray()
            val auditEntries = parseAuditEntries(lead.optJSONArray("auditLog"))
            val contactedAt = lead.optJSONObject("rawIntelligence")?.optJSONObject("leadStageDates")?.cleanStr("contactedAt")

            var hasCompletedVisit = false
            for (i in 0 until visitsArr.length()) {
                if (visitsArr.optJSONObject(i)?.cleanStr("status") == "COMPLETED") {
                    hasCompletedVisit = true
                    break
                }
            }

            val eligibility = LeadRules.canConvertToEnquiry(
                status = lead.cleanStr("status"),
                convertedEnquiryId = lead.cleanStr("convertedEnquiryId"),
                contactedAt = contactedAt,
                callsCount = callsArr.length(),
                hasCompletedVisit = hasCompletedVisit,
                auditEntries = auditEntries
            )
            if (!eligibility.allowed) {
                return@withContext Result.failure(Exception(eligibility.reason ?: "Contact the lead and mark Interested first."))
            }

            // Prepare visit, attachment, call session & master product snapshots
            val visitInputs = mutableListOf<SiteVisitTransferInput>()
            val allNormProds = mutableListOf<NormalizedSurveyProduct>()
            for (i in 0 until visitsArr.length()) {
                val v = visitsArr.optJSONObject(i) ?: continue
                val prods = LeadRules.normalizeSurveyProductsFromMaps(v.optJSONArray("productRequirements").toListOfMaps())
                val meas = LeadRules.normalizeMeasurementsFromMaps(v.optJSONArray("measurements").toListOfMaps())
                allNormProds.addAll(prods)
                visitInputs.add(
                    SiteVisitTransferInput(
                        visitCode = v.cleanStr("visitCode"),
                        status = v.cleanStr("status"),
                        propertyType = v.cleanStr("propertyType"),
                        siteReadiness = v.cleanStr("siteReadiness"),
                        liftAvailable = v.optBoolean("liftAvailable", true),
                        loadingBayAccess = v.optBoolean("loadingBayAccess", true),
                        powerReady = v.optBoolean("powerReady", false),
                        floorPlanAvailable = v.optBoolean("floorPlanAvailable", false),
                        metContactName = v.cleanStr("metContactName"),
                        metContactPhone = v.cleanStr("metContactPhone"),
                        visitNotes = v.cleanStr("visitNotes"),
                        nextFollowUpAt = v.cleanStr("nextFollowUpAt"),
                        products = prods,
                        measurements = meas
                    )
                )
            }

            val callInputs = mutableListOf<CallSessionTransferInput>()
            for (i in 0 until callsArr.length()) {
                val c = callsArr.optJSONObject(i) ?: continue
                callInputs.add(
                    CallSessionTransferInput(
                        sessionCode = c.cleanStr("sessionCode"),
                        status = c.cleanStr("status"),
                        outcome = c.cleanStr("outcome") ?: c.cleanStr("detectedOutcome"),
                        durationSeconds = c.optInt("durationSeconds", 0),
                        durationFormatted = c.cleanStr("durationFormatted"),
                        quickNotes = c.cleanStr("quickNotes"),
                        aiSummary = c.cleanStr("aiSummary"),
                        transcription = c.cleanStr("transcription"),
                        recordingUrl = c.cleanStr("recordingUrl"),
                        repName = repName,
                        createdAt = c.cleanStr("createdAt")
                    )
                )
            }

            val (masterById, masterByCode) = fetchMasterProductSnapshots(
                allNormProds.mapNotNull { it.productId }.distinct(),
                allNormProds.mapNotNull { it.productCode }.distinct()
            )

            // Fallback category resolution
            val category = lead.cleanStr("category") ?: "CORPORATE_OFFICE"
            val segment = lead.cleanStr("segment")
            var fallbackCatId: String? = null
            try {
                val catRes = client.newCall(newRequestBuilder("Category?select=id,name").get().build()).execute()
                val catArr = JSONArray(catRes.body?.string() ?: "[]")
                for (i in 0 until catArr.length()) {
                    val co = catArr.optJSONObject(i) ?: continue
                    val cname = (co.cleanStr("name") ?: "").lowercase()
                    if (category in listOf("IT_TECH", "CORPORATE_OFFICE") || segment == "COMM-WKSP") {
                        if (cname.contains("workstation") || cname.contains("office")) {
                            fallbackCatId = co.optString("id")
                            break
                        }
                    } else if (segment in listOf("HOSP-FURN", "COMM-HOST")) {
                        if (cname.contains("wardrobe") || cname.contains("living")) {
                            fallbackCatId = co.optString("id")
                            break
                        }
                    }
                }
            } catch (_: Exception) {}

            val socialObj = lead.optJSONObject("socialLinks")
            val pdmObj = lead.optJSONObject("primaryDecisionMaker")
            val extraPhones = mutableListOf<LeadContactChannel>()
            for (arrKey in listOf("allLabeledPhones", "labeledPhones")) {
                val lpArr = socialObj?.optJSONArray(arrKey) ?: continue
                for (i in 0 until lpArr.length()) {
                    val po = lpArr.optJSONObject(i) ?: continue
                    val num = po.cleanStr("number") ?: continue
                    extraPhones.add(LeadContactChannel(num, po.cleanStr("label") ?: "Office", po.cleanStr("type") ?: "OFFICE"))
                }
            }
            val extraEmails = mutableListOf<String>()
            for (arrKey in listOf("allEmails", "labeledEmails")) {
                val leArr = socialObj?.optJSONArray(arrKey) ?: continue
                for (i in 0 until leArr.length()) {
                    leArr.optJSONObject(i)?.cleanStr("email")?.let { extraEmails.add(it) }
                }
            }

            val companyName = lead.cleanStr("companyName") ?: "Commercial Client"
            val leadCode = lead.cleanStr("leadCode") ?: "DF-LEAD"
            val nowIso = isoNow()
            val todayIso = todayDateStr()

            val transfer = LeadConversionMapper.buildTransferPayload(
                leadCode = leadCode,
                companyName = companyName,
                contactPerson = lead.cleanStr("contactPerson"),
                phone = lead.cleanStr("phone"),
                whatsappPhone = lead.cleanStr("whatsappPhone"),
                email = lead.cleanStr("email"),
                address = lead.cleanStr("address"),
                city = lead.cleanStr("city"),
                category = category,
                segment = segment,
                qualityScore = lead.optInt("qualityScore", 0),
                leadTier = lead.cleanStr("leadTier") ?: "B",
                businessOverview = lead.cleanStr("businessOverview"),
                icpVerdictReason = lead.cleanStr("icpVerdictReason"),
                scaleSummary = lead.cleanStr("scaleSummary"),
                bossNotes = lead.cleanStr("bossNotes"),
                nextFollowUpAt = lead.cleanStr("nextFollowUpAt"),
                pdmName = pdmObj?.cleanStr("name"),
                pdmTitle = pdmObj?.cleanStr("title"),
                pdmDin = pdmObj?.cleanStr("din"),
                pdmPhone = pdmObj?.cleanStr("phone"),
                extraPhones = extraPhones,
                extraEmails = extraEmails,
                gstin = socialObj?.optJSONObject("gstinIntel")?.cleanStr("gstin") ?: socialObj?.cleanStr("gstin"),
                legalEntityName = socialObj?.optJSONObject("mcaIntel")?.cleanStr("legalEntityName") ?: socialObj?.cleanStr("legalEntityName"),
                auditLog = auditEntries,
                siteVisits = visitInputs,
                callSessions = callInputs,
                masterById = masterById,
                masterByCode = masterByCode,
                fallbackCategoryId = fallbackCatId,
                convertedByName = repName,
                todayDateIso = todayIso
            )

            // 1. Find existing Client or Create sequentially coded B2B Client
            val encCompany = URLEncoder.encode(companyName, "UTF-8")
            val existingClientRes = client.newCall(
                newRequestBuilder("Client?name=ilike.$encCompany&limit=1").get().build()
            ).execute()
            val existingClientArr = JSONArray(existingClientRes.body?.string() ?: "[]")
            val existingClientObj = existingClientArr.optJSONObject(0)

            val clientId: String
            if (existingClientObj != null) {
                clientId = existingClientObj.optString("id")
                val patchClient = JSONObject().apply {
                    if (existingClientObj.cleanStr("contactPerson") == null) {
                        val cp = lead.cleanStr("contactPerson") ?: pdmObj?.cleanStr("name")
                        if (!cp.isNullOrBlank()) put("contactPerson", cp)
                    }
                    if (existingClientObj.optJSONArray("addresses") == null && transfer.clientAddresses.isNotEmpty()) {
                        put("addresses", buildAddressesJson(transfer.clientAddresses))
                    }
                    if (existingClientObj.cleanStr("taxId") == null && transfer.clientTaxId != null) {
                        put("taxId", transfer.clientTaxId)
                    }
                    put("updatedAt", nowIso)
                }
                client.newCall(
                    newRequestBuilder("Client?id=eq.$clientId")
                        .patch(patchClient.toString().toRequestBody("application/json".toMediaType()))
                        .build()
                ).execute().close()
            } else {
                clientId = UUID.randomUUID().toString()
                val latestClientRes = client.newCall(
                    newRequestBuilder("Client?clientCode=like.${URLEncoder.encode("DF/C/B2B/%", "UTF-8")}&select=clientCode&order=clientCode.desc&limit=1")
                        .get().build()
                ).execute()
                val latestCode = JSONArray(latestClientRes.body?.string() ?: "[]").optJSONObject(0)?.cleanStr("clientCode")
                val clientCode = LeadConversionMapper.nextClientCode("B2B", latestCode)

                val clientJson = JSONObject().apply {
                    put("id", clientId)
                    put("clientCode", clientCode)
                    put("clientType", "Business")
                    put("businessMode", "B2B")
                    put("name", companyName)
                    put("companyName", transfer.clientCompanyName)
                    val cp = lead.cleanStr("contactPerson") ?: pdmObj?.cleanStr("name")
                    if (!cp.isNullOrBlank()) put("contactPerson", cp)
                    put("phones", JSONArray(transfer.clientPhones))
                    put("phoneDetails", JSONArray().apply {
                        transfer.clientPhoneDetails.forEach { d ->
                            put(JSONObject().apply {
                                put("label", d.label)
                                put("number", d.number)
                                put("type", d.type)
                            })
                        }
                    })
                    put("emails", JSONArray(transfer.clientEmails))
                    if (transfer.clientAddresses.isNotEmpty()) put("addresses", buildAddressesJson(transfer.clientAddresses))
                    if (transfer.clientTaxId != null) put("taxId", transfer.clientTaxId)
                    put("sourceCategory", "LEAD_ENGINE")
                    put("sourceName", category)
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
            }

            // 2. Generate sequential Enquiry Number DF_ENQ_DDMMYYYY_NN
            val codeDate = todayDateCodeDdMmYyyy()
            val enqPrefix = "DF_ENQ_${codeDate}_"
            val latestEnqRes = client.newCall(
                newRequestBuilder("Enquiry?enquiryNumber=like.${URLEncoder.encode("$enqPrefix%", "UTF-8")}&select=enquiryNumber&order=enquiryNumber.desc&limit=1")
                    .get().build()
            ).execute()
            val latestEnqNum = JSONArray(latestEnqRes.body?.string() ?: "[]").optJSONObject(0)?.cleanStr("enquiryNumber")
            val enqNum = LeadConversionMapper.nextEnquiryNumber(latestEnqNum, codeDate)

            val assignedSalesId = lead.cleanStr("assignedToId") ?: sessionEmployeeId
            val assignedSalesName = lead.optJSONObject("assignedTo")?.cleanStr("name") ?: repName
            val enqId = UUID.randomUUID().toString()

            val enqJson = JSONObject().apply {
                put("id", enqId)
                put("enquiryNumber", enqNum)
                put("clientId", clientId)
                put("stage", "Qualified")
                put("outcome", "Open")
                put("brief", transfer.brief)
                if (transfer.notes.isNotBlank()) put("notes", transfer.notes)
                put("propertyType", transfer.propertyType)
                if (transfer.opportunityValue != null) {
                    put("opportunityValue", transfer.opportunityValue)
                    put("estimatedBudget", transfer.opportunityValue)
                }
                if (transfer.nextFollowUpAt != null) put("nextFollowUp", transfer.nextFollowUpAt)
                if (transfer.inferredCategoryId != null) put("categoryId", transfer.inferredCategoryId)
                put("sourceCategory", "LEAD_ENGINE")
                put("sourceName", category)
                if (!enteredByUserId.isNullOrBlank()) {
                    put("enteredById", enteredByUserId)
                    put("qualifiedById", enteredByUserId)
                }
                put("enteredByName", repName)
                put("qualifiedByName", repName)
                if (!assignedSalesId.isNullOrBlank()) put("salespersonId", assignedSalesId)
                put("salespersonName", assignedSalesName)
                put("stageDates", JSONObject().apply { put("Qualified", nowIso) })
                put("hasCommunication", true)
                put("history", JSONArray().apply {
                    put(JSONObject().apply {
                        put("type", "QUALIFIED")
                        put("at", nowIso)
                        put("byName", repName)
                        put("atStage", "Qualified")
                        put("source", "MOBILE_FIELD")
                    })
                })
                put("origin", JSONObject().apply {
                    put("channel", "LEAD_ENGINE")
                    put("leadId", leadId)
                    put("leadCode", leadCode)
                    put("city", lead.cleanStr("city") ?: "Ahmedabad")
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

            // 3. Insert EnquiryItems
            if (transfer.enquiryItems.isNotEmpty()) {
                val itemsJson = JSONArray()
                for (it in transfer.enquiryItems) {
                    itemsJson.put(JSONObject().apply {
                        put("id", UUID.randomUUID().toString())
                        put("enquiryId", enqId)
                        put("description", it.description)
                        put("quantity", it.quantity)
                        put("unitPrice", it.unitPrice)
                        put("total", it.total)
                        if (!it.expectedDimensions.isNullOrBlank()) put("expectedDimensions", it.expectedDimensions)
                        if (!it.clientComment.isNullOrBlank()) put("clientComment", it.clientComment)
                        if (!it.comment.isNullOrBlank()) put("comment", it.comment)
                        if (!it.refType.isNullOrBlank()) put("refType", it.refType)
                        if (!it.refId.isNullOrBlank()) put("refId", it.refId)
                    })
                }
                client.newCall(
                    newRequestBuilder("EnquiryItem").post(itemsJson.toString().toRequestBody("application/json".toMediaType())).build()
                ).execute().close()
            }

            // 4. Link SiteVisits & CallSessions to new Enquiry
            if (visitsArr.length() > 0) {
                client.newCall(
                    newRequestBuilder("LeadSiteVisit?leadId=eq.$leadId")
                        .patch(JSONObject().apply { put("enquiryId", enqId) }.toString().toRequestBody("application/json".toMediaType()))
                        .build()
                ).execute().close()
            }
            if (callsArr.length() > 0) {
                client.newCall(
                    newRequestBuilder("TelephonyCallSession?leadId=eq.$leadId")
                        .patch(JSONObject().apply {
                            put("enquiryId", enqId)
                            put("clientId", clientId)
                        }.toString().toRequestBody("application/json".toMediaType()))
                        .build()
                ).execute().close()
            }

            // 5. Transfer Attachments & Call Recordings -> EnquiryFile
            val filesJson = JSONArray()
            val attachArr = lead.optJSONArray("attachments") ?: JSONArray()
            for (i in 0 until attachArr.length()) {
                val att = attachArr.optJSONObject(i) ?: continue
                filesJson.put(JSONObject().apply {
                    put("id", UUID.randomUUID().toString())
                    put("enquiryId", enqId)
                    put("slot", att.cleanStr("category") ?: "SITE_PHOTO")
                    put("originalName", att.cleanStr("originalName") ?: "site-photo.jpg")
                    put("mimeType", att.cleanStr("mimeType") ?: "image/jpeg")
                    put("sizeBytes", att.optInt("sizeBytes", 0))
                    put("url", att.optString("url"))
                    put("stage", "Enquiry")
                    put("uploadedByName", att.cleanStr("uploadedByName") ?: repName)
                    put("createdAt", nowIso)
                })
            }
            for (cs in callInputs) {
                if (!cs.recordingUrl.isNullOrBlank()) {
                    filesJson.put(JSONObject().apply {
                        put("id", UUID.randomUUID().toString())
                        put("enquiryId", enqId)
                        put("slot", "CALL_RECORDING")
                        put("originalName", "${cs.sessionCode ?: "call"}.m4a")
                        put("mimeType", "audio/mp4")
                        put("sizeBytes", 0)
                        put("url", cs.recordingUrl)
                        put("stage", "Enquiry")
                        put("uploadedByName", cs.repName ?: repName)
                        put("createdAt", nowIso)
                    })
                }
            }
            if (filesJson.length() > 0) {
                client.newCall(
                    newRequestBuilder("EnquiryFile").post(filesJson.toString().toRequestBody("application/json".toMediaType())).build()
                ).execute().close()
            }

            // 6. Transfer Communication Logs
            if (transfer.communicationLogs.isNotEmpty()) {
                val logsJson = JSONArray()
                for (log in transfer.communicationLogs) {
                    logsJson.put(JSONObject().apply {
                        put("id", UUID.randomUUID().toString())
                        put("enquiryId", enqId)
                        put("stage", log.stage)
                        put("date", log.date)
                        put("mode", log.mode)
                        put("description", log.description)
                        if (!log.comment.isNullOrBlank()) put("comment", log.comment)
                        put("loggedByName", log.loggedByName)
                        put("createdAt", nowIso)
                    })
                }
                client.newCall(
                    newRequestBuilder("CommunicationLog").post(logsJson.toString().toRequestBody("application/json".toMediaType())).build()
                ).execute().close()
            }

            // 7. Update LeadEngineItem status, stageDates & auditLog
            val updatedRaw = withStageTimestamp(lead.optJSONObject("rawIntelligence"), "convertedAt", nowIso)
            val updatedAudit = prependAuditEntry(
                lead.optJSONArray("auditLog"),
                LeadAuditEntry(
                    timestamp = nowIso,
                    action = "STATUS_TRANSITION",
                    previousStatus = lead.cleanStr("status"),
                    newStatus = "CONVERTED",
                    changedBy = repName,
                    userRole = userRole,
                    note = "Converted to Enquiry #$enqNum"
                )
            )
            val leadPatch = JSONObject().apply {
                put("status", "CONVERTED")
                put("convertedEnquiryId", enqId)
                put("rawIntelligence", updatedRaw)
                put("auditLog", updatedAudit)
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

    private fun buildAddressesJson(list: List<ClientAddressEntry>): JSONArray {
        val arr = JSONArray()
        for (a in list) {
            arr.put(JSONObject().apply {
                put("label", a.label)
                put("address", a.address)
                put("city", a.city)
                put("state", a.state)
                put("country", a.country)
            })
        }
        return arr
    }

    // ==========================================
    // 8. AUTHENTICATION, TELEMETRY & ADMIN MONITOR
    // ==========================================

    private fun fetchRoleBaselineJson(canonicalRole: String): JSONObject? {
        return try {
            val encRole = URLEncoder.encode(canonicalRole, "UTF-8")
            val req = newRequestBuilder("RolePermission?role=eq.$encRole&select=permissions&limit=1").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "[]"
            if (!res.isSuccessful) return null
            val arr = JSONArray(body)
            if (arr.length() == 0) null else arr.getJSONObject(0).optJSONObject("permissions")
        } catch (_: Exception) {
            null
        }
    }

    suspend fun authenticateUser(username: String, password: String): Result<LoggedInUserSession> = withContext(Dispatchers.IO) {
        if (!isConfigured) return@withContext Result.failure(Exception("Cloud credentials not configured"))
        try {
            val encUser = URLEncoder.encode(username, "UTF-8")
            val selectCols = URLEncoder.encode(
                "id,name,username,password,role,customPermissions,employeeId,employee:Employee(id,name,assignedCategories)",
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

            val roleStr = u.cleanStr("role") ?: "SALES"
            val canonicalRole = LeadRules.normalizePermissionRole(roleStr)
            val roleBaselineJson = fetchRoleBaselineJson(canonicalRole)
            val customJson = u.optJSONObject("customPermissions")
            val effectivePerms = LeadRules.buildEffectivePermissionMap(roleStr, roleBaselineJson, customJson)

            Result.success(
                LoggedInUserSession(
                    userId = u.optString("id"),
                    name = u.cleanStr("name") ?: username,
                    username = u.optString("username"),
                    role = roleStr,
                    employeeId = u.cleanStr("employeeId"),
                    assignedCategories = catList,
                    permissions = effectivePerms
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun refreshUserSessionPermissions(session: LoggedInUserSession): Result<LoggedInUserSession> = withContext(Dispatchers.IO) {
        if (!isConfigured) return@withContext Result.failure(Exception("Cloud credentials not configured"))
        try {
            val selectCols = URLEncoder.encode(
                "id,name,role,customPermissions,employeeId,employee:Employee(id,assignedCategories)",
                "UTF-8"
            )
            val req = newRequestBuilder("User?id=eq.${URLEncoder.encode(session.userId, "UTF-8")}&select=$selectCols&limit=1")
                .get()
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "[]"
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Permissions refresh HTTP ${res.code}"))
            }
            val arr = JSONArray(body)
            if (arr.length() == 0) {
                return@withContext Result.failure(Exception("User account no longer active"))
            }
            val u = arr.getJSONObject(0)
            val empObj = u.optJSONObject("employee")
            val catList = mutableListOf<String>()
            val catArr = empObj?.optJSONArray("assignedCategories")
            if (catArr != null) {
                for (i in 0 until catArr.length()) {
                    val c = catArr.optString(i, "").trim()
                    if (c.isNotBlank()) catList.add(c)
                }
            }
            val roleStr = u.cleanStr("role") ?: session.role
            val roleBaselineJson = fetchRoleBaselineJson(LeadRules.normalizePermissionRole(roleStr))
            val customJson = u.optJSONObject("customPermissions")
            val effectivePerms = LeadRules.buildEffectivePermissionMap(roleStr, roleBaselineJson, customJson)

            Result.success(
                session.copy(
                    name = u.cleanStr("name") ?: session.name,
                    role = roleStr,
                    employeeId = u.cleanStr("employeeId"),
                    assignedCategories = catList,
                    permissions = effectivePerms
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchTodayActivitySummary(userId: String, employeeId: String?): Result<TodayActivitySummary> = withContext(Dispatchers.IO) {
        if (!isConfigured) return@withContext Result.failure(Exception("Cloud credentials not configured"))
        try {
            val istTz = TimeZone.getTimeZone("Asia/Kolkata")
            val cal = Calendar.getInstance(istTz).apply {
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            val startUtcFmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
            }
            val startIso = startUtcFmt.format(cal.time)
            cal.add(Calendar.DAY_OF_MONTH, 1)
            val endIso = startUtcFmt.format(cal.time)

            val encStart = URLEncoder.encode(startIso, "UTF-8")
            val encEnd = URLEncoder.encode(endIso, "UTF-8")

            val timeline = mutableListOf<TodayActivityEventItem>()
            val touchedLeads = mutableSetOf<String>()
            var totalTalkSeconds = 0

            // 1. Calls Today
            val callOr = if (!employeeId.isNullOrBlank()) {
                "or=(userId.eq.$userId,repId.eq.$employeeId)"
            } else {
                "userId=eq.$userId"
            }
            val callSel = URLEncoder.encode("id,companyName,phoneNumber,outcome,detectedOutcome,status,durationSeconds,durationFormatted,createdAt,leadId", "UTF-8")
            val callUrl = "TelephonyCallSession?select=$callSel&$callOr&createdAt=gte.$encStart&createdAt=lt.$encEnd&order=createdAt.desc&limit=100"
            val callRes = client.newCall(newRequestBuilder(callUrl).get().build()).execute()
            val callArr = if (callRes.isSuccessful) JSONArray(callRes.body?.string() ?: "[]") else JSONArray()
            for (i in 0 until callArr.length()) {
                val c = callArr.getJSONObject(i)
                val lid = c.cleanStr("leadId")
                if (lid != null) touchedLeads.add(lid)
                val dur = c.optInt("durationSeconds", 0)
                totalTalkSeconds += dur
                val outLabel = LeadRules.formatCallOutcomeLabel(c.cleanStr("outcome") ?: c.cleanStr("detectedOutcome") ?: c.cleanStr("status"))
                timeline.add(
                    TodayActivityEventItem(
                        kind = "CALL",
                        title = c.cleanStr("companyName") ?: c.optString("phoneNumber"),
                        subtitle = "$outLabel · ${c.cleanStr("durationFormatted") ?: "${dur}s"}",
                        timestampIso = c.optString("createdAt")
                    )
                )
            }

            // 2. Texts / WhatsApp Today + 3. Site Visits + 4. Assigned & Follow-Ups Due
            var textsCount = 0
            var visitsCount = 0
            var assignedCount = 0
            var followUpsDueCount = 0

            if (!employeeId.isNullOrBlank()) {
                val outSel = URLEncoder.encode("id,channel,recipientPhone,dispatchedAt,leadId,lead:LeadEngineItem(companyName)", "UTF-8")
                val outUrl = "LeadOutreachLog?select=$outSel&repId=eq.$employeeId&dispatchedAt=gte.$encStart&dispatchedAt=lt.$encEnd&order=dispatchedAt.desc&limit=100"
                val outRes = client.newCall(newRequestBuilder(outUrl).get().build()).execute()
                val outArr = if (outRes.isSuccessful) JSONArray(outRes.body?.string() ?: "[]") else JSONArray()
                textsCount = outArr.length()
                for (i in 0 until outArr.length()) {
                    val o = outArr.getJSONObject(i)
                    val lid = o.cleanStr("leadId")
                    if (lid != null) touchedLeads.add(lid)
                    val comp = o.optJSONObject("lead")?.cleanStr("companyName") ?: o.optString("recipientPhone")
                    timeline.add(
                        TodayActivityEventItem(
                            kind = "TEXT",
                            title = comp,
                            subtitle = "${o.optString("channel", "WHATSAPP")} · ${o.optString("recipientPhone")}",
                            timestampIso = o.optString("dispatchedAt")
                        )
                    )
                }

                val visSel = URLEncoder.encode("id,visitCode,status,scheduledAt,checkedInAt,leadId,lead:LeadEngineItem(companyName)", "UTF-8")
                val visUrl = "LeadSiteVisit?select=$visSel&repId=eq.$employeeId&or=(scheduledAt.gte.$encStart,checkedInAt.gte.$encStart)&limit=50"
                val visRes = client.newCall(newRequestBuilder(visUrl).get().build()).execute()
                val visArr = if (visRes.isSuccessful) JSONArray(visRes.body?.string() ?: "[]") else JSONArray()
                visitsCount = visArr.length()
                for (i in 0 until visArr.length()) {
                    val v = visArr.getJSONObject(i)
                    val lid = v.cleanStr("leadId")
                    if (lid != null) touchedLeads.add(lid)
                    val comp = v.optJSONObject("lead")?.cleanStr("companyName") ?: v.optString("visitCode")
                    timeline.add(
                        TodayActivityEventItem(
                            kind = "VISIT",
                            title = comp,
                            subtitle = "${v.optString("visitCode")} · ${v.optString("status")}",
                            timestampIso = v.cleanStr("checkedInAt") ?: v.optString("scheduledAt")
                        )
                    )
                }

                val cntRes = client.newCall(
                    newRequestBuilder("LeadEngineItem?select=id,status,nextFollowUpAt&assignedToId=eq.$employeeId&doNotCall=eq.false&limit=500")
                        .get()
                        .build()
                ).execute()
                val cntArr = if (cntRes.isSuccessful) JSONArray(cntRes.body?.string() ?: "[]") else JSONArray()
                assignedCount = cntArr.length()
                for (i in 0 until cntArr.length()) {
                    val item = cntArr.getJSONObject(i)
                    val st = item.optString("status", "")
                    val fu = item.cleanStr("nextFollowUpAt") ?: ""
                    if (st != "CONVERTED" && st != "DISQUALIFIED" && fu >= startIso && fu < endIso) {
                        followUpsDueCount++
                    }
                }
            }

            val sortedTimeline = timeline.sortedByDescending { it.timestampIso }
            Result.success(
                TodayActivitySummary(
                    callsCount = callArr.length(),
                    textsCount = textsCount,
                    visitsCount = visitsCount,
                    touchedLeadsCount = touchedLeads.size,
                    followUpsDueCount = followUpsDueCount,
                    assignedCount = assignedCount,
                    totalTalkSeconds = totalTalkSeconds,
                    timeline = sortedTimeline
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

            var resolvedLeadId: String? = null
            if (!sessionId.isNullOrBlank() && !sessionId.startsWith("MOBILE-") && !sessionId.startsWith("DIRECT-")) {
                val req = newRequestBuilder("TelephonyCallSession?id=eq.$sessionId")
                    .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                    .addHeader("Prefer", "return=representation")
                    .build()
                val res = client.newCall(req).execute()
                if (res.isSuccessful) {
                    resolvedLeadId = JSONArray(res.body?.string() ?: "[]").optJSONObject(0)?.cleanStr("leadId")
                    if (!resolvedLeadId.isNullOrBlank()) {
                        markLeadContactedInCloud(resolvedLeadId, outcome, "Mobile Caller", nowIso)
                    }
                    return@withContext Result.success("SAVED")
                }
            }

            val last10 = (phoneNumber ?: "").replace("[^0-9]".toRegex(), "").takeLast(10)
            if (last10.isNotBlank()) {
                val enc = URLEncoder.encode("*$last10*", "UTF-8")
                val findReq = newRequestBuilder("TelephonyCallSession?phoneNumber=ilike.$enc&select=id,leadId&order=createdAt.desc&limit=1").get().build()
                val findRes = client.newCall(findReq).execute()
                val arr = JSONArray(findRes.body?.string() ?: "[]")
                if (arr.length() > 0) {
                    val found = arr.getJSONObject(0)
                    val foundId = found.optString("id")
                    resolvedLeadId = found.cleanStr("leadId")
                    val pReq = newRequestBuilder("TelephonyCallSession?id=eq.$foundId")
                        .patch(patch.toString().toRequestBody("application/json".toMediaType()))
                        .build()
                    client.newCall(pReq).execute().close()
                } else {
                    val lRes = client.newCall(
                        newRequestBuilder("LeadEngineItem?or=(phone.ilike.$enc,whatsappPhone.ilike.$enc)&select=id&limit=1").get().build()
                    ).execute()
                    resolvedLeadId = JSONArray(lRes.body?.string() ?: "[]").optJSONObject(0)?.cleanStr("id")
                }
                if (!resolvedLeadId.isNullOrBlank()) {
                    markLeadContactedInCloud(resolvedLeadId, outcome, "Mobile Caller", nowIso)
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
