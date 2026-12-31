package com.dfurn.app

import java.net.URI
import java.util.Locale

object ErpUrlPolicy {

    enum class UrlAction {
        INTERNAL_WEB,
        LOGOUT_LOGIN,
        PDF_DOWNLOAD,
        EXTERNAL_INTENT,
        EXTERNAL_BROWSER
    }

    private val EXTERNAL_INTENT_SCHEMES = setOf(
        "tel",
        "sms",
        "mailto",
        "geo",
        "whatsapp",
        "upi"
    )

    private val INTERNAL_SPECIAL_SCHEMES = setOf(
        "javascript",
        "data",
        "blob",
        "about"
    )

    private val EXTERNAL_INTENT_HOSTS = setOf(
        "wa.me",
        "api.whatsapp.com",
        "chat.whatsapp.com",
        "maps.app.goo.gl",
        "maps.google.com"
    )

    private val DOWNLOAD_EXTENSIONS = listOf(
        ".pdf",
        ".xlsx",
        ".xls",
        ".csv",
        ".zip"
    )

    fun classifyUrl(url: String?, baseUrl: String): UrlAction {
        val trimmed = url?.trim().orEmpty()
        if (trimmed.isEmpty()) return UrlAction.INTERNAL_WEB

        val schemePrefix = trimmed.substringBefore(':', "").lowercase(Locale.ROOT)
        if (schemePrefix in EXTERNAL_INTENT_SCHEMES && trimmed.contains(':')) {
            return UrlAction.EXTERNAL_INTENT
        }
        if (schemePrefix in INTERNAL_SPECIAL_SCHEMES && trimmed.contains(':')) {
            return UrlAction.INTERNAL_WEB
        }

        val baseUri = parseUriSafe(baseUrl.trim())
        val targetUri = resolveTargetUri(trimmed, baseUri) ?: return UrlAction.EXTERNAL_BROWSER

        val targetScheme = targetUri.scheme?.lowercase(Locale.ROOT).orEmpty()
        if (targetScheme in EXTERNAL_INTENT_SCHEMES) {
            return UrlAction.EXTERNAL_INTENT
        }
        if (targetScheme in INTERNAL_SPECIAL_SCHEMES) {
            return UrlAction.INTERNAL_WEB
        }

        val host = targetUri.host?.lowercase(Locale.ROOT).orEmpty()
        if (host in EXTERNAL_INTENT_HOSTS) {
            return UrlAction.EXTERNAL_INTENT
        }

        if (!isSameOrigin(targetUri, baseUri)) {
            return UrlAction.EXTERNAL_BROWSER
        }

        val path = (targetUri.rawPath ?: targetUri.path ?: "/").lowercase(Locale.ROOT)
        if (path == "/login" || path.startsWith("/login/") || path == "/api/auth/logout") {
            return UrlAction.LOGOUT_LOGIN
        }

        val isPdfOrExport = path.endsWith("/pdf") ||
            DOWNLOAD_EXTENSIONS.any { path.endsWith(it) } ||
            (path.startsWith("/api/") && (
                path.contains("/pdf") ||
                    path.contains("/download") ||
                    path.contains("/export")
                ))

        return if (isPdfOrExport) UrlAction.PDF_DOWNLOAD else UrlAction.INTERNAL_WEB
    }

    fun isSameOrigin(url: String?, baseUrl: String): Boolean {
        val trimmed = url?.trim().orEmpty()
        if (trimmed.isEmpty()) return false
        val baseUri = parseUriSafe(baseUrl.trim()) ?: return false
        val targetUri = resolveTargetUri(trimmed, baseUri) ?: return false
        return isSameOrigin(targetUri, baseUri)
    }

    fun resolveNotificationRoute(data: Map<String, String>): String {
        val explicitRoute = data["route"]?.trim().orEmpty()
        if (explicitRoute.isNotEmpty()) {
            return sanitizeAppRoute(explicitRoute)
        }

        val cleanHref = data["href"]?.trim().orEmpty()
        if (cleanHref.isNotEmpty()) {
            return when {
                cleanHref.startsWith("/app") -> sanitizeAppRoute(cleanHref)
                cleanHref.startsWith("/d2c/logistics") -> "/app/delivery"
                cleanHref.startsWith("/d2c/orders") -> "/app/orders"
                cleanHref.startsWith("/d2c") -> "/app/d2c"
                cleanHref.startsWith("/inventory") -> "/app/inventory"
                cleanHref.startsWith("/enquiries") -> "/app/enquiries"
                cleanHref.startsWith("/quotations") -> "/app/quotations"
                cleanHref.startsWith("/job-orders") -> "/app/jobs"
                cleanHref.startsWith("/lead-engine") || cleanHref.startsWith("/leads") -> "/app/leads"
                cleanHref.startsWith("/clients") -> "/app/clients"
                cleanHref.startsWith("/hrm") -> "/app/hrm"
                cleanHref.startsWith("/products") -> "/app/products"
                cleanHref.startsWith("/users") -> "/app/users"
                else -> "/app"
            }
        }

        if (!data["leadId"].isNullOrBlank()) return "/app/leads"
        if (!data["orderId"].isNullOrBlank()) return "/app/orders"
        return "/app"
    }

