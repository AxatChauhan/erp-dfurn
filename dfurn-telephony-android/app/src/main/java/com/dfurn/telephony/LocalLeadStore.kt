package com.dfurn.telephony

import android.content.Context
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/**
 * High-speed local SharedPreferences JSON cache for instant 0ms rendering
 * and offline-resilient transcript/lead availability.
 */
object LocalLeadStore {
    private const val PREFS_NAME = "dfurn_offline_cache"
    private const val KEY_LEADS_JSON = "cached_leads_json"
    private const val KEY_PRODUCTS_JSON = "cached_products_json"
    private const val KEY_LOCAL_CALLS_PREFIX = "local_calls_"

    fun saveLeadsCache(context: Context, leads: List<LeadItem>) {
        val arr = JSONArray()
        for (l in leads) {
            arr.put(JSONObject().apply {
                put("id", l.id)
                put("leadCode", l.leadCode)
                put("companyName", l.companyName)
                put("contactPerson", l.contactPerson)
                put("phone", l.phone)
                if (l.whatsappPhone != null) put("whatsappPhone", l.whatsappPhone)
                if (l.email != null) put("email", l.email)
                if (l.website != null) put("website", l.website)
                if (l.address != null) put("address", l.address)
                if (l.mapsUrl != null) put("mapsUrl", l.mapsUrl)
                put("category", l.category)
                if (l.segment != null) put("segment", l.segment)
                if (l.scaleSummary != null) put("scaleSummary", l.scaleSummary)
                if (l.officeSqFt != null) put("officeSqFt", l.officeSqFt)
                put("aiStatus", l.aiStatus)
                put("leadTier", l.leadTier)
                put("qualityScore", l.qualityScore)
                put("city", l.city)
                put("status", l.status)
                put("doNotCall", l.doNotCall)
                if (l.doNotCallReason != null) put("doNotCallReason", l.doNotCallReason)
                if (l.erasedAt != null) put("erasedAt", l.erasedAt)
                put("bossPriority", l.bossPriority)
                put("isStarredByBoss", l.isStarredByBoss)
                if (l.bossNotes != null) put("bossNotes", l.bossNotes)
                if (l.nextFollowUpAt != null) put("nextFollowUpAt", l.nextFollowUpAt)
                if (l.assignedToId != null) put("assignedToId", l.assignedToId)
                if (l.assignedToName != null) put("assignedToName", l.assignedToName)
                if (l.jobId != null) put("jobId", l.jobId)
                if (l.convertedEnquiryId != null) put("convertedEnquiryId", l.convertedEnquiryId)
                if (l.convertedEnquiryNumber != null) put("convertedEnquiryNumber", l.convertedEnquiryNumber)
                if (l.contactedAt != null) put("contactedAt", l.contactedAt)
                if (l.rawContactChannels.isNotEmpty()) {
                    put("rawContactChannels", JSONArray(l.rawContactChannels))
                }
                put("counts", JSONObject().apply {
                    put("visits", l.counts.visits)
                    put("calls", l.counts.calls)
                    put("photos", l.counts.photos)
                    put("outreach", l.counts.outreach)
                })
                if (l.lastCall != null) {
                    put("lastCall", JSONObject().apply {
                        put("durationSeconds", l.lastCall.durationSeconds)
                        put("durationFormatted", l.lastCall.durationFormatted)
                        if (l.lastCall.outcome != null) put("outcome", l.lastCall.outcome)
                        if (l.lastCall.calledAt != null) put("calledAt", l.lastCall.calledAt)
                    })
                }
                if (l.lastOutreach != null) {
                    put("lastOutreach", JSONObject().apply {
                        put("channel", l.lastOutreach.channel)
                        put("dispatchedAt", l.lastOutreach.dispatchedAt)
                        if (l.lastOutreach.templateType != null) put("templateType", l.lastOutreach.templateType)
                        if (l.lastOutreach.snippet != null) put("snippet", l.lastOutreach.snippet)
                    })
                }
                if (l.latestVisit != null) {
                    put("latestVisit", JSONObject().apply {
                        put("id", l.latestVisit.id)
                        put("visitCode", l.latestVisit.visitCode)
                        put("status", l.latestVisit.status)
                        put("scheduledAt", l.latestVisit.scheduledAt)
                        put("isGeofenceVerified", l.latestVisit.isGeofenceVerified)
                        if (l.latestVisit.distanceToSiteMeters != null) {
                            put("distanceToSiteMeters", l.latestVisit.distanceToSiteMeters)
                        }
                    })
                }
            })
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_LEADS_JSON, arr.toString())
            .apply()
    }

