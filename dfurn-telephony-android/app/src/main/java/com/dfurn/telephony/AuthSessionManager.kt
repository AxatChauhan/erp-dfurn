package com.dfurn.telephony

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

data class LoggedInUserSession(
    val userId: String,
    val name: String,
    val username: String,
    val role: String,
    val employeeId: String?,
    val assignedCategories: List<String>,
    val permissions: Map<String, Boolean> = emptyMap(),
    val authToken: String = ""
) {
    private val effectivePermissions: Map<String, Boolean>
        get() = if (permissions.isNotEmpty()) permissions else LeadRules.defaultRolePermissions(role)

    fun hasPermission(key: String): Boolean {
        if (role.equals("SUPER_ADMIN", ignoreCase = true)) return true
        return effectivePermissions[key] == true
    }

    fun canAny(vararg keys: String): Boolean {
        if (role.equals("SUPER_ADMIN", ignoreCase = true)) return true
        return keys.any { effectivePermissions[it] == true }
    }

    val canUseMobileApp: Boolean
        get() = role.equals("SUPER_ADMIN", ignoreCase = true) || hasPermission("mobileApp.view")

    val isAdmin: Boolean
        get() = LeadRules.isManagerOrAdminRole(role)

    val isAnalyst: Boolean
        get() = LeadRules.isLeadAnalystRole(role)

    val canViewTelemetryAndRecordings: Boolean
        get() = hasPermission("leads.teamActivity") || LeadRules.canViewTeamTelemetry(role)

    val canViewTodayActivity: Boolean
        get() = hasPermission("leads.todayActivity") || hasPermission("leads.teamActivity") || isAdmin

    val canEditLeads: Boolean
        get() = hasPermission("leads.edit") || isAdmin

    val canAddManualLead: Boolean
        get() = hasPermission("leads.addManual") || isAdmin

    val canConvertLeads: Boolean
        get() = hasPermission("leads.convert")

    val canDeleteLeads: Boolean
        get() = hasPermission("leads.delete")

    val canManagePriority: Boolean
        get() = hasPermission("leads.managePriority")
}

