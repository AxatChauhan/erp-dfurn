package com.dfurn.app

import android.content.Context
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.ConnectionPool
import okhttp3.Dispatcher
import okhttp3.Dns
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.logging.HttpLoggingInterceptor
import org.json.JSONObject
import java.io.File
import java.net.Inet4Address
import java.net.InetAddress
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

/**
 * Zero-Secret Mobile ERP Client.
 * Communicates strictly with the hosted ERP HTTPS endpoints (/api/...)
 * using per-user signed Bearer session tokens.
 */
object ErpApiClient {
    private val JSON_MEDIA_TYPE = "application/json".toMediaType()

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

    // Prefer IPv4 addresses ahead of IPv6 to avoid carrier dual-stack stalls on first connect
    private val ipv4PreferredDns = object : Dns {
        override fun lookup(hostname: String): List<InetAddress> {
            val all = Dns.SYSTEM.lookup(hostname)
            if (all.size <= 1) return all
            val v4 = all.filterIsInstance<Inet4Address>()
            val v6 = all.filter { it !is Inet4Address }
            return if (v4.isNotEmpty()) v4 + v6 else all
        }
    }

    private val client: OkHttpClient by lazy {
        val dispatcher = Dispatcher().apply {
            maxRequests = 16
            maxRequestsPerHost = 8
        }
        val builder = OkHttpClient.Builder()
            .dns(ipv4PreferredDns)
            .dispatcher(dispatcher)
            .connectionPool(ConnectionPool(6, 5, TimeUnit.MINUTES))
            .retryOnConnectionFailure(true)
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(35, TimeUnit.SECONDS)
            .writeTimeout(35, TimeUnit.SECONDS)
            .callTimeout(45, TimeUnit.SECONDS)
            .addInterceptor { chain ->
                val req = chain.request()
                val res = chain.proceed(req)
                val path = req.url.encodedPath
                if (res.code == 401 &&
                    isSameErpOrigin(req.url) &&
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

    private fun erpBaseUrl(): String = (baseUrlOverride ?: BuildConfig.ERP_BASE_URL).trimEnd('/')

    private fun isSameErpOrigin(url: HttpUrl): Boolean {
        val baseHttpUrl = erpBaseUrl().toHttpUrlOrNull() ?: return false
        return url.scheme == baseHttpUrl.scheme &&
            url.host == baseHttpUrl.host &&
            url.port == baseHttpUrl.port
    }

    private fun currentToken(): String? {
        tokenOverride?.let { return it.takeIf { value -> value.isNotBlank() } }
        val ctx = appContext ?: return null
        return AuthSessionManager.getAuthToken(ctx)
    }

    private fun apiRequestBuilder(path: String): Request.Builder {
        val cleanPath = if (path.startsWith("/")) path else "/$path"
        val builder = Request.Builder().url("${erpBaseUrl()}$cleanPath")
        currentToken()?.let { token ->
            builder.addHeader("Authorization", "Bearer $token")
        }
        return builder
    }

    private fun JSONObject.cleanStr(key: String): String? {
        if (!has(key) || isNull(key)) return null
        val v = optString(key, "").trim()
        return if (v.isBlank() || v.equals("null", ignoreCase = true)) null else v
    }

    private fun parsePermissions(obj: JSONObject?): Map<String, Boolean> {
        if (obj == null) return emptyMap()
        val map = mutableMapOf<String, Boolean>()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            if (!obj.isNull(k)) {
                map[k] = obj.optBoolean(k, false)
            }
        }
        return map
    }

    private fun parseUserSession(userObj: JSONObject, fallbackUsername: String, token: String): Result<LoggedInUserSession> {
        val userId = userObj.cleanStr("id") ?: ""
        if (userId.isBlank()) {
            return Result.failure(Exception("Server did not return a user ID"))
        }
        return Result.success(
            LoggedInUserSession(
                userId = userId,
                name = userObj.cleanStr("name") ?: fallbackUsername,
                username = userObj.cleanStr("username") ?: fallbackUsername,
                role = userObj.cleanStr("role") ?: "SALES",
                employeeId = userObj.cleanStr("employeeId"),
                permissions = parsePermissions(userObj.optJSONObject("permissions")),
                authToken = token
            )
        )
    }

    suspend fun authenticateUser(username: String, password: String): Result<LoggedInUserSession> =
        withContext(Dispatchers.IO) {
            try {
                val payload = JSONObject().apply {
                    put("username", username)
                    put("password", password)
                }
                val req = Request.Builder()
                    .url("${erpBaseUrl()}/api/auth/login")
                    .post(payload.toString().toRequestBody(JSON_MEDIA_TYPE))
                    .build()

                client.newCall(req).execute().use { res ->
                    val body = res.body?.string() ?: "{}"
                    val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
                    if (!res.isSuccessful) {
                        val msg = json.cleanStr("error") ?: "Sign in failed (HTTP ${res.code})"
                        return@withContext Result.failure(Exception(msg))
                    }
                    val token = json.cleanStr("token") ?: ""
                    if (token.isBlank()) {
                        return@withContext Result.failure(Exception("Server did not return a session token"))
                    }
                    parseUserSession(json, username, token)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    suspend fun fetchMe(): Result<LoggedInUserSession> = withContext(Dispatchers.IO) {
        try {
            val token = currentToken()
                ?: return@withContext Result.failure(Exception("Not signed in"))

            val req = apiRequestBuilder("/api/auth/me").get().build()
            client.newCall(req).execute().use { res ->
                val body = res.body?.string() ?: "{}"
                val json = try { JSONObject(body) } catch (_: Exception) { JSONObject() }
                if (!res.isSuccessful) {
                    val msg = json.cleanStr("error") ?: "Session check failed (HTTP ${res.code})"
                    return@withContext Result.failure(Exception(msg))
                }
                val userObj = json.optJSONObject("user")
                    ?: return@withContext Result.failure(Exception("Missing user profile"))
                parseUserSession(userObj, "", token)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun logout() = withContext(Dispatchers.IO) {
        try {
            val req = apiRequestBuilder("/api/auth/logout")
                .post("{}".toRequestBody(JSON_MEDIA_TYPE))
                .build()
            client.newCall(req).execute().close()
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {}
    }

    suspend fun registerDeviceToken(token: String, appVersion: String): Boolean =
        withContext(Dispatchers.IO) {
            if (token.isBlank()) return@withContext false
            try {
                val payload = JSONObject().apply {
                    put("token", token)
                    put("platform", "ANDROID")
                    if (appVersion.isNotBlank()) put("appVersion", appVersion)
                }
                val req = apiRequestBuilder("/api/mobile/device-token")
                    .post(payload.toString().toRequestBody(JSON_MEDIA_TYPE))
                    .build()
                client.newCall(req).execute().use { res ->
                    res.isSuccessful
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                CrashReporter.recordNonFatal("device_token_register", e)
                false
            }
        }

    suspend fun unregisterDeviceToken(token: String? = null) = withContext(Dispatchers.IO) {
        try {
            val query = if (!token.isNullOrBlank()) {
                "?token=${URLEncoder.encode(token, "UTF-8")}"
            } else {
                ""
            }
            val req = apiRequestBuilder("/api/mobile/device-token$query")
                .delete()
                .build()
            client.newCall(req).execute().close()
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {}
    }

    suspend fun downloadProtectedFile(url: String, destFile: File): Result<File> =
        withContext(Dispatchers.IO) {
            try {
                val resolvedUrl = when {
                    url.startsWith("http://") || url.startsWith("https://") -> url
                    url.startsWith("/") -> "${erpBaseUrl()}$url"
                    else -> "${erpBaseUrl()}/$url"
                }
                val targetHttpUrl = resolvedUrl.toHttpUrlOrNull()
                    ?: return@withContext Result.failure(Exception("Invalid download URL"))

                val reqBuilder = Request.Builder().url(targetHttpUrl).get()
                if (isSameErpOrigin(targetHttpUrl)) {
                    currentToken()?.let { token ->
                        reqBuilder.addHeader("Authorization", "Bearer $token")
                    }
                }

                client.newCall(reqBuilder.build()).execute().use { res ->
                    if (!res.isSuccessful) {
                        return@withContext Result.failure(Exception("Download failed (HTTP ${res.code})"))
                    }
                    val body = res.body
                        ?: return@withContext Result.failure(Exception("Empty file response"))
                    destFile.parentFile?.mkdirs()
                    val tempFile = File(destFile.parentFile, "${destFile.name}.tmp")
                    try {
                        body.byteStream().use { input ->
                            tempFile.outputStream().use { output ->
                                input.copyTo(output)
                            }
                        }
                        if (destFile.exists()) destFile.delete()
                        if (!tempFile.renameTo(destFile)) {
                            tempFile.copyTo(destFile, overwrite = true)
                            tempFile.delete()
                        }
                        Result.success(destFile)
                    } catch (ce: CancellationException) {
                        if (tempFile.exists()) tempFile.delete()
                        throw ce
                    } catch (io: Exception) {
                        if (tempFile.exists()) tempFile.delete()
                        Result.failure(io)
                    }
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Result.failure(e)
            }
        }
}
