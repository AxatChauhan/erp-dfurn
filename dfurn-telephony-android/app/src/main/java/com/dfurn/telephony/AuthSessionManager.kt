package com.dfurn.telephony

import android.content.Context
import org.json.JSONArray
import java.security.MessageDigest
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

data class LoggedInUserSession(
    val userId: String,
    val name: String,
    val username: String,
    val role: String,
    val employeeId: String?,
    val assignedCategories: List<String>
) {
    val isAdmin: Boolean
        get() = LeadRules.isManagerOrAdminRole(role)

    val isAnalyst: Boolean
        get() = LeadRules.isLeadAnalystRole(role)

    val canViewTelemetryAndRecordings: Boolean
        get() = LeadRules.canViewTeamTelemetry(role)
}

object AuthSessionManager {
    private const val PREFS_NAME = "dfurn_auth_session"
    private const val KEY_USER_ID = "user_id"
    private const val KEY_NAME = "user_name"
    private const val KEY_USERNAME = "username"
    private const val KEY_ROLE = "user_role"
    private const val KEY_EMP_ID = "employee_id"
    private const val KEY_CATEGORIES = "assigned_categories"

    fun saveSession(context: Context, session: LoggedInUserSession) {
        val catJson = JSONArray()
        session.assignedCategories.forEach { catJson.put(it) }

        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_USER_ID, session.userId)
            .putString(KEY_NAME, session.name)
            .putString(KEY_USERNAME, session.username)
            .putString(KEY_ROLE, session.role)
            .putString(KEY_EMP_ID, session.employeeId ?: "")
            .putString(KEY_CATEGORIES, catJson.toString())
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

        val empId = prefs.getString(KEY_EMP_ID, "")?.takeIf { it.isNotBlank() }

        return LoggedInUserSession(
            userId = userId,
            name = prefs.getString(KEY_NAME, "Field Rep") ?: "Field Rep",
            username = prefs.getString(KEY_USERNAME, "") ?: "",
            role = prefs.getString(KEY_ROLE, "SALES") ?: "SALES",
            employeeId = empId,
            assignedCategories = cats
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
