package com.dfurn.app

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONObject

data class LoggedInUserSession(
    val userId: String,
    val name: String,
    val username: String,
    val role: String,
    val employeeId: String?,
    val permissions: Map<String, Boolean> = emptyMap(),
    val authToken: String = ""
) {
    fun hasPermission(key: String): Boolean = permissions[key] == true

    val canUseMobileApp: Boolean
        get() = role.equals("SUPER_ADMIN", ignoreCase = true) || hasPermission("mobileApp.view")
}

object AuthSessionManager {
    private const val LEGACY_PREFS_NAME = "dfurn_auth_session"
    private const val ENCRYPTED_PREFS_NAME = "dfurn_auth_session_secure"
    private const val KEY_USER_ID = "user_id"
    private const val KEY_NAME = "user_name"
    private const val KEY_USERNAME = "username"
    private const val KEY_ROLE = "user_role"
    private const val KEY_EMP_ID = "employee_id"
    private const val KEY_PERMISSIONS = "permissions_json"
    private const val KEY_AUTH_TOKEN = "auth_token"

    @Volatile
    private var cachedSecurePrefs: SharedPreferences? = null

    private fun prefs(context: Context): SharedPreferences {
        cachedSecurePrefs?.let { return it }
        synchronized(this) {
            cachedSecurePrefs?.let { return it }
            val appCtx = context.applicationContext
            val resolved = try {
                val masterKey = MasterKey.Builder(appCtx)
                    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                    .build()
                val secure = EncryptedSharedPreferences.create(
                    appCtx,
                    ENCRYPTED_PREFS_NAME,
                    masterKey,
                    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
                )
                // One-time migration from legacy plaintext prefs
                val legacy = appCtx.getSharedPreferences(LEGACY_PREFS_NAME, Context.MODE_PRIVATE)
                if (legacy.all.isNotEmpty() && secure.getString(KEY_USER_ID, null).isNullOrBlank()) {
                    val editor = secure.edit()
                    legacy.all.forEach { (k, v) ->
                        when (v) {
                            is String -> editor.putString(k, v)
                            is Boolean -> editor.putBoolean(k, v)
                            is Int -> editor.putInt(k, v)
                            is Long -> editor.putLong(k, v)
                        }
                    }
                    editor.apply()
                    legacy.edit().clear().apply()
                }
                secure
            } catch (e: Exception) {
                CrashReporter.recordNonFatal("encrypted_prefs_fallback", e)
                appCtx.getSharedPreferences(LEGACY_PREFS_NAME, Context.MODE_PRIVATE)
            }
            cachedSecurePrefs = resolved
            return resolved
        }
    }

    fun saveSession(context: Context, session: LoggedInUserSession) {
        val permJson = JSONObject()
        session.permissions.forEach { (k, v) -> permJson.put(k, v) }

        val editor = prefs(context)
            .edit()
            .putString(KEY_USER_ID, session.userId)
            .putString(KEY_NAME, session.name)
            .putString(KEY_USERNAME, session.username)
            .putString(KEY_ROLE, session.role)
            .putString(KEY_EMP_ID, session.employeeId ?: "")
            .putString(KEY_PERMISSIONS, permJson.toString())

        if (session.authToken.isNotBlank()) {
            editor.putString(KEY_AUTH_TOKEN, session.authToken)
        }
        editor.apply()
    }

    fun getSession(context: Context): LoggedInUserSession? {
        val store = prefs(context)
        val userId = store.getString(KEY_USER_ID, null) ?: return null
        if (userId.isBlank()) return null

        val token = store.getString(KEY_AUTH_TOKEN, "")?.trim() ?: ""
        if (token.isBlank()) return null

        val permMap = mutableMapOf<String, Boolean>()
        try {
            val permRaw = store.getString(KEY_PERMISSIONS, "{}") ?: "{}"
            val obj = JSONObject(permRaw)
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                permMap[k] = obj.optBoolean(k, false)
            }
        } catch (_: Exception) {}

        val role = store.getString(KEY_ROLE, "SALES") ?: "SALES"
        val empId = store.getString(KEY_EMP_ID, "")?.takeIf { it.isNotBlank() }

        return LoggedInUserSession(
            userId = userId,
            name = store.getString(KEY_NAME, "Team Member") ?: "Team Member",
            username = store.getString(KEY_USERNAME, "") ?: "",
            role = role,
            employeeId = empId,
            permissions = permMap,
            authToken = token
        )
    }

    fun getAuthToken(context: Context): String? {
        return prefs(context)
            .getString(KEY_AUTH_TOKEN, null)
            ?.trim()
            ?.takeIf { it.isNotBlank() }
    }

    fun clearSession(context: Context) {
        prefs(context).edit().clear().apply()
        context.applicationContext
            .getSharedPreferences(LEGACY_PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .clear()
            .apply()
    }
}
