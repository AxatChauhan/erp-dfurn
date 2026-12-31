package com.dfurn.telephony

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.CacheControl
import okhttp3.ConnectionPool
import okhttp3.Dispatcher
import okhttp3.Dns
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.logging.HttpLoggingInterceptor
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.Inet4Address
import java.net.InetAddress
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

/**
 * Zero-Secret Mobile ERP Client.
 * Communicates strictly with the hosted Vercel ERP HTTPS endpoints (/api/...)
 * using per-user signed Bearer session tokens. Contains zero Supabase or Gemini secrets.
 */
object SupabaseCloudClient {
    private const val TAG = "DfurnErpClient"

    @Volatile
    private var appContext: Context? = null

    @Volatile
    var onUnauthorized: (() -> Unit)? = null

    @Volatile
    private var baseUrlOverride: String? = null

    @Volatile
    private var tokenOverride: String? = null

    fun init(context: Context) {
        appContext = context.applicationContext
    }

    fun setTestOverrides(baseUrl: String?, token: String?) {
        baseUrlOverride = baseUrl?.trimEnd('/')
        tokenOverride = token
    }

    // Prefer IPv4 addresses ahead of IPv6 to avoid carrier dual-stack SYN blackhole stalls on first connect
    private val ipv4PreferredDns = object : Dns {
        override fun lookup(hostname: String): List<InetAddress> {
            val all = Dns.SYSTEM.lookup(hostname)
            if (all.size <= 1) return all
            val v4 = all.filterIsInstance<Inet4Address>()
            val v6 = all.filter { it !is Inet4Address }
            return if (v4.isNotEmpty()) v4 + v6 else all
        }
    }

    private fun isSameErpOrigin(url: okhttp3.HttpUrl): Boolean {
        val base = erpBaseUrl().toHttpUrlOrNull() ?: return false
        return url.scheme == base.scheme &&
            url.host.equals(base.host, ignoreCase = true) &&
            url.port == base.port
    }

    private val client: OkHttpClient by lazy {
        val dispatcher = Dispatcher().apply {
            maxRequests = 32
            maxRequestsPerHost = 12
        }
        val builder = OkHttpClient.Builder()
            .dns(ipv4PreferredDns)
            .dispatcher(dispatcher)
            .connectionPool(ConnectionPool(8, 5, TimeUnit.MINUTES))
            .retryOnConnectionFailure(true)
            .connectTimeout(15, TimeUnit.SECONDS)
            .writeTimeout(90, TimeUnit.SECONDS)
            .readTimeout(35, TimeUnit.SECONDS)
            .callTimeout(45, TimeUnit.SECONDS)
            .addInterceptor { chain ->
                val req = chain.request()
                val res = chain.proceed(req)
                val finalUrl = res.request.url
                val path = finalUrl.encodedPath
                if (res.code == 401 &&
                    isSameErpOrigin(finalUrl) &&
                    !path.startsWith("/api/auth/login") &&
                    !path.startsWith("/api/auth/logout")
                ) {
                    onUnauthorized?.invoke()
                }
                res
            }
        if (BuildConfig.DEBUG) {
            builder.addInterceptor(
                HttpLoggingInterceptor().apply {
                    level = HttpLoggingInterceptor.Level.BASIC
                }
            )
        }
        builder.build()
    }

    val isConfigured: Boolean
        get() = BuildConfig.ERP_BASE_URL.isNotBlank()

    private fun erpBaseUrl(): String = (baseUrlOverride ?: BuildConfig.ERP_BASE_URL).trimEnd('/')

    internal fun sharedOkHttpClient(): OkHttpClient = client
    internal fun sharedBaseUrl(): String = erpBaseUrl()
    internal fun sharedToken(): String? = requireToken()
    internal fun sharedIsSameOrigin(url: okhttp3.HttpUrl): Boolean = isSameErpOrigin(url)

    private fun requireToken(): String? {
        tokenOverride?.let { return it }
        val ctx = appContext ?: return null
        return AuthSessionManager.getAuthToken(ctx)
    }

    fun buildMediaAuthHeaders(): Map<String, String> {
        val token = requireToken() ?: return emptyMap()
        return mapOf("Authorization" to "Bearer $token")
    }

