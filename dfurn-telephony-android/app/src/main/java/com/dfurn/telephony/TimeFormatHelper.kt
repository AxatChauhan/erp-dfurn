package com.dfurn.telephony

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Converts UTC ISO-8601 timestamps returned by Supabase/PostgreSQL
 * (with or without trailing 'Z' / offset) into IST (Asia/Kolkata) local strings.
 */
object TimeFormatHelper {
    private val IST = TimeZone.getTimeZone("Asia/Kolkata")
    private val UTC = TimeZone.getTimeZone("UTC")

    fun parseUtcTimestamp(rawIso: String?): Date? {
        if (rawIso.isNullOrBlank()) return null
        var s = rawIso.trim()

        // Normalize Postgres space separator and truncate fractional sub-milliseconds to 3 digits
        s = s.replace(' ', 'T')
        val hasExplicitOffset = s.endsWith("Z", ignoreCase = true) ||
            Regex(".*[+-]\\d{2}:?\\d{2}$").matches(s)

        // Strip trailing timezone offset manually if needed so SimpleDateFormat parses cleanly across API levels
        val cleanBase = s
            .replace(Regex("\\.\\d+"), { match ->
                val digits = match.value.drop(1).padEnd(3, '0').take(3)
                ".$digits"
            })

        val formatsWithZone = listOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
            "yyyy-MM-dd'T'HH:mm:ssXXX",
            "yyyy-MM-dd'T'HH:mm:ss.SSSZ",
            "yyyy-MM-dd'T'HH:mm:ssZ"
        )
        if (hasExplicitOffset) {
            val normalizedOffset = if (cleanBase.endsWith("Z", ignoreCase = true)) {
                cleanBase.dropLast(1) + "+00:00"
            } else {
                cleanBase
            }
            for (pattern in formatsWithZone) {
                try {
                    val sdf = SimpleDateFormat(pattern, Locale.US)
                    sdf.parse(normalizedOffset)?.let { return it }
                } catch (_: Exception) {}
            }
        }

        // Bare Postgres `timestamp without time zone` is stored in UTC
        val stripped = cleanBase.replace(Regex("(Z|[+-]\\d{2}:?\\d{2})$", RegexOption.IGNORE_CASE), "")
        val bareFormats = listOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSS",
            "yyyy-MM-dd'T'HH:mm:ss",
            "yyyy-MM-dd'T'HH:mm"
        )
        for (pattern in bareFormats) {
            try {
                val sdf = SimpleDateFormat(pattern, Locale.US).apply {
                    timeZone = UTC
                }
                sdf.parse(stripped)?.let { return it }
            } catch (_: Exception) {}
        }
        return null
    }

    /** Formats as `yyyy-MM-dd, hh:mm a` in IST (e.g. `2026-12-01, 02:45 PM`). */
    fun formatDateTimeIst(rawIso: String?): String {
        if (rawIso.isNullOrBlank()) return "-"
        val parsed = parseUtcTimestamp(rawIso) ?: return rawIso
        val out = SimpleDateFormat("yyyy-MM-dd, hh:mm a", Locale.US).apply {
            timeZone = IST
        }
        return out.format(parsed)
    }

    /** Formats as `hh:mm a` in IST (e.g. `02:45 PM`). */
    fun formatTimeIst(rawIso: String?): String {
        if (rawIso.isNullOrBlank()) return "-"
        val parsed = parseUtcTimestamp(rawIso) ?: return rawIso
        val out = SimpleDateFormat("hh:mm a", Locale.US).apply {
            timeZone = IST
        }
        return out.format(parsed)
    }

    /** Formats a future UTC ISO timestamp with Z suffix cleanly. */
    fun toUtcIso(date: Date): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
            timeZone = UTC
        }
        return sdf.format(date)
    }
}