    fun resolveIntentRoute(openRouteExtra: String?, dataExtras: Map<String, String?>): String {
        val explicit = openRouteExtra?.trim().orEmpty()
        if (explicit.isNotEmpty()) {
            return sanitizeAppRoute(explicit)
        }
        val filtered = mutableMapOf<String, String>()
        listOf("route", "href", "leadId", "orderId").forEach { key ->
            val value = dataExtras[key]?.trim().orEmpty()
            if (value.isNotEmpty()) {
                filtered[key] = value
            }
        }
        return resolveNotificationRoute(filtered)
    }

    private fun sanitizeAppRoute(candidate: String): String {
        val trimmed = candidate.trim()
        if (trimmed.isEmpty()) return "/app"
        val lowerTrimmed = trimmed.lowercase(Locale.ROOT)
        if (trimmed.startsWith("//") ||
            trimmed.contains("://") ||
            trimmed.contains('\\') ||
            trimmed.contains('\r') ||
            trimmed.contains('\n') ||
            lowerTrimmed.contains("%5c") ||
            lowerTrimmed.contains("%0d") ||
            lowerTrimmed.contains("%0a")
        ) {
            return "/app"
        }

        val isExactOrChildAppPath = trimmed == "/app" ||
            trimmed.startsWith("/app/") ||
            trimmed.startsWith("/app?") ||
            trimmed.startsWith("/app#")
        if (!isExactOrChildAppPath) return "/app"

        val pathOnly = trimmed.substringBefore('?').substringBefore('#')
        val lowerPath = pathOnly.lowercase(Locale.ROOT)
        if (lowerPath.contains("%2e") || lowerPath.contains("%2f") || lowerPath.contains("%5c")) {
            return "/app"
        }
        val segments = pathOnly.split('/')
        if (segments.any { it == ".." || it == "." }) return "/app"

        return trimmed
    }

    fun resolveFilenameFromUrl(url: String, defaultExtension: String = ".pdf"): String {
        val uri = parseUriSafe(url.trim())
        val rawPath = uri?.path.orEmpty()
        val segments = rawPath.split('/').filter { it.isNotBlank() }
        val last = segments.lastOrNull().orEmpty()
        val candidate = if (last.equals("pdf", ignoreCase = true) && segments.size >= 2) {
            "${segments[segments.size - 2]}$defaultExtension"
        } else if (last.isNotBlank()) {
            last
        } else {
            "dfurn-document-${System.currentTimeMillis()}$defaultExtension"
        }
        return sanitizeFilename(candidate, if (defaultExtension == ".pdf") "application/pdf" else null)
    }

    fun sanitizeFilename(raw: String, mimeType: String? = null): String {
        val base = raw.substringAfterLast('/').substringAfterLast('\\')
            .replace(Regex("[\\r\\n\\t\\x00-\\x1F]"), "")
            .replace(Regex("[^a-zA-Z0-9._ -]"), "_")
            .trim()
            .trim('.')
            .take(96)

        val fallback = "dfurn-export-${System.currentTimeMillis()}"
        val cleanName = if (base.isBlank() || base == "..") fallback else base
        if (cleanName.contains('.')) return cleanName

        val ext = when (mimeType?.substringBefore(';')?.trim()?.lowercase(Locale.ROOT)) {
            "application/pdf" -> ".pdf"
            "text/csv" -> ".csv"
            "application/vnd.ms-excel" -> ".xls"
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" -> ".xlsx"
            "image/png" -> ".png"
            "image/jpeg" -> ".jpg"
            "application/zip" -> ".zip"
            else -> ""
        }
        return "$cleanName$ext"
    }

    private fun resolveTargetUri(trimmed: String, baseUri: URI?): URI? {
        return when {
            trimmed.startsWith("//") && baseUri?.scheme != null -> {
                parseUriSafe("${baseUri.scheme}:$trimmed")
            }
            trimmed.startsWith("/") && baseUri != null -> {
                try {
                    baseUri.resolve(trimmed)
                } catch (_: Exception) {
                    parseUriSafe(trimmed)
                }
            }
            else -> parseUriSafe(trimmed)
        }
    }

    private fun isSameOrigin(targetUri: URI, baseUri: URI?): Boolean {
        if (baseUri == null) return false
        val targetScheme = targetUri.scheme?.lowercase(Locale.ROOT) ?: return false
        val baseScheme = baseUri.scheme?.lowercase(Locale.ROOT) ?: return false
        if (targetScheme != baseScheme) return false

        val targetHost = targetUri.host?.lowercase(Locale.ROOT) ?: return false
        val baseHost = baseUri.host?.lowercase(Locale.ROOT) ?: return false
        if (targetHost != baseHost) return false

        return normalizedPort(targetUri.port, targetScheme) ==
            normalizedPort(baseUri.port, baseScheme)
    }

    private fun normalizedPort(port: Int, scheme: String): Int {
        if (port != -1) return port
        return when (scheme) {
            "http" -> 80
            "https" -> 443
            else -> -1
        }
    }

    private fun parseUriSafe(raw: String): URI? {
        return try {
            URI(raw)
        } catch (_: Exception) {
            null
        }
    }
}
