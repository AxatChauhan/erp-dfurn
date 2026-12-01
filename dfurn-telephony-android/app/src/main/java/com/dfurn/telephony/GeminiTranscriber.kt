package com.dfurn.telephony

import android.util.Base64
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit

data class GeminiTranscriptResult(
    val detectedOutcome: String,
    val aiSummary: String,
    val transcription: String,
    val followUpHours: Int?,
    val confidence: Double,
    val usedGemini: Boolean
)

/**
 * Direct On-Device Google Gemini API Audio Transcriber & Commercial Call Auditor.
 * Runs straight from the phone over cellular/Wi-Fi with zero desktop server dependency.
 */
object GeminiTranscriber {
    private const val TAG = "DfurnGemini"

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .writeTimeout(45, TimeUnit.SECONDS)
        .readTimeout(35, TimeUnit.SECONDS)
        .build()

    private val CANDIDATE_MODELS = listOf(
        "gemini-flash-latest",
        "gemini-flash-lite-latest",
        "gemini-3.8-flash",
        "gemini-3-flash-preview"
    )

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

    suspend fun transcribeAudio(
        audioFile: File,
        companyName: String = "Commercial Prospect",
        contactPerson: String? = "Decision Maker",
        durationSeconds: Int = 0
    ): GeminiTranscriptResult = withContext(Dispatchers.IO) {
        val apiKey = BuildConfig.GEMINI_API_KEY.trim()
        if (apiKey.isEmpty() || !audioFile.exists() || audioFile.length() < 512L) {
            return@withContext fallbackResult(
                durationSeconds = durationSeconds,
                companyName = companyName,
                reason = if (apiKey.isEmpty()) "Missing GEMINI_API_KEY" else "Audio buffer empty or too short"
            )
        }

        val mimeType = mimeTypeForFile(audioFile.name)
        val audioBytes = audioFile.readBytes()
        val base64Audio = Base64.encodeToString(audioBytes, Base64.NO_WRAP)

        val prompt = """
            You are an AI sales call auditor for D'furn Modular Systems Ahmedabad (commercial modular office workstations, executive desks, conference tables, storage, seating).
            Analyze this commercial telephone call / voice recording. Target: $companyName (${contactPerson ?: "Decision Maker"}). Duration: $durationSeconds seconds.

            CRITICAL FIDELITY RULE:
            - Transcribe STRICTLY and ONLY what is audible in the attached audio recording verbatim from start to finish. Do NOT truncate, summarize away, or omit spoken dialogue.
            - NEVER invent, assume, or hallucinate dialogues that are not audible in the audio.
            - If audio contains Hindi, Gujarati, or Hinglish phrases alongside English, transcribe accurately (in Hinglish/English script as spoken) so every requirement detail is preserved.
            - If the audio is an automated operator announcement, IVR, voicemail, busy tone, or fast disconnect, transcribe that exact message verbatim and set detectedOutcome to "BUSY_CALLBACK" or "GATEKEEPER".
            - If no speech is audible, output "[No speech detected / silent recording]" in transcription.

            Tasks:
            1. Choose EXACTLY one detectedOutcome from:
               - "INTERESTED_CATALOG"
               - "QUOTE_REQUESTED"
               - "FOLLOW_UP"
               - "GATEKEEPER"
               - "BUSY_CALLBACK"
               - "NOT_ICP"
               - "WRONG_NUMBER"
            2. Generate a concise 1-2 sentence factual aiSummary for the sales rep notes.
            3. Provide the complete verbatim transcription of all audible speech.
            4. If a callback is requested, set followUpHours (number, e.g. 24). Otherwise null.

            Return ONLY valid JSON:
            {
              "detectedOutcome": "INTERESTED_CATALOG",
              "aiSummary": "1-2 sentence truthful summary",
              "transcription": "Complete verbatim dialogue heard in audio",
              "followUpHours": null,
              "confidence": 0.95
            }
        """.trimIndent()

        val inlineData = JSONObject().apply {
            put("mimeType", mimeType)
            put("data", base64Audio)
        }

        val partsArray = JSONArray().apply {
            put(JSONObject().put("inlineData", inlineData))
            put(JSONObject().put("text", prompt))
        }

        val payload = JSONObject().apply {
            put("contents", JSONArray().put(JSONObject().put("parts", partsArray)))
            put("generationConfig", JSONObject().apply {
                put("temperature", 0.2)
                put("responseMimeType", "application/json")
            })
        }

        val body = payload.toString().toRequestBody("application/json".toMediaType())

        for (model in CANDIDATE_MODELS) {
            try {
                val url = "https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent?key=$apiKey"
                val request = Request.Builder().url(url).post(body).build()
                val response = client.newCall(request).execute()
                val resText = response.body?.string() ?: ""

                if (response.isSuccessful) {
                    val root = JSONObject(resText)
                    val candidateText = root.optJSONArray("candidates")
                        ?.optJSONObject(0)
                        ?.optJSONObject("content")
                        ?.optJSONArray("parts")
                        ?.optJSONObject(0)
                        ?.optString("text", "")
                        ?.trim()

                    if (!candidateText.isNullOrBlank()) {
                        val cleaned = candidateText
                            .removePrefix("```json")
                            .removePrefix("```")
                            .removeSuffix("```")
                            .trim()
                        val parsed = JSONObject(cleaned)

                        val outcome = parsed.optString("detectedOutcome", "INTERESTED_CATALOG").ifBlank { "INTERESTED_CATALOG" }
                        val summary = parsed.optString("aiSummary", "").ifBlank {
                            "Call audio processed for $companyName."
                        }
                        val transcript = parsed.optString("transcription", "").ifBlank {
                            "[Audio processed cleanly]"
                        }
                        val followUp = if (parsed.has("followUpHours") && !parsed.isNull("followUpHours")) {
                            parsed.optInt("followUpHours")
                        } else null
                        val conf = parsed.optDouble("confidence", 0.93)

                        Log.i(TAG, "Gemini ($model) transcription succeeded: ${transcript.length} chars")
                        return@withContext GeminiTranscriptResult(
                            detectedOutcome = outcome,
                            aiSummary = summary,
                            transcription = transcript,
                            followUpHours = followUp,
                            confidence = conf,
                            usedGemini = true
                        )
                    }
                } else {
                    Log.w(TAG, "Gemini $model HTTP ${response.code}: $resText")
                }
            } catch (e: Exception) {
                Log.w(TAG, "Gemini $model call error: ${e.message}")
            }
        }

        fallbackResult(durationSeconds, companyName, "Gemini request timed out or unavailable")
    }

    private fun fallbackResult(durationSeconds: Int, companyName: String, reason: String): GeminiTranscriptResult {
        val durLabel = if (durationSeconds > 0) "${durationSeconds}s" else "audio saved"
        return GeminiTranscriptResult(
            detectedOutcome = if (durationSeconds >= 10) "INTERESTED_CATALOG" else "BUSY_CALLBACK",
            aiSummary = "Audio recorded ($durLabel) for $companyName. ($reason)",
            transcription = "[Audio file captured ($durLabel) · Pending retry: $reason]",
            followUpHours = 24,
            confidence = 0.5,
            usedGemini = false
        )
    }
}