    private fun apiRequestBuilder(path: String): Request.Builder {
        val cleanPath = if (path.startsWith("/")) path else "/$path"
        val builder = Request.Builder().url("${erpBaseUrl()}$cleanPath")
        val token = requireToken()
        if (!token.isNullOrBlank()) {
            builder.addHeader("Authorization", "Bearer $token")
        }
        return builder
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

    private fun parseStringArray(arr: JSONArray?): List<String> {
        if (arr == null) return emptyList()
        val list = mutableListOf<String>()
        for (i in 0 until arr.length()) {
            val s = arr.optString(i, "").trim()
            if (s.isNotBlank()) list.add(s)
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

    // ==========================================
    // 1. AUTHENTICATION & PERMISSIONS & DUTY STATE
    // ==========================================

    suspend fun authenticateUser(username: String, password: String): Result<LoggedInUserSession> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("username", username)
                put("password", password)
            }
            val loginReq = Request.Builder()
                .url("${erpBaseUrl()}/api/auth/login")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val loginRes = client.newCall(loginReq).execute()
            val loginBody = loginRes.body?.string() ?: "{}"
            val loginJson = try { JSONObject(loginBody) } catch (_: Exception) { JSONObject() }
            if (!loginRes.isSuccessful) {
                val msg = loginJson.cleanStr("error") ?: "Login failed (HTTP ${loginRes.code})"
                return@withContext Result.failure(Exception(msg))
            }

            val token = loginJson.cleanStr("token") ?: ""
            if (token.isBlank()) {
                return@withContext Result.failure(Exception("Server did not return a session token"))
            }

            // Use employee metadata returned directly by /api/auth/login when available;
            // only fall back to /api/auth/me for legacy server responses.
            var categories = parseStringArray(loginJson.optJSONArray("assignedCategories"))
            var empId = loginJson.cleanStr("employeeId")
            var roleStr = loginJson.cleanStr("role") ?: "SALES"
            var displayName = loginJson.cleanStr("name") ?: username
            var userId = loginJson.cleanStr("id") ?: ""
            var permObj = loginJson.optJSONObject("permissions")

            val hasEmbeddedEmployeeState =
                loginJson.has("assignedCategories") || loginJson.has("isOnDuty")

            if (hasEmbeddedEmployeeState) {
                appContext?.let { ctx ->
                    AuthSessionManager.saveDutyState(
                        ctx,
                        onDuty = loginJson.optBoolean("isOnDuty", false),
                        dutyStartedAt = loginJson.cleanStr("dutyStartedAt"),
                        dutyEndedAt = loginJson.cleanStr("dutyEndedAt")
                    )
                }
            } else {
                try {
                    val meReq = Request.Builder()
                        .url("${erpBaseUrl()}/api/auth/me")
                        .addHeader("Authorization", "Bearer $token")
                        .get()
                        .build()
                    val meRes = client.newCall(meReq).execute()
                    if (meRes.isSuccessful) {
                        val meJson = JSONObject(meRes.body?.string() ?: "{}")
                        val u = meJson.optJSONObject("user")
                        if (u != null) {
                            userId = u.cleanStr("id") ?: userId
                            displayName = u.cleanStr("name") ?: displayName
                            roleStr = u.cleanStr("role") ?: roleStr
                            empId = u.cleanStr("employeeId") ?: empId
                            categories = parseStringArray(u.optJSONArray("assignedCategories"))
                            permObj = u.optJSONObject("permissions") ?: permObj
                            appContext?.let { ctx ->
                                AuthSessionManager.saveDutyState(
                                    ctx,
                                    onDuty = u.optBoolean("isOnDuty", false),
                                    dutyStartedAt = u.cleanStr("dutyStartedAt"),
                                    dutyEndedAt = u.cleanStr("dutyEndedAt")
                                )
                            }
                        }
                    }
                } catch (e: Exception) {
                    Log.w(TAG, "Optional /api/auth/me enrichment warning: ${e.message}")
                }
            }

            val effectivePerms = LeadRules.buildEffectivePermissionMap(
                roleStr,
                null,
                permObj?.let { JSONObject().apply { put("overrides", it) } }
            )

            Result.success(
                LoggedInUserSession(
                    userId = userId,
                    name = displayName,
                    username = username,
                    role = roleStr,
                    employeeId = empId,
                    assignedCategories = categories,
                    permissions = effectivePerms,
                    authToken = token
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun refreshUserSessionPermissions(session: LoggedInUserSession): Result<LoggedInUserSession> = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/auth/me").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Session refresh HTTP ${res.code}"))
            }
            val json = JSONObject(body)
            val u = json.optJSONObject("user") ?: return@withContext Result.failure(Exception("Missing user profile"))
            val roleStr = u.cleanStr("role") ?: session.role
            val permObj = u.optJSONObject("permissions")
            val effectivePerms = LeadRules.buildEffectivePermissionMap(
                roleStr,
                null,
                permObj?.let { JSONObject().apply { put("overrides", it) } }
            )

            appContext?.let { ctx ->
                AuthSessionManager.saveDutyState(
                    ctx,
                    onDuty = u.optBoolean("isOnDuty", false),
                    dutyStartedAt = u.cleanStr("dutyStartedAt"),
                    dutyEndedAt = u.cleanStr("dutyEndedAt")
                )
            }

            Result.success(
                session.copy(
                    name = u.cleanStr("name") ?: session.name,
                    role = roleStr,
                    employeeId = u.cleanStr("employeeId") ?: session.employeeId,
                    assignedCategories = parseStringArray(u.optJSONArray("assignedCategories")),
                    permissions = effectivePerms
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun toggleDutyStatus(
        context: Context,
        onDuty: Boolean,
        lat: Double? = null,
        lng: Double? = null
    ): Result<Boolean> = withContext(Dispatchers.IO) {
        init(context)
        try {
            val payload = JSONObject().apply {
                put("onDuty", onDuty)
                if (lat != null && lng != null) {
                    put("lat", lat)
                    put("lng", lng)
                }
            }
            val req = apiRequestBuilder("/api/telephony/duty")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Duty update HTTP ${res.code}"))
            }
            val confirmed = json.optBoolean("isOnDuty", onDuty)
            AuthSessionManager.saveDutyState(
                context,
                onDuty = confirmed,
                dutyStartedAt = json.cleanStr("dutyStartedAt"),
                dutyEndedAt = json.cleanStr("dutyEndedAt")
            )
            Result.success(confirmed)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 2. LEADS QUEUE, LOOKUP & CREATION
    // ==========================================

    suspend fun lookupLeadRemote(phoneNumber: String): LeadLookupResult = withContext(Dispatchers.IO) {
        try {
            val encPhone = URLEncoder.encode(phoneNumber, "UTF-8")
            val req = apiRequestBuilder("/api/telephony/lead-lookup?phone=$encPhone").get().build()
            val res = client.newCall(req).execute()
            if (!res.isSuccessful) return@withContext LeadLookupResult(found = false)
            val o = JSONObject(res.body?.string() ?: "{}")
            LeadLookupResult(
                found = o.optBoolean("found", false),
                companyName = o.cleanStr("companyName"),
                businessTitle = o.cleanStr("businessTitle"),
                contactPerson = o.cleanStr("contactPerson"),
                tier = o.cleanStr("tier"),
                doNotCall = o.optBoolean("doNotCall", false)
            )
        } catch (_: Exception) {
            LeadLookupResult(found = false)
        }
    }

    suspend fun fetchLeadsPage(
        context: Context,
        search: String = "",
        filter: String = "ALL",
        limit: Int = 30,
        cursor: String? = null,
        session: LoggedInUserSession? = null,
        adminFilterEmployeeId: String? = null,
        categoryFilter: String? = null
    ): Result<LeadPageResult> = withContext(Dispatchers.IO) {
        init(context)
        try {
            val sb = StringBuilder("/api/telephony/leads?limit=$limit&filter=${URLEncoder.encode(filter, "UTF-8")}&t=${System.currentTimeMillis()}")
            if (!cursor.isNullOrBlank()) sb.append("&cursor=${URLEncoder.encode(cursor, "UTF-8")}")
            if (search.isNotBlank()) sb.append("&search=${URLEncoder.encode(search, "UTF-8")}")
            if (!adminFilterEmployeeId.isNullOrBlank()) sb.append("&assignedTo=${URLEncoder.encode(adminFilterEmployeeId, "UTF-8")}")
            if (!categoryFilter.isNullOrBlank()) sb.append("&category=${URLEncoder.encode(categoryFilter, "UTF-8")}")

            val req = apiRequestBuilder(sb.toString())
                .cacheControl(CacheControl.FORCE_NETWORK)
                .addHeader("Cache-Control", "no-cache")
                .get()
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            if (res.code == 401) {
                return@withContext Result.failure(Exception("UNAUTHORIZED_401: Session expired. Please sign in again."))
            }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Leads fetch HTTP ${res.code}"))
            }

            val root = JSONObject(body)
            val page = parseLeadsPageResponse(root)

            if (cursor.isNullOrBlank() && search.isBlank() && filter == "ALL" && adminFilterEmployeeId.isNullOrBlank() && categoryFilter.isNullOrBlank()) {
                LocalLeadStore.saveLeadsCache(context, page.leads)
            }
            Result.success(page)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    internal fun parseLeadsPageResponse(root: JSONObject): LeadPageResult {
        val arr = root.optJSONArray("leads") ?: JSONArray()
        val nextCursor = root.cleanStr("nextCursor")
        val hasMore = root.optBoolean("hasMore", false)
        val leads = mutableListOf<LeadItem>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val cObj = o.optJSONObject("counts")
            val vObj = o.optJSONObject("latestVisit")
            val lcObj = o.optJSONObject("lastCall")
            val loObj = o.optJSONObject("lastOutreach")
            val officeSqFtVal = if (o.has("officeSqFt") && !o.isNull("officeSqFt")) o.optInt("officeSqFt") else null

            leads.add(
                LeadItem(
                    id = o.optString("id"),
                    leadCode = o.optString("leadCode"),
                    companyName = o.optString("companyName"),
                    contactPerson = o.cleanStr("contactPerson") ?: "Decision Maker",
                    phone = o.cleanStr("phone") ?: "",
                    whatsappPhone = o.cleanStr("whatsappPhone"),
                    email = o.cleanStr("email"),
                    website = o.cleanStr("website"),
                    mapsUrl = o.cleanStr("mapsUrl"),
                    address = o.cleanStr("address"),
                    category = o.cleanStr("category") ?: "Commercial Enterprise",
                    segment = o.cleanStr("segment"),
                    scaleSummary = o.cleanStr("scaleSummary"),
                    officeSqFt = officeSqFtVal?.takeIf { it > 0 },
                    aiStatus = o.cleanStr("aiStatus") ?: "PENDING",
                    leadTier = o.cleanStr("leadTier") ?: "B",
                    qualityScore = o.optInt("qualityScore", 0),
                    city = o.cleanStr("city") ?: "Ahmedabad",
                    status = o.cleanStr("status") ?: "NEW",
                    doNotCall = o.optBoolean("doNotCall", false),
                    doNotCallReason = o.cleanStr("doNotCallReason"),
                    erasedAt = o.cleanStr("erasedAt"),
                    bossPriority = o.cleanStr("bossPriority") ?: "NORMAL",
                    isStarredByBoss = o.optBoolean("isStarredByBoss", false),
                    bossNotes = o.cleanStr("bossNotes"),
                    nextFollowUpAt = o.cleanStr("nextFollowUpAt"),
                    assignedToId = o.cleanStr("assignedToId"),
                    assignedToName = o.cleanStr("assignedToName"),
                    jobId = o.cleanStr("jobId"),
                    convertedEnquiryId = o.cleanStr("convertedEnquiryId"),
                    convertedEnquiryNumber = o.cleanStr("convertedEnquiryNumber"),
                    contactedAt = o.cleanStr("contactedAt"),
                    rawContactChannels = parseStringArray(o.optJSONArray("rawContactChannels")),
                    auditLog = parseAuditEntries(o.optJSONArray("auditLog")),
                    counts = LeadCounts(
                        visits = cObj?.optInt("visits", 0) ?: 0,
                        calls = cObj?.optInt("calls", 0) ?: 0,
                        photos = cObj?.optInt("photos", 0) ?: 0,
                        outreach = cObj?.optInt("outreach", 0) ?: 0
                    ),
                    latestVisit = vObj?.let {
                        LeadLatestVisit(
                            id = it.optString("id"),
                            visitCode = it.optString("visitCode"),
                            status = it.optString("status"),
                            scheduledAt = it.optString("scheduledAt"),
                            isGeofenceVerified = it.optBoolean("isGeofenceVerified", false),
                            distanceToSiteMeters = if (it.has("distanceToSiteMeters") && !it.isNull("distanceToSiteMeters")) it.optInt("distanceToSiteMeters") else null
                        )
                    },
                    lastCall = lcObj?.let {
                        LeadLastCall(
                            durationSeconds = it.optInt("durationSeconds", 0),
                            durationFormatted = it.cleanStr("durationFormatted") ?: "0s",
                            outcome = it.cleanStr("outcome"),
                            calledAt = it.cleanStr("calledAt"),
                            aiSummary = it.cleanStr("aiSummary"),
                            transcription = it.cleanStr("transcription")
                        )
                    },
                    lastOutreach = loObj?.let {
                        LeadLastOutreach(
                            channel = it.optString("channel"),
                            dispatchedAt = it.optString("dispatchedAt"),
                            templateType = it.cleanStr("templateType"),
                            snippet = it.cleanStr("snippet")
                        )
                    }
                )
            )
        }

        val kpiObj = root.optJSONObject("kpis")
        val kpis = kpiObj?.let {
            LeadKpiSummary(
                totalLeads = it.optInt("totalLeads", leads.size),
                tierHighCount = it.optInt("tierHighCount", 0),
                dueTodayCount = it.optInt("dueTodayCount", 0),
                priorityCount = it.optInt("priorityCount", 0)
            )
        }
        return LeadPageResult(leads = leads, nextCursor = nextCursor, hasMore = hasMore, kpis = kpis)
    }

    suspend fun fetchLeads(
        context: Context,
        search: String = "",
        filter: String = "ALL",
        limit: Int = 200,
        session: LoggedInUserSession? = null,
        adminFilterEmployeeId: String? = null,
        categoryFilter: String? = null
    ): Result<List<LeadItem>> {
        return fetchLeadsPage(
            context = context,
            search = search,
            filter = filter,
            limit = limit,
            cursor = null,
            session = session,
            adminFilterEmployeeId = adminFilterEmployeeId,
            categoryFilter = categoryFilter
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
    ): Result<LeadItem> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("companyName", companyName)
                put("category", category)
                put("segment", segment)
                put("leadTier", leadTier)
                put("qualityScore", qualityScore)
                put("contactPerson", contactPerson)
                if (!contactTitle.isNullOrBlank()) put("contactTitle", contactTitle)
                put("phone", phone)
                if (!whatsappPhone.isNullOrBlank()) put("whatsappPhone", whatsappPhone)
                if (!email.isNullOrBlank()) put("email", email)
                if (!website.isNullOrBlank()) put("website", website)
                put("address", address)
                put("city", city)
                if (!mapsUrl.isNullOrBlank()) put("mapsUrl", mapsUrl)
                if (!scaleSummary.isNullOrBlank()) put("scaleSummary", scaleSummary)
                if (officeSqFt != null && officeSqFt >= 100) put("officeSqFt", officeSqFt)
                if (!employeeCount.isNullOrBlank()) put("employeeCount", employeeCount)
                put("bossPriority", bossPriority)
                put("isStarredByBoss", isStarredByBoss)
                if (!bossNotes.isNullOrBlank()) put("bossNotes", bossNotes)
                if (!assignedToId.isNullOrBlank()) put("assignedToId", assignedToId)
            }

            val req = apiRequestBuilder("/api/lead-engine/leads")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val root = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(root.cleanStr("error") ?: "Create lead HTTP ${res.code}"))
            }

            val o = root.optJSONObject("lead") ?: root
            Result.success(
                LeadItem(
                    id = o.optString("id"),
                    leadCode = o.optString("leadCode"),
                    companyName = o.optString("companyName"),
                    contactPerson = o.cleanStr("contactPerson") ?: contactPerson,
                    phone = o.cleanStr("phone") ?: phone,
                    whatsappPhone = o.cleanStr("whatsappPhone"),
                    email = o.cleanStr("email"),
                    website = o.cleanStr("website"),
                    address = o.cleanStr("address"),
                    mapsUrl = o.cleanStr("mapsUrl"),
                    category = o.cleanStr("category") ?: category,
                    segment = o.cleanStr("segment"),
                    scaleSummary = o.cleanStr("scaleSummary"),
                    leadTier = o.cleanStr("leadTier") ?: leadTier,
                    qualityScore = o.optInt("qualityScore", qualityScore),
                    city = o.cleanStr("city") ?: city,
                    status = o.cleanStr("status") ?: "NEW",
                    bossPriority = o.cleanStr("bossPriority") ?: bossPriority,
                    isStarredByBoss = o.optBoolean("isStarredByBoss", isStarredByBoss),
                    bossNotes = o.cleanStr("bossNotes"),
                    assignedToId = o.cleanStr("assignedToId")
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 3. CALL LOGGING, AUDIO UPLOAD & SERVER TRANSCRIPTION
    // ==========================================

    suspend fun postCallLog(
        phoneNumber: String,
        durationSeconds: Int,
        callType: String = "Outgoing",
        repName: String = "Company Mobile",
        callStartTime: Long = 0L,
        callEndTime: Long = 0L,
        knownLeadId: String? = null,
        knownCompanyName: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("phoneNumber", phoneNumber)
                put("duration", durationSeconds)
                put("callType", callType)
                put("repName", repName)
                if (callStartTime > 0L) put("callMadeAt", callStartTime)
                if (callEndTime > 0L) put("callEndedAt", callEndTime)
                if (!knownLeadId.isNullOrBlank()) put("leadId", knownLeadId)
                if (!knownCompanyName.isNullOrBlank()) put("companyName", knownCompanyName)
            }
            val req = apiRequestBuilder("/api/telephony/call-log")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Call log HTTP ${res.code}"))
            }
            val sessId = json.optJSONObject("session")?.cleanStr("id") ?: "SAVED"
            Result.success(sessId)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun processAndSaveRecording(
        context: Context,
        audioFile: File,
        phoneNumber: String,
        knownLeadId: String? = null,
        companyName: String = "Commercial Prospect",
        contactPerson: String? = null,
        durationSeconds: Int = 0,
        repName: String = "Company Mobile",
        callStartTime: Long = 0L,
        callEndTime: Long = 0L,
        existingSessionId: String? = null,
        preUploadedRecordingUrl: String? = null,
        recordingNoticeGiven: Boolean = false
    ): Result<CallSessionDetail> = withContext(Dispatchers.IO) {
        init(context)
        try {
            if (!audioFile.exists() || audioFile.length() < 512L) {
                return@withContext Result.failure(Exception("Audio file empty or missing"))
            }

            val effectiveNotice = recordingNoticeGiven || AuthSessionManager.isRecordingNoticeGiven(context)
            val mime = GeminiTranscriber.mimeTypeForFile(audioFile.name)
            val multipartBuilder = MultipartBody.Builder()
                .setType(MultipartBody.FORM)
                .addFormDataPart("file", audioFile.name, audioFile.asRequestBody(mime.toMediaTypeOrNull()))
                .addFormDataPart("phone", phoneNumber)
                .addFormDataPart("duration", durationSeconds.toString())
                .addFormDataPart("repName", repName)
                .addFormDataPart("recordingNoticeGiven", effectiveNotice.toString())

            if (!existingSessionId.isNullOrBlank()) multipartBuilder.addFormDataPart("sessionId", existingSessionId)
            if (callStartTime > 0L) multipartBuilder.addFormDataPart("callMadeAt", callStartTime.toString())
            if (callEndTime > 0L) multipartBuilder.addFormDataPart("callEndedAt", callEndTime.toString())

            val req = apiRequestBuilder("/api/telephony/recording")
                .post(multipartBuilder.build())
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Recording upload HTTP ${res.code}"))
            }

            val sess = json.optJSONObject("session")
            val ai = json.optJSONObject("aiDisposition")
            val rawUrl = sess?.cleanStr("recordingUrl") ?: json.cleanStr("recordingUrl")
            val resolvedUrl = resolvePlayableMediaUrl(rawUrl) ?: rawUrl

            Result.success(
                CallSessionDetail(
                    id = sess?.cleanStr("id") ?: json.cleanStr("sessionId") ?: existingSessionId ?: "",
                    sessionCode = sess?.cleanStr("sessionCode") ?: "RECORDED",
                    status = "ENDED",
                    dispatchedAt = null,
                    durationSeconds = sess?.optInt("durationSeconds", durationSeconds) ?: durationSeconds,
                    durationFormatted = sess?.cleanStr("durationFormatted") ?: "${durationSeconds}s",
                    recordingUrl = resolvedUrl,
                    outcome = sess?.cleanStr("detectedOutcome") ?: ai?.cleanStr("detectedOutcome"),
                    quickNotes = "Transcribed via ERP Gemini server",
                    transcription = GeminiTranscriber.redactSensitive(sess?.cleanStr("transcription") ?: ai?.cleanStr("transcription")),
                    aiSummary = sess?.cleanStr("aiSummary") ?: ai?.cleanStr("aiSummary"),
                    createdAt = sess?.cleanStr("createdAt") ?: ""
                )
            )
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
            val payload = JSONObject().apply {
                if (!sessionId.isNullOrBlank()) put("sessionId", sessionId)
                if (!phoneNumber.isNullOrBlank()) put("phoneNumber", phoneNumber)
                put("outcome", outcome)
                if (!quickNotes.isNullOrBlank()) put("quickNotes", quickNotes)
            }
            val req = apiRequestBuilder("/api/telephony/disposition")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Disposition HTTP ${res.code}"))
            }
            Result.success("SAVED")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 4. FULL LEAD PROFILE + MEDIA SIGNING
    // ==========================================

    fun resolvePlayableMediaUrl(rawUrl: String?): String? {
        if (rawUrl.isNullOrBlank()) return null
        val trimmed = rawUrl.trim()
        if (!trimmed.startsWith("/api/telephony/media?") && !trimmed.contains("/api/telephony/media?")) {
            return trimmed
        }
        return try {
            val pathPart = if (trimmed.startsWith("http")) {
                val idx = trimmed.indexOf("/api/telephony/media")
                trimmed.substring(idx)
            } else trimmed
            val sep = if (pathPart.contains("?")) "&" else "?"
            val req = apiRequestBuilder("$pathPart${sep}format=json").get().build()
            val res = client.newCall(req).execute()
            if (!res.isSuccessful) return trimmed
            val json = JSONObject(res.body?.string() ?: "{}")
            json.cleanStr("signedUrl") ?: trimmed
        } catch (_: Exception) {
            trimmed
        }
    }

    suspend fun fetchLeadProfile(context: Context, leadId: String): Result<FullLeadProfile> = withContext(Dispatchers.IO) {
        init(context)
        try {
            val req = apiRequestBuilder("/api/telephony/leads/${URLEncoder.encode(leadId, "UTF-8")}?signMedia=1")
                .get()
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val root = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(root.cleanStr("error") ?: "Profile fetch HTTP ${res.code}"))
            }

            val o = root.optJSONObject("lead") ?: return@withContext Result.failure(Exception("Lead missing"))
            val rawIntel = o.optJSONObject("rawIntelligence")
            val stageDates = rawIntel?.optJSONObject("leadStageDates")
            val contactedAt = stageDates?.cleanStr("contactedAt")
            val rawChannels = parseStringArray(rawIntel?.optJSONArray("contactChannels"))

            val calls = mutableListOf<CallSessionDetail>()
            val cArr = o.optJSONArray("callSessions")
            if (cArr != null) {
                for (i in 0 until cArr.length()) {
                    val c = cArr.getJSONObject(i)
                    calls.add(
                        CallSessionDetail(
                            id = c.optString("id"),
                            sessionCode = c.cleanStr("sessionCode") ?: "",
                            status = c.cleanStr("status") ?: "ENDED",
                            dispatchedAt = c.cleanStr("dispatchedAt"),
                            durationSeconds = c.optInt("durationSeconds", 0),
                            durationFormatted = c.cleanStr("durationFormatted") ?: "0s",
                            recordingUrl = c.cleanStr("recordingUrl"),
                            outcome = c.cleanStr("outcome") ?: c.cleanStr("detectedOutcome"),
                            quickNotes = c.cleanStr("quickNotes"),
                            transcription = GeminiTranscriber.redactSensitive(c.cleanStr("transcription")),
                            aiSummary = c.cleanStr("aiSummary"),
                            createdAt = c.cleanStr("createdAt") ?: ""
                        )
                    )
                }
            }

            val visits = mutableListOf<SiteVisitDetail>()
            val vArr = o.optJSONArray("siteVisits")
            if (vArr != null) {
                for (i in 0 until vArr.length()) {
                    val v = vArr.getJSONObject(i)
                    val vPhotos = mutableListOf<SitePhotoDetail>()
                    val vpArr = v.optJSONArray("photos")
                    if (vpArr != null) {
                        for (j in 0 until vpArr.length()) {
                            val ph = vpArr.getJSONObject(j)
                            vPhotos.add(
                                SitePhotoDetail(
                                    id = ph.optString("id"),
                                    url = ph.optString("url"),
                                    category = ph.cleanStr("category") ?: "SITE_PHOTO",
                                    caption = ph.cleanStr("caption"),
                                    createdAt = ph.cleanStr("createdAt") ?: ""
                                )
                            )
                        }
                    }

                    val rawProdsMaps = v.optJSONArray("productRequirements").toListOfMaps()
                    val rawMeasMaps = v.optJSONArray("measurements").toListOfMaps()
                    val normProds = LeadRules.normalizeSurveyProductsFromMaps(rawProdsMaps)
                    val normMeas = LeadRules.normalizeMeasurementsFromMaps(rawMeasMaps)

                    visits.add(
                        SiteVisitDetail(
                            id = v.optString("id"),
                            visitCode = v.cleanStr("visitCode") ?: "",
                            status = v.cleanStr("status") ?: "SCHEDULED",
                            scheduledAt = v.cleanStr("scheduledAt") ?: "",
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
                            photos = vPhotos,
                            normalizedProducts = normProds,
                            normalizedMeasurements = normMeas
                        )
                    )
                }
            }

            val photos = mutableListOf<SitePhotoDetail>()
            val aArr = o.optJSONArray("attachments")
            if (aArr != null) {
                for (i in 0 until aArr.length()) {
                    val ph = aArr.getJSONObject(i)
                    photos.add(
                        SitePhotoDetail(
                            id = ph.optString("id"),
                            url = ph.optString("url"),
                            category = ph.cleanStr("category") ?: "SITE_PHOTO",
                            caption = ph.cleanStr("caption"),
                            createdAt = ph.cleanStr("createdAt") ?: ""
                        )
                    )
                }
            }

            val outreach = mutableListOf<OutreachMessageDetail>()
            val oArr = o.optJSONArray("outreachLogs")
            if (oArr != null) {
                for (i in 0 until oArr.length()) {
                    val m = oArr.getJSONObject(i)
                    outreach.add(
                        OutreachMessageDetail(
                            id = m.optString("id"),
                            channel = m.cleanStr("channel") ?: "WHATSAPP",
                            recipientPhone = m.cleanStr("recipientPhone") ?: "",
                            messageContent = m.cleanStr("messageContent") ?: "",
                            templateType = m.cleanStr("templateType"),
                            dispatchedAt = m.cleanStr("dispatchedAt") ?: ""
                        )
                    )
                }
            }

            val assignedObj = o.optJSONObject("assignedTo")
            val convObj = o.optJSONObject("convertedEnquiry")
            val contactChanList = mutableListOf<LeadContactChannel>()
            o.cleanStr("phone")?.let { p ->
                contactChanList.add(LeadContactChannel(number = p, label = "Primary Phone", type = "MOBILE"))
            }
            o.cleanStr("whatsappPhone")?.let { wp ->
                if (wp != o.cleanStr("phone")) {
                    contactChanList.add(LeadContactChannel(number = wp, label = "WhatsApp", type = "WHATSAPP"))
                }
            }
            val officeSqFtVal = if (o.has("officeSqFt") && !o.isNull("officeSqFt")) o.optInt("officeSqFt") else null

            Result.success(
                FullLeadProfile(
                    id = o.optString("id"),
                    leadCode = o.optString("leadCode"),
                    companyName = o.optString("companyName"),
                    contactPerson = o.cleanStr("contactPerson"),
                    phone = o.cleanStr("phone"),
                    whatsappPhone = o.cleanStr("whatsappPhone"),
                    email = o.cleanStr("email"),
                    website = o.cleanStr("website"),
                    mapsUrl = o.cleanStr("mapsUrl"),
                    address = o.cleanStr("address"),
                    city = o.cleanStr("city") ?: "Ahmedabad",
                    category = o.cleanStr("category") ?: "Commercial Enterprise",
                    segment = o.cleanStr("segment"),
                    leadTier = o.cleanStr("leadTier") ?: "B",
                    qualityScore = o.optInt("qualityScore", 0),
                    status = o.cleanStr("status") ?: "NEW",
                    bossPriority = o.cleanStr("bossPriority") ?: "NORMAL",
                    isStarredByBoss = o.optBoolean("isStarredByBoss", false),
                    bossNotes = o.cleanStr("bossNotes"),
                    scaleSummary = o.cleanStr("scaleSummary"),
                    officeSqFt = officeSqFtVal?.takeIf { it > 0 },
                    businessOverview = o.cleanStr("businessOverview"),
                    icpVerdictReason = o.cleanStr("icpVerdictReason"),
                    doNotCall = o.optBoolean("doNotCall", false),
                    doNotCallReason = o.cleanStr("doNotCallReason"),
                    erasedAt = o.cleanStr("erasedAt"),
                    assignedToId = o.cleanStr("assignedToId"),
                    assignedToName = assignedObj?.cleanStr("name"),
                    convertedEnquiryId = o.cleanStr("convertedEnquiryId"),
                    convertedEnquiryNumber = convObj?.cleanStr("enquiryNumber"),
                    contactedAt = contactedAt,
                    rawContactChannels = rawChannels,
                    enrichmentLog = o.cleanStr("enrichmentLog"),
                    auditLog = parseAuditEntries(o.optJSONArray("auditLog")),
                    contactChannels = contactChanList,
                    calls = calls,
                    siteVisits = visits,
                    outreachLogs = outreach,
                    photos = photos
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 5. PRODUCTS, SITE VISITS, PHOTOS & OUTREACH
    // ==========================================

    suspend fun fetchProducts(context: Context): Result<List<DfurnProductCategory>> = withContext(Dispatchers.IO) {
        init(context)
        try {
            val req = apiRequestBuilder("/api/telephony/products").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Products fetch HTTP ${res.code}"))
            }
            val root = JSONObject(body)
            val catArr = root.optJSONArray("categories") ?: JSONArray()
            val result = mutableListOf<DfurnProductCategory>()
            for (i in 0 until catArr.length()) {
                val c = catArr.getJSONObject(i)
                val prods = mutableListOf<DfurnProductItem>()
                val pArr = c.optJSONArray("products") ?: JSONArray()
                for (j in 0 until pArr.length()) {
                    val p = pArr.getJSONObject(j)
                    val dims = p.optJSONObject("dimensions")
                    val l = dims?.optInt("l", 1200) ?: 1200
                    val b = dims?.optInt("b", 600) ?: 600
                    val h = dims?.optInt("h", 750) ?: 750
                    prods.add(
                        DfurnProductItem(
                            id = p.optString("id"),
                            code = p.optString("code"),
                            name = p.optString("name"),
                            dimensions = DfurnDimensions(l = l, b = b, h = h),
                            dimensionsFormatted = p.cleanStr("dimensionsFormatted") ?: "L $l × B $b × H $h mm",
                            unit = p.cleanStr("unit") ?: "Nos",
                            rate = p.optDouble("rate", 0.0),
                            imageUrl = p.cleanStr("imageUrl")
                        )
                    )
                }
                result.add(
                    DfurnProductCategory(
                        id = c.optString("id"),
                        name = c.optString("name"),
                        code = c.cleanStr("code") ?: "CAT",
                        products = prods
                    )
                )
            }
            LocalLeadStore.saveProductsCache(context, result)
            Result.success(result)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun checkInSiteVisit(
        visitId: String?,
        leadId: String,
        lat: Double,
        lng: Double,
        address: String? = null,
        leadMapsUrl: String? = null
    ): Result<SiteCheckInResult> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("action", "CHECK_IN")
                if (!visitId.isNullOrBlank()) put("visitId", visitId)
                put("leadId", leadId)
                put("lat", lat)
                put("lng", lng)
                if (!address.isNullOrBlank()) put("address", address)
            }
            val req = apiRequestBuilder("/api/telephony/site-visits")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            val isGeofenceBlocked403 = res.code == 403 && json.optBoolean("blocked", false)
            if (!res.isSuccessful && !isGeofenceBlocked403) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Check-in HTTP ${res.code}"))
            }
            val visitObj = json.optJSONObject("visit") ?: json.optJSONObject("siteVisit")
            val resolvedVisitId = visitObj?.cleanStr("id") ?: json.cleanStr("id") ?: visitId
            val verified = if (isGeofenceBlocked403) {
                false
            } else if (json.has("isGeofenceVerified")) {
                json.optBoolean("isGeofenceVerified", false)
            } else {
                visitObj?.optBoolean("isGeofenceVerified", false) ?: false
            }
            val blocked = isGeofenceBlocked403 || json.optBoolean("blocked", !verified)
            val dist = when {
                json.has("distanceMeters") && !json.isNull("distanceMeters") -> json.optInt("distanceMeters", 0)
                visitObj != null && visitObj.has("distanceToSiteMeters") && !visitObj.isNull("distanceToSiteMeters") ->
                    visitObj.optInt("distanceToSiteMeters", 0)
                else -> 0
            }
            Result.success(
                SiteCheckInResult(
                    visitId = resolvedVisitId,
                    isGeofenceVerified = verified,
                    blocked = blocked,
                    distanceMeters = dist
                )
            )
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
            val payload = JSONObject().apply {
                put("action", "COMPLETE")
                put("visitId", visitId)
                put("siteReadiness", siteReadiness)
                put("productRequirements", productRequirements)
                put("measurements", measurements)
                put("siteChecklist", checklist)
                put("checklist", checklist)
                put("liftAvailable", checklist.optBoolean("liftAvailable", true))
                put("loadingBayAccess", checklist.optBoolean("loadingBayAccess", true))
                put("powerReady", checklist.optBoolean("powerReady", false))
                put("floorPlanAvailable", checklist.optBoolean("floorPlanAvailable", false))
                if (!metContactName.isNullOrBlank()) put("metContactName", metContactName)
                if (!metContactRole.isNullOrBlank()) put("metContactRole", metContactRole)
                if (!metContactPhone.isNullOrBlank()) put("metContactPhone", metContactPhone)
                if (!visitNotes.isNullOrBlank()) put("visitNotes", visitNotes)
                put("nextAction", nextAction)
                if (!nextFollowUpAt.isNullOrBlank()) put("nextFollowUpAt", nextFollowUpAt)
            }
            val req = apiRequestBuilder("/api/telephony/site-visits")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Complete visit HTTP ${res.code}"))
            }
            Result.success("COMPLETED")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun uploadSitePhoto(
        photoFile: File,
        leadId: String,
        siteVisitId: String?,
        category: String = "SITE_PHOTO",
        caption: String? = null,
        agentName: String = "Field Agent"
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val multipart = MultipartBody.Builder()
                .setType(MultipartBody.FORM)
                .addFormDataPart("photo", photoFile.name, photoFile.asRequestBody("image/jpeg".toMediaTypeOrNull()))
                .addFormDataPart("leadId", leadId)
                .addFormDataPart("category", category)
                .addFormDataPart("agentName", agentName)
            if (!siteVisitId.isNullOrBlank()) multipart.addFormDataPart("siteVisitId", siteVisitId)
            if (!caption.isNullOrBlank()) multipart.addFormDataPart("caption", caption)

            val req = apiRequestBuilder("/api/telephony/site-photos")
                .post(multipart.build())
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Photo upload HTTP ${res.code}"))
            }
            val url = json.optJSONObject("attachment")?.cleanStr("url") ?: ""
            Result.success(url)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun logOutreach(
        leadId: String,
        channel: String,
        recipientPhone: String,
        messageContent: String,
        templateType: String = "CUSTOM",
        repName: String = "Field Sales Rep"
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("leadId", leadId)
                put("channel", channel)
                put("recipientPhone", recipientPhone)
                put("messageContent", messageContent)
                put("templateType", templateType)
                put("repName", repName)
            }
            val req = apiRequestBuilder("/api/telephony/message-log")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Outreach HTTP ${res.code}"))
            }
            Result.success("LOGGED")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 6. LEAD MUTATIONS, DNC, DPDP ERASURE & CONVERSION
    // ==========================================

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
            val payload = JSONObject().apply {
                put("leadId", leadId)
                put("status", newStatus)
                if (!note.isNullOrBlank()) put("note", note)
                if (!nextFollowUpAt.isNullOrBlank()) put("nextFollowUpAt", nextFollowUpAt)
                if (!contactChannel.isNullOrBlank()) put("contactChannel", contactChannel)
            }
            val req = apiRequestBuilder("/api/lead-engine/status")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Status update HTTP ${res.code}"))
            }
            Result.success(newStatus)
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
            val payload = JSONObject().apply {
                put("leadId", leadId)
                put("note", note)
            }
            val req = apiRequestBuilder("/api/lead-engine/notes")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Save note HTTP ${res.code}"))
            }
            val auditArr = json.optJSONObject("lead")?.optJSONArray("auditLog")
            Result.success(parseAuditEntries(auditArr))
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
        try {
            val payload = JSONObject().apply {
                put("id", leadId)
                if (assignedToId.isNullOrBlank()) put("assignedToId", JSONObject.NULL) else put("assignedToId", assignedToId)
            }
            val req = apiRequestBuilder("/api/lead-engine/leads")
                .patch(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Assign HTTP ${res.code}"))
            }
            Result.success("ASSIGNED")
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
        try {
            val payload = JSONObject().apply {
                put("id", leadId)
                put("isStarredByBoss", isStarredByBoss)
                put("bossPriority", bossPriority)
                put("bossNotes", bossNotes ?: "")
            }
            val req = apiRequestBuilder("/api/lead-engine/leads")
                .patch(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Priority HTTP ${res.code}"))
            }
            Result.success("UPDATED")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun deleteLead(leadId: String, userRole: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/lead-engine/leads/${URLEncoder.encode(leadId, "UTF-8")}")
                .delete()
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Delete HTTP ${res.code}"))
            }
            Result.success("DELETED")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun toggleDoNotCall(
        leadId: String,
        doNotCall: Boolean,
        reason: String? = "USER_OPT_OUT",
        changedBy: String = "Field Agent",
        userRole: String = "SALES"
    ): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("leadId", leadId)
                put("doNotCall", doNotCall)
                put("reason", reason ?: "USER_OPT_OUT")
            }
            val req = apiRequestBuilder("/api/lead-engine/toggle-dnc")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "DNC HTTP ${res.code}"))
            }
            Result.success(json.optBoolean("doNotCall", doNotCall))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun eraseLeadPii(
        leadId: String,
        reason: String = "DPDP_ERASURE",
        changedBy: String = "Admin",
        userRole: String = "SUPER_ADMIN"
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply { put("reason", reason) }
            val req = apiRequestBuilder("/api/lead-engine/leads/${URLEncoder.encode(leadId, "UTF-8")}/erase")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Erase PII HTTP ${res.code}"))
            }
            Result.success("ERASED")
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
            val payload = JSONObject().apply { put("leadId", leadId) }
            val req = apiRequestBuilder("/api/lead-engine/convert")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Convert HTTP ${res.code}"))
            }
            val enqNum = json.optJSONObject("enquiry")?.cleanStr("enquiryNumber")
                ?: json.cleanStr("enquiryNumber")
                ?: "CONVERTED"
            Result.success(enqNum)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ==========================================
    // 7. TODAY'S ACTIVITY, GPS TELEMETRY & TEAM ADMIN
    // ==========================================

    suspend fun fetchTodayActivitySummary(userId: String, employeeId: String?): Result<TodayActivitySummary> = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/lead-engine/today-activity").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Today activity HTTP ${res.code}"))
            }

            val sum = json.optJSONObject("summary") ?: JSONObject()
            val timeline = mutableListOf<TodayActivityEventItem>()

            val callsArr = json.optJSONArray("calls") ?: JSONArray()
            for (i in 0 until callsArr.length()) {
                val c = callsArr.getJSONObject(i)
                val out = LeadRules.formatCallOutcomeLabel(c.cleanStr("outcome"))
                timeline.add(
                    TodayActivityEventItem(
                        kind = "CALL",
                        title = c.cleanStr("companyName") ?: c.optString("phoneNumber"),
                        subtitle = "$out · ${c.cleanStr("durationFormatted") ?: "0s"}",
                        timestampIso = c.optString("at")
                    )
                )
            }

            val textsArr = json.optJSONArray("texts") ?: JSONArray()
            for (i in 0 until textsArr.length()) {
                val t = textsArr.getJSONObject(i)
                timeline.add(
                    TodayActivityEventItem(
                        kind = "TEXT",
                        title = t.cleanStr("companyName") ?: "Lead Prospect",
                        subtitle = "${t.cleanStr("channel") ?: "WHATSAPP"} · ${t.cleanStr("recipientPhone") ?: ""}",
                        timestampIso = t.optString("at")
                    )
                )
            }

            val visitsArr = json.optJSONArray("visits") ?: JSONArray()
            for (i in 0 until visitsArr.length()) {
                val v = visitsArr.getJSONObject(i)
                timeline.add(
                    TodayActivityEventItem(
                        kind = "VISIT",
                        title = v.cleanStr("companyName") ?: "Site Visit",
                        subtitle = "${v.cleanStr("visitCode") ?: ""} (${v.cleanStr("status") ?: ""})",
                        timestampIso = v.optString("at")
                    )
                )
            }

            Result.success(
                TodayActivitySummary(
                    callsCount = sum.optInt("callsCount", 0),
                    textsCount = sum.optInt("textsCount", 0),
                    visitsCount = sum.optInt("visitsCount", 0),
                    touchedLeadsCount = sum.optInt("touchedLeadsCount", 0),
                    followUpsDueCount = sum.optInt("followUpsDueCount", 0),
                    assignedCount = sum.optInt("assignedCount", 0),
                    totalTalkSeconds = sum.optInt("totalTalkSeconds", 0),
                    timeline = timeline.sortedByDescending { it.timestampIso }
                )
            )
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
    ): Result<Boolean> = withContext(Dispatchers.IO) {
        val ctx = appContext ?: return@withContext Result.success(false)
        if (!AuthSessionManager.isOnDuty(ctx)) {
            return@withContext Result.success(false)
        }
        try {
            val payload = JSONObject().apply {
                put("lat", lat)
                put("lng", lng)
                if (accuracyMeters != null) put("accuracyMeters", accuracyMeters)
                if (speedMps != null) put("speedMps", speedMps)
                if (batteryPct != null) put("batteryPct", batteryPct)
                put("isMoving", isMoving)
            }
            val req = apiRequestBuilder("/api/telephony/location")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            res.close()
            Result.success(res.isSuccessful)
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
    ) = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("eventType", eventType)
                put("description", description)
                if (!leadId.isNullOrBlank()) put("leadId", leadId)
                if (!leadName.isNullOrBlank()) put("leadName", leadName)
                if (lat != null && lng != null) {
                    put("lat", lat)
                    put("lng", lng)
                }
            }
            val req = apiRequestBuilder("/api/telephony/activity")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            client.newCall(req).execute().close()
        } catch (e: Exception) {
            Log.w(TAG, "insertActivityLog warning: ${e.message}")
        }
    }

    suspend fun fetchLeadManagers(): Result<List<LeadManagerSummary>> = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/telephony/managers").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Managers HTTP ${res.code}"))
            }
            val arr = JSONObject(body).optJSONArray("managers") ?: JSONArray()
            val list = mutableListOf<LeadManagerSummary>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                list.add(
                    LeadManagerSummary(
                        employeeId = o.optString("employeeId"),
                        employeeCode = o.cleanStr("employeeCode") ?: "",
                        name = o.cleanStr("name") ?: "Lead Manager",
                        designation = o.cleanStr("designation") ?: "Sales",
                        phone = o.cleanStr("phone") ?: "",
                        assignedCategories = parseStringArray(o.optJSONArray("assignedCategories")),
                        isOnDuty = o.optBoolean("isOnDuty", false),
                        dutyStartedAt = o.cleanStr("dutyStartedAt"),
                        dutyEndedAt = o.cleanStr("dutyEndedAt"),
                        lastDutyDurationMins = if (o.has("lastDutyDurationMins") && !o.isNull("lastDutyDurationMins")) o.optInt("lastDutyDurationMins") else null,
                        lastActiveAt = o.cleanStr("lastActiveAt"),
                        lastKnownLat = if (o.has("lastKnownLat") && !o.isNull("lastKnownLat")) o.optDouble("lastKnownLat") else null,
                        lastKnownLng = if (o.has("lastKnownLng") && !o.isNull("lastKnownLng")) o.optDouble("lastKnownLng") else null
                    )
                )
            }
            Result.success(list)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun createSalesManagerAccount(
        fullName: String,
        username: String,
        password: String,
        phone: String,
        designation: String = "Lead Manager",
        role: String = "SALES",
        categories: List<String> = emptyList()
    ): Result<LeadManagerSummary> = withContext(Dispatchers.IO) {
        try {
            val catJson = JSONArray()
            categories.forEach { catJson.put(it) }
            val payload = JSONObject().apply {
                put("action", "create")
                put("fullName", fullName)
                put("username", username)
                put("password", password)
                put("phone", phone)
                put("designation", designation)
                put("role", role)
                put("categories", catJson)
            }
            val req = apiRequestBuilder("/api/telephony/managers")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Create manager HTTP ${res.code}"))
            }
            val o = json.optJSONObject("manager") ?: JSONObject()
            Result.success(
                LeadManagerSummary(
                    employeeId = o.optString("employeeId"),
                    employeeCode = o.cleanStr("employeeCode") ?: "",
                    name = o.cleanStr("name") ?: fullName,
                    designation = o.cleanStr("designation") ?: designation,
                    phone = o.cleanStr("phone") ?: phone,
                    assignedCategories = categories,
                    isOnDuty = false
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun removeSalesManagerAccount(employeeId: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/telephony/managers?employeeId=${URLEncoder.encode(employeeId, "UTF-8")}")
                .delete()
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Remove HTTP ${res.code}"))
            }
            Result.success("REMOVED")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchLeadBatches(): Result<List<LeadBatchSummary>> = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/telephony/batches").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Batches HTTP ${res.code}"))
            }
            val arr = JSONObject(body).optJSONArray("batches") ?: JSONArray()
            val list = mutableListOf<LeadBatchSummary>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                list.add(
                    LeadBatchSummary(
                        id = o.optString("id"),
                        query = "${o.cleanStr("zone") ?: ""} · ${o.cleanStr("category") ?: ""}",
                        category = o.cleanStr("category") ?: "",
                        zone = o.cleanStr("zone") ?: "",
                        commercialCount = o.optInt("commercialCount", 0),
                        assignedToId = o.cleanStr("assignedToId"),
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
            val path = if (!employeeId.isNullOrBlank()) {
                "/api/telephony/activity?employeeId=${URLEncoder.encode(employeeId, "UTF-8")}"
            } else {
                "/api/telephony/activity"
            }
            val req = apiRequestBuilder(path).get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception("Activity HTTP ${res.code}"))
            }
            val arr = JSONObject(body).optJSONArray("events") ?: JSONArray()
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
            val catJson = JSONArray()
            categories.forEach { catJson.put(it) }
            val payload = JSONObject().apply {
                put("action", "assign")
                put("employeeId", employeeId)
                if (!batchId.isNullOrBlank()) put("batchId", batchId)
                put("categories", catJson)
            }
            val req = apiRequestBuilder("/api/telephony/managers")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Assign HTTP ${res.code}"))
            }
            Result.success("ASSIGNED")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchTeamMetrics(): Result<TeamCallingMetrics> = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/telephony/team-metrics").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Team metrics HTTP ${res.code}"))
            }
            Result.success(
                TeamCallingMetrics(
                    totalCalls = json.optInt("totalCalls", 0),
                    connectedCalls = json.optInt("connectedCalls", 0),
                    totalTalkSeconds = json.optInt("totalTalkSeconds", 0),
                    transcriptsCount = json.optInt("transcriptsCount", 0)
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchAppVersion(): Result<AppVersionInfo> = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/telephony/app-version").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "Version HTTP ${res.code}"))
            }
            Result.success(
                AppVersionInfo(
                    latestVersionCode = json.optInt("latestVersionCode", BuildConfig.VERSION_CODE),
                    latestVersionName = json.cleanStr("latestVersionName") ?: BuildConfig.VERSION_NAME,
                    minSupportedVersionCode = json.optInt("minSupportedVersionCode", 1),
                    downloadPath = json.cleanStr("downloadPath") ?: "/download-app",
                    releaseNotes = json.cleanStr("releaseNotes") ?: ""
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun registerDeviceToken(token: String, appVersion: String?): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("token", token)
                put("platform", "ANDROID")
                if (!appVersion.isNullOrBlank()) put("appVersion", appVersion)
            }
            val req = apiRequestBuilder("/api/telephony/device-token")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val ok = res.isSuccessful
            res.close()
            Result.success(ok)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun unregisterDeviceToken(token: String?): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val q = if (!token.isNullOrBlank()) "?token=${URLEncoder.encode(token, "UTF-8")}" else ""
            val req = apiRequestBuilder("/api/telephony/device-token$q").delete().build()
            val res = client.newCall(req).execute()
            val ok = res.isSuccessful
            res.close()
            Result.success(ok)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchAdminNotificationSettings(): Result<AdminNotificationSettings> = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/telephony/notification-settings").get().build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "HTTP ${res.code}"))
            }
            val s = json.optJSONObject("settings") ?: json
            Result.success(
                AdminNotificationSettings(
                    noteReviewEnabled = s.optBoolean("noteReviewEnabled", true),
                    leadConvertedEnabled = s.optBoolean("leadConvertedEnabled", true),
                    siteVisitCompletedEnabled = s.optBoolean("siteVisitCompletedEnabled", true),
                    aiLeadsVerifiedEnabled = s.optBoolean("aiLeadsVerifiedEnabled", true),
                    dailyDigestEnabled = s.optBoolean("dailyDigestEnabled", true),
                    dailyDigestTime = s.cleanStr("dailyDigestTime") ?: "18:15",
                    lastDigestSentDate = s.cleanStr("lastDigestSentDate")
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun updateAdminNotificationSettings(settings: AdminNotificationSettings): Result<AdminNotificationSettings> =
        withContext(Dispatchers.IO) {
            try {
                val payload = JSONObject().apply {
                    put("noteReviewEnabled", settings.noteReviewEnabled)
                    put("leadConvertedEnabled", settings.leadConvertedEnabled)
                    put("siteVisitCompletedEnabled", settings.siteVisitCompletedEnabled)
                    put("aiLeadsVerifiedEnabled", settings.aiLeadsVerifiedEnabled)
                    put("dailyDigestEnabled", settings.dailyDigestEnabled)
                    put("dailyDigestTime", settings.dailyDigestTime)
                }
                val req = apiRequestBuilder("/api/telephony/notification-settings")
                    .patch(payload.toString().toRequestBody("application/json".toMediaType()))
                    .build()
                val res = client.newCall(req).execute()
                val body = res.body?.string() ?: "{}"
                val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
                if (!res.isSuccessful) {
                    return@withContext Result.failure(Exception(json.cleanStr("error") ?: "HTTP ${res.code}"))
                }
                val s = json.optJSONObject("settings") ?: json
                Result.success(
                    AdminNotificationSettings(
                        noteReviewEnabled = s.optBoolean("noteReviewEnabled", true),
                        leadConvertedEnabled = s.optBoolean("leadConvertedEnabled", true),
                        siteVisitCompletedEnabled = s.optBoolean("siteVisitCompletedEnabled", true),
                        aiLeadsVerifiedEnabled = s.optBoolean("aiLeadsVerifiedEnabled", true),
                        dailyDigestEnabled = s.optBoolean("dailyDigestEnabled", true),
                        dailyDigestTime = s.cleanStr("dailyDigestTime") ?: "18:15",
                        lastDigestSentDate = s.cleanStr("lastDigestSentDate")
                    )
                )
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    suspend fun previewDailyDigest(): Result<DailyDigestPreview> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply { put("preview", true) }
            val req = apiRequestBuilder("/api/telephony/daily-digest")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "HTTP ${res.code}"))
            }
            Result.success(
                DailyDigestPreview(
                    dateStr = json.cleanStr("dateStr") ?: "",
                    callsCount = json.optInt("callsCount", 0),
                    connectedCount = json.optInt("connectedCount", 0),
                    visitsCompletedCount = json.optInt("visitsCompletedCount", 0),
                    conversionsCount = json.optInt("conversionsCount", 0),
                    pendingAiCount = json.optInt("pendingAiCount", 0),
                    summary = json.cleanStr("summary") ?: ""
                )
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun triggerDailyDigestNow(): Result<String> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply { put("force", true) }
            val req = apiRequestBuilder("/api/telephony/daily-digest")
                .post(payload.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val res = client.newCall(req).execute()
            val body = res.body?.string() ?: "{}"
            val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
            if (!res.isSuccessful) {
                return@withContext Result.failure(Exception(json.cleanStr("error") ?: "HTTP ${res.code}"))
            }
            Result.success(json.cleanStr("summary") ?: "Daily digest dispatched.")
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
