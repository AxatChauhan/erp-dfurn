package com.dfurn.app

import android.content.Context
import android.util.Base64
import android.webkit.JavascriptInterface
import java.io.File

class ErpJsBridge(
    context: Context,
    private val onPrintHtml: (html: String, title: String) -> Unit,
    private val onLogoutRequested: () -> Unit,
    private val onShareFile: (file: File, mimeType: String, displayName: String) -> Unit,
    private val onError: (String) -> Unit
) {
    private val appContext = context.applicationContext

    companion object {
        private const val MAX_BASE64_LENGTH = 28 * 1024 * 1024
        private const val EXPORT_MAX_AGE_MS = 24L * 60L * 60L * 1000L
    }

    @JavascriptInterface
    fun saveBase64File(base64Data: String, filename: String, mimeType: String) {
        try {
            val payload = base64Data.substringAfter("base64,", base64Data).trim()
            if (payload.isEmpty()) {
                onError("Export file data was empty.")
                return
            }
            if (payload.length > MAX_BASE64_LENGTH) {
                onError("Export file is too large to share on this device.")
                return
            }

            val bytes = Base64.decode(payload, Base64.DEFAULT)
            if (bytes.isEmpty()) {
                onError("Unable to decode exported file.")
                return
            }

            val safeMime = mimeType.trim().ifBlank { "application/octet-stream" }
            val safeName = ErpUrlPolicy.sanitizeFilename(filename, safeMime)

            val exportsDir = File(appContext.cacheDir, "exports").apply { mkdirs() }
            cleanupOldExports(exportsDir)

            val outFile = File(exportsDir, safeName)
            val tempFile = File.createTempFile("exp-", ".tmp", exportsDir)
            try {
                tempFile.writeBytes(bytes)
                if (outFile.exists()) outFile.delete()
                if (!tempFile.renameTo(outFile)) {
                    tempFile.copyTo(outFile, overwrite = true)
                    tempFile.delete()
                }
            } finally {
                if (tempFile.exists()) {
                    try {
                        tempFile.delete()
                    } catch (_: Exception) {}
                }
            }

            onShareFile(outFile, safeMime, safeName)
        } catch (oom: OutOfMemoryError) {
            CrashReporter.recordNonFatal("js_bridge_save_file_oom", oom)
            onError("Not enough memory to export this file.")
        } catch (e: Exception) {
            CrashReporter.recordNonFatal("js_bridge_save_file", e)
            onError("Could not save file for sharing.")
        }
    }

    // Compatibility alias for existing web helper src/lib/mobile-native-bridge.ts
    @JavascriptInterface
    fun saveAndShareFile(base64: String, filename: String, mimeType: String) {
        saveBase64File(base64, filename, mimeType)
    }

    @JavascriptInterface
    fun printHtml(html: String, title: String) {
        try {
            if (html.isBlank()) {
                onError("Nothing to print.")
                return
            }
            val safeTitle = title.trim().ifBlank { "d'furn Document" }.take(80)
            onPrintHtml(html, safeTitle)
        } catch (e: Exception) {
            CrashReporter.recordNonFatal("js_bridge_print_html", e)
            onError("Unable to open print preview.")
        }
    }

    @JavascriptInterface
    fun onLogout() {
        onLogoutRequested()
    }

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    private fun cleanupOldExports(dir: File) {
        val cutoff = System.currentTimeMillis() - EXPORT_MAX_AGE_MS
        dir.listFiles()?.forEach { file ->
            if (file.isFile && file.lastModified() < cutoff) {
                try {
                    file.delete()
                } catch (_: Exception) {}
            }
        }
    }
}
