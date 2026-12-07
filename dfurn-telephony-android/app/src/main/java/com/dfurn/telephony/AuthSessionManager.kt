package com.dfurn.telephony

import android.content.Context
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
    val permissions: Map<String, Boolean> = emptyMap()
) {
    private val effectivePermissions: Map<String, Boolean>
        get() = if (permissions.isNotEmpty()) permissions else LeadRules.defaultRolePermissions(role)

    fun hasPermission(key: String): Boolean = effectivePermissions[key] == true

    val isAdmin: Boolean
        get() = LeadRules.isManagerOrAdminRole(role)

    val isAnalyst: Boolean
        get() = LeadRules.isLeadAnalystRole(role)

    val canViewTelemetryAndRecordings: Boolean
        get() = hasPermission("leads.teamActivity") || LeadRules.canViewTeamTelemetry(role)

    val canViewTodayActivity: Boolean
        get() = hasPermission("leads.todayActivity") || hasPermission("leads.view")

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
    private const val KEY_USER_ID = "user_id"
    private const val KEY_NAME = "user_name"
    private const val KEY_USERNAME = "username"
    private const val KEY_ROLE = "user_role"
    private const val KEY_EMP_ID = "employee_id"
    private const val KEY_CATEGORIES = "assigned_categories"
    private const val KEY_PERMISSIONS = "permissions_json"

    fun saveSession(context: Context, session: LoggedInUserSession) {
        val catJson = JSONArray()
        session.assignedCategories.forEach { catJson.put(it) }
        val permJson = JSONObject()
        session.permissions.forEach { (k, v) -> permJson.put(k, v) }

        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_USER_ID, session.userId)
            .putString(KEY_NAME, session.name)
            .putString(KEY_USERNAME, session.username)
            .putString(KEY_ROLE, session.role)
            .putString(KEY_EMP_ID, session.employeeId ?: "")
            .putString(KEY_CATEGORIES, catJson.toString())
            .putString(KEY_PERMISSIONS, permJson.toString())
            .apply()
    }

    fun getSession(context: Context): LoggedInUserSession? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val userId = prefs.getString(KEY_USER_ID, null) ?: return null
        if (userId.isBlank()) return null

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
            permissions = if (permMap.isNotEmpty()) permMap else LeadRules.defaultRolePermissions(role)
        )
    }

    fun updateAssignedCategories(context: Context, categories: List<String>) {
        val catJson = JSONArray()
        categories.forEach { catJson.put(it) }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_CATEGORIES, catJson.toString())
            .apply()
    }

    fun clearSession(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply()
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
