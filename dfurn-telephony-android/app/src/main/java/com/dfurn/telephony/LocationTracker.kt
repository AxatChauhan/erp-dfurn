package com.dfurn.telephony

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.BatteryManager
import android.os.Bundle
import android.os.Looper
import android.util.Log
import androidx.core.content.ContextCompat
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * Continuous foreground-service GPS location tracker using Google Play Services FusedLocationProviderClient
 * with fallback to platform LocationManager. Captures pings every 2 minutes or 50 meters movement.
 */
class LocationTracker(
    private val context: Context,
    private val scope: CoroutineScope
) : LocationListener {

    companion object {
        private const val TAG = "DfurnLocationTracker"
        private const val MIN_TIME_MS = 120_000L // 2 minutes
        private const val MIN_DIST_M = 50f       // 50 meters

        @Volatile
        var lastCoordinates: Pair<Double, Double>? = null
            private set

        fun clearLastCoordinates() {
            lastCoordinates = null
        }
    }

    private val locationManager = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
    private val fusedClient: FusedLocationProviderClient by lazy {
        LocationServices.getFusedLocationProviderClient(context.applicationContext)
    }
    private var fusedCallback: LocationCallback? = null
    private var isTracking = false
    private var lastPingUploadedAt = 0L

    @SuppressLint("MissingPermission")
    fun startTracking() {
        if (isTracking) return
        val hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (!hasFine && !hasCoarse) {
            Log.w(TAG, "Location permission missing · skipping continuous GPS tracking")
            return
        }

        isTracking = true
        try {
            val req = LocationRequest.Builder(Priority.PRIORITY_BALANCED_POWER_ACCURACY, MIN_TIME_MS)
                .setMinUpdateIntervalMillis(45_000L)
                .setMinUpdateDistanceMeters(MIN_DIST_M)
                .build()

            val cb = object : LocationCallback() {
                override fun onLocationResult(result: LocationResult) {
                    result.lastLocation?.let { onLocationChanged(it) }
                }
            }
            fusedCallback = cb
            fusedClient.requestLocationUpdates(req, cb, Looper.getMainLooper())
            fusedClient.lastLocation.addOnSuccessListener { loc ->
                if (loc != null && isTracking) {
                    onLocationChanged(loc)
                }
            }
            Log.i(TAG, "Fused location tracking started (2m / 50m)")
        } catch (e: Exception) {
            Log.w(TAG, "Fused location unavailable, falling back to LocationManager: ${e.message}")
            startPlatformLocationFallback()
        }
    }

    @SuppressLint("MissingPermission")
    private fun startPlatformLocationFallback() {
        try {
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(
                    LocationManager.GPS_PROVIDER,
                    MIN_TIME_MS,
                    MIN_DIST_M,
                    this,
                    Looper.getMainLooper()
                )
            }
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(
                    LocationManager.NETWORK_PROVIDER,
                    MIN_TIME_MS,
                    MIN_DIST_M,
                    this,
                    Looper.getMainLooper()
                )
            }
            scope.launch(Dispatchers.IO) {
                try {
                    val seed = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER)
                        ?: locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
                    if (seed != null && isTracking) {
                        onLocationChanged(seed)
                    }
                } catch (_: Exception) {}
            }
        } catch (e: Exception) {
            CrashReporter.recordNonFatal("location_fallback_start", e)
        }
    }

    fun stopTracking() {
        if (!isTracking) return
        isTracking = false
        fusedCallback?.let { cb ->
            try {
                fusedClient.removeLocationUpdates(cb)
            } catch (_: Exception) {}
        }
        fusedCallback = null
        try {
            locationManager.removeUpdates(this)
        } catch (_: Exception) {}
    }

    override fun onLocationChanged(location: Location) {
        lastCoordinates = location.latitude to location.longitude

        val now = System.currentTimeMillis()
        // Rate limit DB writes to max once per 45 seconds even if multiple providers fire
        if (now - lastPingUploadedAt < 45_000L) return
        lastPingUploadedAt = now

        val session = AuthSessionManager.getSession(context) ?: return
        val batteryPct = getBatteryPercentage()

        scope.launch(Dispatchers.IO) {
            try {
                SupabaseCloudClient.recordLocationPing(
                    employeeId = session.employeeId,
                    employeeName = session.name,
                    lat = location.latitude,
                    lng = location.longitude,
                    accuracyMeters = if (location.hasAccuracy()) location.accuracy.toDouble() else null,
                    speedMps = if (location.hasSpeed()) location.speed.toDouble() else null,
                    batteryPct = batteryPct,
                    isMoving = location.hasSpeed() && location.speed > 0.8f
                )
            } catch (e: Exception) {
                Log.w(TAG, "Location ping upload warning: ${e.message}")
            }
        }
    }

    @Deprecated("Deprecated in Android API 29")
    override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
    override fun onProviderEnabled(provider: String) {}
    override fun onProviderDisabled(provider: String) {}

    private fun getBatteryPercentage(): Int? {
        return try {
            val intent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            val level = intent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
            val scale = intent?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
            if (level >= 0 && scale > 0) ((level * 100f) / scale).toInt() else null
        } catch (_: Exception) {
            null
        }
    }
}