    fun getCachedLeads(context: Context): List<LeadItem> {
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_LEADS_JSON, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            val list = mutableListOf<LeadItem>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val vObj = o.optJSONObject("latestVisit")
                val latestVisit = if (vObj != null) {
                    LeadLatestVisit(
                        id = vObj.optString("id"),
                        visitCode = vObj.optString("visitCode"),
                        status = vObj.optString("status"),
                        scheduledAt = vObj.optString("scheduledAt"),
                        isGeofenceVerified = vObj.optBoolean("isGeofenceVerified", false),
                        distanceToSiteMeters = if (vObj.has("distanceToSiteMeters")) vObj.optInt("distanceToSiteMeters") else null
                    )
                } else null
                val cObj = o.optJSONObject("counts")
                val lcObj = o.optJSONObject("lastCall")
                val loObj = o.optJSONObject("lastOutreach")
                val rawChans = mutableListOf<String>()
                val rcArr = o.optJSONArray("rawContactChannels")
                if (rcArr != null) {
                    for (j in 0 until rcArr.length()) {
                        rcArr.optString(j, "").trim().takeIf { it.isNotBlank() }?.let { rawChans.add(it) }
                    }
                }

                list.add(
                    LeadItem(
                        id = o.optString("id"),
                        leadCode = o.optString("leadCode", ""),
                        companyName = o.optString("companyName", ""),
                        contactPerson = o.optString("contactPerson", "Decision Maker"),
                        phone = o.optString("phone", ""),
                        whatsappPhone = o.optString("whatsappPhone", "").takeIf { it.isNotBlank() && it != "null" },
                        email = o.optString("email", "").takeIf { it.isNotBlank() && it != "null" },
                        website = o.optString("website", "").takeIf { it.isNotBlank() && it != "null" },
                        address = o.optString("address", "").takeIf { it.isNotBlank() && it != "null" },
                        mapsUrl = o.optString("mapsUrl", "").takeIf { it.isNotBlank() && it != "null" },
                        category = o.optString("category", "Commercial Enterprise"),
                        segment = o.optString("segment", "").takeIf { it.isNotBlank() && it != "null" },
                        scaleSummary = o.optString("scaleSummary", "").takeIf { it.isNotBlank() && it != "null" },
                        officeSqFt = if (o.has("officeSqFt") && !o.isNull("officeSqFt")) o.optInt("officeSqFt") else null,
                        aiStatus = o.optString("aiStatus", "PENDING"),
                        leadTier = o.optString("leadTier", "B"),
                        qualityScore = o.optInt("qualityScore", 0),
                        city = o.optString("city", "Ahmedabad"),
                        status = o.optString("status", "NEW"),
                        doNotCall = o.optBoolean("doNotCall", false),
                        doNotCallReason = o.optString("doNotCallReason", "").takeIf { it.isNotBlank() && it != "null" },
                        erasedAt = o.optString("erasedAt", "").takeIf { it.isNotBlank() && it != "null" },
                        bossPriority = o.optString("bossPriority", "NORMAL"),
                        isStarredByBoss = o.optBoolean("isStarredByBoss", false),
                        bossNotes = o.optString("bossNotes", "").takeIf { it.isNotBlank() && it != "null" },
                        nextFollowUpAt = o.optString("nextFollowUpAt", "").takeIf { it.isNotBlank() && it != "null" },
                        assignedToId = o.optString("assignedToId", "").takeIf { it.isNotBlank() && it != "null" },
                        assignedToName = o.optString("assignedToName", "").takeIf { it.isNotBlank() && it != "null" },
                        jobId = o.optString("jobId", "").takeIf { it.isNotBlank() && it != "null" },
                        convertedEnquiryId = o.optString("convertedEnquiryId", "").takeIf { it.isNotBlank() && it != "null" },
                        convertedEnquiryNumber = o.optString("convertedEnquiryNumber", "").takeIf { it.isNotBlank() && it != "null" },
                        contactedAt = o.optString("contactedAt", "").takeIf { it.isNotBlank() && it != "null" },
                        rawContactChannels = rawChans,
                        counts = LeadCounts(
                            visits = cObj?.optInt("visits", 0) ?: 0,
                            calls = cObj?.optInt("calls", 0) ?: 0,
                            photos = cObj?.optInt("photos", 0) ?: 0,
                            outreach = cObj?.optInt("outreach", 0) ?: 0
                        ),
                        latestVisit = latestVisit,
                        lastCall = lcObj?.let {
                            LeadLastCall(
                                durationSeconds = it.optInt("durationSeconds", 0),
                                durationFormatted = it.optString("durationFormatted", "0s"),
                                outcome = it.optString("outcome", "").takeIf { s -> s.isNotBlank() && s != "null" },
                                calledAt = it.optString("calledAt", "").takeIf { s -> s.isNotBlank() && s != "null" }
                            )
                        },
                        lastOutreach = loObj?.let {
                            LeadLastOutreach(
                                channel = it.optString("channel", "WHATSAPP"),
                                dispatchedAt = it.optString("dispatchedAt", ""),
                                templateType = it.optString("templateType", "").takeIf { s -> s.isNotBlank() && s != "null" },
                                snippet = it.optString("snippet", "").takeIf { s -> s.isNotBlank() && s != "null" }
                            )
                        }
                    )
                )
            }
            list
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveProductsCache(context: Context, categories: List<DfurnProductCategory>) {
        val arr = JSONArray()
        for (cat in categories) {
            val pArr = JSONArray()
            for (p in cat.products) {
                pArr.put(JSONObject().apply {
                    put("id", p.id)
                    put("code", p.code)
                    put("name", p.name)
                    put("l", p.dimensions.l)
                    put("b", p.dimensions.b)
                    put("h", p.dimensions.h)
                    put("dimensionsFormatted", p.dimensionsFormatted)
                    put("unit", p.unit)
                    put("rate", p.rate)
                    if (p.imageUrl != null) put("imageUrl", p.imageUrl)
                })
            }
            arr.put(JSONObject().apply {
                put("id", cat.id)
                put("name", cat.name)
                put("code", cat.code)
                put("products", pArr)
            })
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_PRODUCTS_JSON, arr.toString())
            .apply()
    }

