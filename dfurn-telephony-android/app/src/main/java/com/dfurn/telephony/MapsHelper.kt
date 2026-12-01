package com.dfurn.telephony

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast

/**
 * Unified Google Maps navigator + activity logger for Leads, Site Visits, and Manager Pins.
 */
object MapsHelper {

    fun formatLeadLocation(lead: LeadItem): String {
        val rawAddr = lead.address?.trim()
        val areaCity = lead.city.trim().ifBlank { "Ahmedabad" }
        return when {
            !rawAddr.isNullOrBlank() && rawAddr.contains(areaCity, ignoreCase = true) -> rawAddr
            !rawAddr.isNullOrBlank() -> "$rawAddr, $areaCity"
            else -> "${lead.companyName}, $areaCity, Gujarat"
        }
    }

    fun openLeadInGoogleMaps(context: Context, lead: LeadItem) {
        val uri = buildMapsUri(lead.mapsUrl, "${lead.companyName}, ${lead.address ?: lead.city}")
        launchUri(context, uri)
        ActivityLogger.logEvent(
            context = context,
            eventType = "MAPS_OPENED",
            description = "Opened Google Maps for ${lead.companyName}",
            leadId = lead.id,
            leadName = lead.companyName
        )
    }

    fun openCoordinatesInGoogleMaps(context: Context, lat: Double, lng: Double, label: String) {
        val uri = Uri.parse("https://www.google.com/maps/search/?api=1&query=$lat,$lng")
        launchUri(context, uri)
    }

    private fun buildMapsUri(mapsUrl: String?, fallbackQuery: String): Uri {
        val url = mapsUrl?.trim()
        if (!url.isNullOrBlank() && (url.startsWith("http://") || url.startsWith("https://"))) {
            return Uri.parse(url)
        }
        val encoded = Uri.encode(fallbackQuery)
        return Uri.parse("https://www.google.com/maps/search/?api=1&query=$encoded")
    }

    private fun launchUri(context: Context, uri: Uri) {
        try {
            val mapIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                setPackage("com.google.android.apps.maps")
            }
            context.startActivity(mapIntent)
        } catch (_: Exception) {
            try {
                context.startActivity(Intent(Intent.ACTION_VIEW, uri))
            } catch (_: Exception) {
                Toast.makeText(context, "No browser or Google Maps installed", Toast.LENGTH_SHORT).show()
            }
        }
    }
}
