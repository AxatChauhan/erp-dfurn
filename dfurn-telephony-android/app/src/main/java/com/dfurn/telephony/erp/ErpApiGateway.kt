package com.dfurn.telephony.erp

import com.dfurn.telephony.SupabaseCloudClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit

object ErpApiGateway {
    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    private fun buildUrl(pathOrUrl: String): String {
        val clean = pathOrUrl.trim()
        if (clean.startsWith("http://") || clean.startsWith("https://")) return clean
        val normalized = if (clean.startsWith("/")) clean else "/$clean"
        return "${SupabaseCloudClient.sharedBaseUrl()}$normalized"
    }

    private fun newRequest(pathOrUrl: String): Request.Builder {
        val url = buildUrl(pathOrUrl)
        val builder = Request.Builder().url(url)
        val parsed = url.toHttpUrlOrNull()
        val token = SupabaseCloudClient.sharedToken()
        if (!token.isNullOrBlank() && parsed != null && SupabaseCloudClient.sharedIsSameOrigin(parsed)) {
            builder.addHeader("Authorization", "Bearer $token")
        }
        return builder
    }

    private fun parseErrorMessage(code: Int, raw: String): String {
        return try {
            val obj = JSONObject(raw)
            obj.optString("error").takeIf { it.isNotBlank() && it != "null" }
                ?: obj.optString("message").takeIf { it.isNotBlank() && it != "null" }
                ?: "Request failed (HTTP $code)"
        } catch (_: Exception) {
            if (raw.isNotBlank() && raw.length < 180) raw else "Request failed (HTTP $code)"
        }
    }

    suspend fun getJson(path: String): Result<JSONObject> = withContext(Dispatchers.IO) {
        try {
            val req = newRequest(path).get().build()
            SupabaseCloudClient.sharedOkHttpClient().newCall(req).execute().use { res ->
                val body = res.body?.string() ?: "{}"
                if (!res.isSuccessful) {
                    return@withContext Result.failure(Exception(parseErrorMessage(res.code, body)))
                }
                val trimmed = body.trim()
                val obj = if (trimmed.startsWith("[")) {
                    JSONObject().put("items", JSONArray(trimmed))
                } else {
                    JSONObject(trimmed.ifBlank { "{}" })
                }
                Result.success(obj)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getJsonArray(path: String): Result<JSONArray> = withContext(Dispatchers.IO) {
        try {
            val req = newRequest(path).get().build()
            SupabaseCloudClient.sharedOkHttpClient().newCall(req).execute().use { res ->
                val body = res.body?.string() ?: "[]"
                if (!res.isSuccessful) {
                    return@withContext Result.failure(Exception(parseErrorMessage(res.code, body)))
                }
                val trimmed = body.trim()
                val arr = when {
                    trimmed.startsWith("[") -> JSONArray(trimmed)
                    trimmed.startsWith("{") -> {
                        val obj = JSONObject(trimmed)
                        obj.optJSONArray("items")
                            ?: obj.optJSONArray("rows")
                            ?: obj.optJSONArray("users")
                            ?: JSONArray()
                    }
                    else -> JSONArray()
                }
                Result.success(arr)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun postJson(path: String, payload: JSONObject): Result<JSONObject> =
        mutateJson("POST", path, payload)

    suspend fun putJson(path: String, payload: JSONObject): Result<JSONObject> =
        mutateJson("PUT", path, payload)

    suspend fun patchJson(path: String, payload: JSONObject): Result<JSONObject> =
        mutateJson("PATCH", path, payload)

    suspend fun deleteJson(path: String, payload: JSONObject? = null): Result<JSONObject> =
        mutateJson("DELETE", path, payload)

    private suspend fun mutateJson(
        method: String,
        path: String,
        payload: JSONObject?
    ): Result<JSONObject> = withContext(Dispatchers.IO) {
        try {
            val bodyStr = (payload ?: JSONObject()).toString()
            val reqBody = bodyStr.toRequestBody(jsonMedia)
            val builder = newRequest(path)
            when (method) {
                "POST" -> builder.post(reqBody)
                "PUT" -> builder.put(reqBody)
                "PATCH" -> builder.patch(reqBody)
                "DELETE" -> if (payload != null) builder.delete(reqBody) else builder.delete()
                else -> builder.method(method, reqBody)
            }
            SupabaseCloudClient.sharedOkHttpClient().newCall(builder.build()).execute().use { res ->
                val raw = res.body?.string() ?: "{}"
                if (!res.isSuccessful) {
                    return@withContext Result.failure(Exception(parseErrorMessage(res.code, raw)))
                }
                val trimmed = raw.trim()
                val obj = if (trimmed.startsWith("{")) JSONObject(trimmed) else JSONObject().put("raw", trimmed)
                Result.success(obj)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun uploadMultipartFile(
        path: String,
        fieldName: String,
        file: File,
        mimeType: String = "image/jpeg",
        extraFields: Map<String, String> = emptyMap()
    ): Result<JSONObject> = withContext(Dispatchers.IO) {
        try {
            val multipartBuilder = MultipartBody.Builder().setType(MultipartBody.FORM)
            extraFields.forEach { (k, v) -> multipartBuilder.addFormDataPart(k, v) }
            multipartBuilder.addFormDataPart(
                fieldName,
                file.name,
                file.asRequestBody(mimeType.toMediaTypeOrNull())
            )
            val req = newRequest(path).post(multipartBuilder.build()).build()
            val uploadClient = SupabaseCloudClient.sharedOkHttpClient().newBuilder()
                .callTimeout(90, TimeUnit.SECONDS)
                .build()
            uploadClient.newCall(req).execute().use { res ->
                val raw = res.body?.string() ?: "{}"
                if (!res.isSuccessful) {
                    return@withContext Result.failure(Exception(parseErrorMessage(res.code, raw)))
                }
                val trimmed = raw.trim()
                val obj = if (trimmed.startsWith("{")) JSONObject(trimmed) else JSONObject().put("ok", true)
                Result.success(obj)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun downloadBinary(urlOrPath: String, destFile: File): Result<File> = withContext(Dispatchers.IO) {
        var tmpFile: File? = null
        try {
            val req = newRequest(urlOrPath).get().build()
            val dlClient = SupabaseCloudClient.sharedOkHttpClient().newBuilder()
                .callTimeout(120, TimeUnit.SECONDS)
                .build()
            dlClient.newCall(req).execute().use { res ->
                if (!res.isSuccessful) {
                    val errRaw = res.body?.string() ?: ""
                    return@withContext Result.failure(Exception(parseErrorMessage(res.code, errRaw)))
                }
                val body = res.body ?: return@withContext Result.failure(Exception("Empty download response"))
                destFile.parentFile?.mkdirs()
                val tmp = File(destFile.parentFile, "${destFile.name}.tmp")
                tmpFile = tmp
                body.byteStream().use { input ->
                    tmp.outputStream().use { output -> input.copyTo(output) }
                }
                if (!tmp.renameTo(destFile)) {
                    tmp.copyTo(destFile, overwrite = true)
                    tmp.delete()
                }
                Result.success(destFile)
            }
        } catch (e: CancellationException) {
            tmpFile?.delete()
            throw e
        } catch (e: Exception) {
            tmpFile?.delete()
            Result.failure(e)
        }
    }
}