    fun getCachedProducts(context: Context): List<DfurnProductCategory>? {
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_PRODUCTS_JSON, null) ?: return null
        return try {
            val arr = JSONArray(raw)
            val list = mutableListOf<DfurnProductCategory>()
            for (i in 0 until arr.length()) {
                val co = arr.getJSONObject(i)
                val pArr = co.optJSONArray("products") ?: JSONArray()
                val prods = mutableListOf<DfurnProductItem>()
                for (j in 0 until pArr.length()) {
                    val po = pArr.getJSONObject(j)
                    val dims = DfurnDimensions(
                        l = po.optInt("l", 1200),
                        b = po.optInt("b", 600),
                        h = po.optInt("h", 750)
                    )
                    prods.add(
                        DfurnProductItem(
                            id = po.optString("id"),
                            code = po.optString("code"),
                            name = po.optString("name"),
                            dimensions = dims,
                            dimensionsFormatted = po.optString("dimensionsFormatted", dims.toFormattedString()),
                            unit = po.optString("unit", "Nos"),
                            rate = po.optDouble("rate", 0.0),
                            imageUrl = po.optString("imageUrl", "").takeIf { it.isNotBlank() && it != "null" }
                        )
                    )
                }
                list.add(
                    DfurnProductCategory(
                        id = co.optString("id"),
                        name = co.optString("name"),
                        code = co.optString("code"),
                        products = prods
                    )
                )
            }
            list
        } catch (_: Exception) {
            null
        }
    }

    fun saveLocalCallTranscript(context: Context, leadId: String, session: CallSessionDetail) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val key = "$KEY_LOCAL_CALLS_PREFIX$leadId"
        val existing = try { JSONArray(prefs.getString(key, "[]")) } catch (_: Exception) { JSONArray() }
        val filtered = JSONArray()
        filtered.put(JSONObject().apply {
            put("id", session.id)
            put("sessionCode", session.sessionCode)
            put("status", session.status)
            put("durationSeconds", session.durationSeconds)
            put("durationFormatted", session.durationFormatted)
            if (session.recordingUrl != null) put("recordingUrl", session.recordingUrl)
            if (session.outcome != null) put("outcome", session.outcome)
            if (session.transcription != null) put("transcription", session.transcription)
            if (session.aiSummary != null) put("aiSummary", session.aiSummary)
            put("createdAt", session.createdAt)
        })
        for (i in 0 until existing.length()) {
            val item = existing.optJSONObject(i) ?: continue
            if (item.optString("id") != session.id && filtered.length() < 20) {
                filtered.put(item)
            }
        }
        prefs.edit().putString(key, filtered.toString()).apply()
    }

    fun getLocalCallTranscripts(context: Context, leadId: String): List<CallSessionDetail> {
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString("$KEY_LOCAL_CALLS_PREFIX$leadId", null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            val list = mutableListOf<CallSessionDetail>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                list.add(
                    CallSessionDetail(
                        id = o.optString("id"),
                        sessionCode = o.optString("sessionCode"),
                        status = o.optString("status", "ENDED"),
                        dispatchedAt = null,
                        durationSeconds = o.optInt("durationSeconds", 0),
                        durationFormatted = o.optString("durationFormatted", "Recorded"),
                        recordingUrl = o.optString("recordingUrl", "").takeIf { it.isNotBlank() && it != "null" },
                        outcome = o.optString("outcome", "").takeIf { it.isNotBlank() && it != "null" },
                        quickNotes = null,
                        transcription = o.optString("transcription", "").takeIf { it.isNotBlank() && it != "null" },
                        aiSummary = o.optString("aiSummary", "").takeIf { it.isNotBlank() && it != "null" },
                        createdAt = o.optString("createdAt")
                    )
                )
            }
            list
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun clearAll(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply()
        try {
            val db = com.dfurn.telephony.data.local.DfurnDatabase.getInstance(context)
            kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.IO).launch {
                try {
                    db.leadDao().clearAll()
                    db.pendingMutationDao().clearAll()
                } catch (_: Exception) {}
            }
        } catch (_: Exception) {}
    }
}
