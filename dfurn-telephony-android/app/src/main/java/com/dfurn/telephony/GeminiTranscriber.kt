package com.dfurn.telephony

/**
 * Audio mime helper and client-side PII redaction guard.
 * Zero-Secret Policy: Gemini API audio transcription runs exclusively on the ERP server
 * (/api/telephony/recording) using the company GEMINI_API_KEY; no Gemini keys ship in APK.
 */
object GeminiTranscriber {
    fun mimeTypeForFile(fileName: String): String {
        return when (fileName.substringAfterLast('.', "").lowercase()) {
            "mp3" -> "audio/mpeg"
            "wav" -> "audio/wav"
            "aac" -> "audio/aac"
            "amr" -> "audio/amr"
            "3gp" -> "audio/3gpp"
            "ogg" -> "audio/ogg"
            else -> "audio/mp4"
        }
    }

    fun redactSensitive(text: String?): String? {
        if (text == null) return null
        return LeadRules.redactSensitiveTranscriptText(text)
    }
}