object AuthSessionManager {
    private const val PREFS_NAME = "dfurn_auth_session"
    private const val ENCRYPTED_PREFS_NAME = "dfurn_auth_session_secure"
    private const val KEY_USER_ID = "user_id"
    private const val KEY_NAME = "user_name"
    private const val KEY_USERNAME = "username"
    private const val KEY_ROLE = "user_role"
    private const val KEY_EMP_ID = "employee_id"
    private const val KEY_CATEGORIES = "assigned_categories"
    private const val KEY_PERMISSIONS = "permissions_json"
    private const val KEY_AUTH_TOKEN = "auth_token"
    private const val KEY_ON_DUTY = "is_on_duty"
    private const val KEY_DUTY_STARTED_AT = "duty_started_at"
    private const val KEY_DUTY_ENDED_AT = "duty_ended_at"
    private const val KEY_LAST_FRESH_LOGIN_MS = "last_fresh_login_ms"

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
                val legacy = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                if (legacy.all.isNotEmpty() && secure.getString(KEY_USER_ID, null).isNullOrBlank()) {
                    val ed = secure.edit()
                    legacy.all.forEach { (k, v) ->
                        when (v) {
                            is String -> ed.putString(k, v)
                            is Boolean -> ed.putBoolean(k, v)
                            is Int -> ed.putInt(k, v)
                            is Long -> ed.putLong(k, v)
                        }
                    }
                    ed.apply()
                    legacy.edit().clear().apply()
                }
                secure
            } catch (e: Exception) {
                CrashReporter.recordNonFatal("encrypted_prefs_fallback", e)
                appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            }
            cachedSecurePrefs = resolved
            return resolved
        }
    }

    fun saveSession(context: Context, session: LoggedInUserSession, markFreshLogin: Boolean = false) {
        val catJson = JSONArray()
        session.assignedCategories.forEach { catJson.put(it) }
        val permJson = JSONObject()
        session.permissions.forEach { (k, v) -> permJson.put(k, v) }

        val editor = prefs(context)
            .edit()
            .putString(KEY_USER_ID, session.userId)
            .putString(KEY_NAME, session.name)
            .putString(KEY_USERNAME, session.username)
            .putString(KEY_ROLE, session.role)
            .putString(KEY_EMP_ID, session.employeeId ?: "")
            .putString(KEY_CATEGORIES, catJson.toString())
            .putString(KEY_PERMISSIONS, permJson.toString())

        if (session.authToken.isNotBlank()) {
            editor.putString(KEY_AUTH_TOKEN, session.authToken)
        }
        if (markFreshLogin) {
            editor.putLong(KEY_LAST_FRESH_LOGIN_MS, System.currentTimeMillis())
        }
        editor.apply()
    }

    fun wasRecentlyAuthenticated(context: Context, withinMs: Long = 90_000L): Boolean {
        val ts = prefs(context).getLong(KEY_LAST_FRESH_LOGIN_MS, 0L)
        if (ts <= 0L) return false
        return (System.currentTimeMillis() - ts) in 0..withinMs
    }

    fun getSession(context: Context): LoggedInUserSession? {
        val prefs = prefs(context)
        val userId = prefs.getString(KEY_USER_ID, null) ?: return null
        if (userId.isBlank()) return null

        val token = prefs.getString(KEY_AUTH_TOKEN, "")?.trim() ?: ""
        // Upgrade guard: force one-time re-login if migrating from legacy direct-Supabase build
        if (token.isBlank()) return null

        val catRaw = prefs.getString(KEY_CATEGORIES, "[]") ?: "[]"
        val cats = mutableListOf<String>()
        try {
            val arr = JSONArray(catRaw)
            for (i in 0 until arr.length()) {
                val c = arr.optString(i, "").trim()
                if (c.isNotBlank()) cats.add(c)
            }
        } catch (_: Exception) {}

        val permMap = mutableMapOf<String, Boolean>()
        try {
            val permRaw = prefs.getString(KEY_PERMISSIONS, "{}") ?: "{}"
            val obj = JSONObject(permRaw)
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                permMap[k] = obj.optBoolean(k, false)
            }
        } catch (_: Exception) {}

        val role = prefs.getString(KEY_ROLE, "SALES") ?: "SALES"
        val empId = prefs.getString(KEY_EMP_ID, "")?.takeIf { it.isNotBlank() }

        return LoggedInUserSession(
            userId = userId,
            name = prefs.getString(KEY_NAME, "Field Rep") ?: "Field Rep",
            username = prefs.getString(KEY_USERNAME, "") ?: "",
            role = role,
            employeeId = empId,
            assignedCategories = cats,
            permissions = if (permMap.isNotEmpty()) permMap else LeadRules.defaultRolePermissions(role),
            authToken = token
        )
    }

    fun getAuthToken(context: Context): String? {
        val token = prefs(context)
            .getString(KEY_AUTH_TOKEN, null)
            ?.trim()
        return token?.takeIf { it.isNotBlank() }
    }

    fun saveDutyState(
        context: Context,
        onDuty: Boolean,
        dutyStartedAt: String? = null,
        dutyEndedAt: String? = null
    ) {
        val editor = prefs(context)
            .edit()
            .putBoolean(KEY_ON_DUTY, onDuty)
        if (dutyStartedAt != null) editor.putString(KEY_DUTY_STARTED_AT, dutyStartedAt)
        if (dutyEndedAt != null) editor.putString(KEY_DUTY_ENDED_AT, dutyEndedAt)
        editor.apply()
    }

    fun isOnDuty(context: Context): Boolean {
        return prefs(context).getBoolean(KEY_ON_DUTY, false)
    }

    fun getDutyStartedAt(context: Context): String? {
        return prefs(context)
            .getString(KEY_DUTY_STARTED_AT, null)
            ?.takeIf { it.isNotBlank() }
    }

    fun updateAssignedCategories(context: Context, categories: List<String>) {
        val catJson = JSONArray()
        categories.forEach { catJson.put(it) }
        prefs(context)
            .edit()
            .putString(KEY_CATEGORIES, catJson.toString())
            .apply()
    }

    fun clearSession(context: Context) {
        prefs(context).edit().clear().apply()
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply()
        context.getSharedPreferences("dfurn_daily_stats", Context.MODE_PRIVATE).edit().clear().apply()
    }

    fun isRecordingNoticeGiven(context: Context): Boolean {
        return context.getSharedPreferences("dfurn_telephony_prefs", Context.MODE_PRIVATE)
            .getBoolean("recording_notice_given", false)
    }

    fun setRecordingNoticeGiven(context: Context, given: Boolean) {
        context.getSharedPreferences("dfurn_telephony_prefs", Context.MODE_PRIVATE)
            .edit()
            .putBoolean("recording_notice_given", given)
            .apply()
    }

    fun getAutoSmsTemplate(context: Context): String {
        return context.getSharedPreferences("dfurn_telephony_prefs", Context.MODE_PRIVATE)
            .getString("auto_sms_template", AutoSmsManager.DEFAULT_CLEAN_MESSAGE)
            ?: AutoSmsManager.DEFAULT_CLEAN_MESSAGE
    }

    fun saveAutoSmsTemplate(context: Context, template: String) {
        context.getSharedPreferences("dfurn_telephony_prefs", Context.MODE_PRIVATE)
            .edit()
            .putString("auto_sms_template", template.trim().ifBlank { AutoSmsManager.DEFAULT_CLEAN_MESSAGE })
            .apply()
    }

    /**
     * Generates a salted PBKDF2-SHA512 password hash matching ERP src/lib/auth.ts.
     */
    fun hashPassword(password: String): String {
        val random = java.security.SecureRandom()
        val saltBytes = ByteArray(16)
        random.nextBytes(saltBytes)
        val saltHex = saltBytes.joinToString("") { "%02x".format(it) }
        val spec = PBEKeySpec(password.toCharArray(), saltHex.toByteArray(Charsets.UTF_8), 100_000, 64 * 8)
        val skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA512")
        val hashHex = skf.generateSecret(spec).encoded.joinToString("") { "%02x".format(it) }
        return "pbkdf2:$saltHex:$hashHex"
    }

    /**
     * Matches ERP src/lib/auth.ts salted PBKDF2-SHA512 format: pbkdf2:<saltHex>:<hashHex>
     */
    fun verifyPassword(password: String, storedHashOrPlain: String): Boolean {
        if (password.isEmpty() || storedHashOrPlain.isEmpty()) return false

        if (storedHashOrPlain.startsWith("pbkdf2:")) {
            val parts = storedHashOrPlain.split(":")
            if (parts.size != 3) return false
            val salt = parts[1]
            val expectedHex = parts[2]
            return try {
                val spec = PBEKeySpec(password.toCharArray(), salt.toByteArray(Charsets.UTF_8), 100_000, 64 * 8)
                val skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA512")
                val hashBytes = skf.generateSecret(spec).encoded
                val computedHex = hashBytes.joinToString("") { "%02x".format(it) }
                MessageDigest.isEqual(computedHex.toByteArray(), expectedHex.toByteArray())
            } catch (_: Exception) {
                false
            }
        }

        return storedHashOrPlain == password || storedHashOrPlain.trim() == password.trim()
    }
}
