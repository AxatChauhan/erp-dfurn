package com.dfurn.telephony

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.view.LayoutInflater
import android.view.View
import android.widget.Toast
import androidx.core.content.ContextCompat
import coil.load
import coil.transform.RoundedCornersTransformation
import com.dfurn.telephony.databinding.DialogSiteVisitBinding
import com.dfurn.telephony.databinding.ItemSelectedProductRowBinding
import com.dfurn.telephony.databinding.ItemRoomMeasurementRowBinding
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class SiteVisitBottomSheet(
    private val context: Context,
    private val scope: CoroutineScope,
    private val lead: LeadItem,
    private val onCapturePhoto: (onPhotoReady: (File) -> Unit) -> Unit,
    private val onVisitCompleted: () -> Unit
) {

    private var activeVisitId: String? = lead.latestVisit?.id
    private var isGeofenceVerified: Boolean = lead.latestVisit?.isGeofenceVerified ?: false
    private var geofenceDistanceMeters: Int? = lead.latestVisit?.distanceToSiteMeters
    private var uploadedPhotoCount: Int = 0

    // In-memory catalog cache
    private var cachedCategories: List<DfurnProductCategory>? = null

    // Selected products for this visit
    private val selectedProducts = mutableListOf<SelectedProductEntry>()

    // Room measurement views
    private val roomMeasurementViews = mutableListOf<ItemRoomMeasurementRowBinding>()

    data class SelectedProductEntry(
        val product: DfurnProductItem,
        var quantity: Int,
        val binding: ItemSelectedProductRowBinding
    )

    fun show() {
        val dialog = BottomSheetDialog(context)
        val binding = DialogSiteVisitBinding.inflate(LayoutInflater.from(context))
        dialog.setContentView(binding.root)

        val bottomSheet = dialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)
        if (bottomSheet != null) {
            val behavior = BottomSheetBehavior.from(bottomSheet)
            behavior.state = BottomSheetBehavior.STATE_EXPANDED
            behavior.skipCollapsed = true
            behavior.isHideable = true
            behavior.isDraggable = true
            binding.nsvSheetScroll.setOnScrollChangeListener(
                androidx.core.widget.NestedScrollView.OnScrollChangeListener { v, _, scrollY, _, _ ->
                    behavior.isDraggable = (scrollY <= 0 && !v.canScrollVertically(-1))
                }
            )
            binding.nsvSheetScroll.setOnTouchListener { v, event ->
                val atTop = v.scrollY <= 0 && !v.canScrollVertically(-1)
                behavior.isDraggable = atTop
                if (event.actionMasked == android.view.MotionEvent.ACTION_UP || event.actionMasked == android.view.MotionEvent.ACTION_CANCEL) {
                    v.parent?.requestDisallowInterceptTouchEvent(false)
                } else {
                    v.parent?.requestDisallowInterceptTouchEvent(!atTop)
                }
                false
            }
        }

        binding.tvVisitCompanyName.text = lead.companyName
        binding.tvVisitAddress.text = "📍 ${MapsHelper.formatLeadLocation(lead)}"
        binding.btnVisitClose.setOnClickListener { dialog.dismiss() }
        binding.btnVisitOpenMaps.setOnClickListener {
            MapsHelper.openLeadInGoogleMaps(context, lead)
        }

        // Initial Geofence state
        if (isGeofenceVerified) {
            binding.btnGeofenceCheckIn.text = "✓ Geofence Verified ($geofenceDistanceMeters m)"
            binding.btnGeofenceCheckIn.setBackgroundColor(ContextCompat.getColor(context, R.color.dfurn_green))
            binding.tvGeofenceStatus.text = "On-site GPS validation completed."
        }

        // 1. Geofence Check-in Button
        binding.btnGeofenceCheckIn.setOnClickListener {
            performGpsCheckIn(binding)
        }

        // 2. Select Product Button
        binding.btnAddProductFromCatalogue.setOnClickListener {
            openProductPicker(binding)
        }

        // 3. Add Custom Room Button
        binding.btnAddCustomRoom.setOnClickListener {
            addRoomMeasurementRow(binding)
        }
        // Add one default room measurement row
        addRoomMeasurementRow(binding)

        // 4. Snap Photo Button
        binding.btnSnapPhoto.setOnClickListener {
            onCapturePhoto { photoFile ->
                uploadCapturedPhoto(photoFile, binding)
            }
        }

        // 5. Save Inspection Report Button
        binding.btnSaveInspectionReport.setOnClickListener {
            saveInspectionReport(binding, dialog)
        }

        dialog.show()
    }

    private fun performGpsCheckIn(binding: DialogSiteVisitBinding) {
        val hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

        if (!hasFine && !hasCoarse) {
            Toast.makeText(context, "Location permission required for onsite check-in", Toast.LENGTH_LONG).show()
            return
        }

        binding.btnGeofenceCheckIn.text = "📍 Acquiring GPS Coordinates..."
        binding.btnGeofenceCheckIn.isEnabled = false

        try {
            val locManager = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
            val lastGps = locManager.getLastKnownLocation(LocationManager.GPS_PROVIDER)
            val lastNetwork = locManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)

            val bestLoc: Location? = when {
                lastGps != null && lastNetwork != null -> if (lastGps.time > lastNetwork.time) lastGps else lastNetwork
                lastGps != null -> lastGps
                else -> lastNetwork
            }

            if (bestLoc == null) {
                binding.btnGeofenceCheckIn.text = "📍 Check In On-Site (Acquire GPS)"
                binding.btnGeofenceCheckIn.isEnabled = true
                Toast.makeText(context, "Could not acquire current location. Ensure GPS is enabled.", Toast.LENGTH_LONG).show()
                return
            }

            val lat = bestLoc.latitude
            val lng = bestLoc.longitude

            scope.launch {
                val result = ApiClient.checkInSiteVisit(
                    visitId = activeVisitId,
                    leadId = lead.id,
                    lat = lat,
                    lng = lng,
                    address = lead.address?.takeIf { it.isNotBlank() },
                    leadMapsUrl = lead.mapsUrl
                )

                withContext(Dispatchers.Main) {
                    binding.btnGeofenceCheckIn.isEnabled = true
                    result.onSuccess { resJson ->
                        val verified = resJson.optBoolean("isGeofenceVerified", false)
                        val blocked = resJson.optBoolean("blocked", false) || !verified
                        val dist = resJson.optInt("distanceMeters", 0)
                        val distLabel = if (dist >= 1000) String.format(Locale.US, "%.1f km", dist / 1000.0) else "$dist m"

                        if (blocked) {
                            isGeofenceVerified = false
                            geofenceDistanceMeters = dist
                            binding.btnGeofenceCheckIn.text = "✕ Outside Site Zone ($distLabel away)"
                            binding.btnGeofenceCheckIn.setBackgroundColor(ContextCompat.getColor(context, R.color.dfurn_red))
                            binding.tvGeofenceStatus.text = "Check-in blocked: $distLabel from site (must be within 200 m)."
                            Toast.makeText(context, "Check-in blocked: $distLabel away from site (max 200 m).", Toast.LENGTH_LONG).show()
                            ActivityLogger.logEvent(
                                context = context,
                                eventType = "VISIT_CHECKIN_BLOCKED",
                                description = "Blocked out-of-range check-in ($dist m from site at $lat,$lng) at ${lead.companyName}",
                                leadId = lead.id,
                                leadName = lead.companyName
                            )
                        } else {
                            val visitObj = resJson.optJSONObject("visit") ?: resJson.optJSONObject("siteVisit")
                            activeVisitId = visitObj?.optString("id")?.takeIf { it.isNotBlank() } ?: activeVisitId
                            isGeofenceVerified = true
                            geofenceDistanceMeters = dist

                            ActivityLogger.logEvent(
                                context = context,
                                eventType = "VISIT_CHECK_IN",
                                description = "Checked in Verified ($dist m at $lat,$lng) at ${lead.companyName}",
                                leadId = lead.id,
                                leadName = lead.companyName
                            )

                            binding.btnGeofenceCheckIn.text = "✓ Geofence Verified ($dist m from site)"
                            binding.btnGeofenceCheckIn.setBackgroundColor(ContextCompat.getColor(context, R.color.dfurn_green))
                            binding.tvGeofenceStatus.text = "Verified on-site: $dist m from client coordinates."
                            Toast.makeText(context, "✓ Check-in Verified! ($dist m)", Toast.LENGTH_SHORT).show()
                        }
                    }.onFailure { err ->
                        binding.btnGeofenceCheckIn.text = "📍 Check In On-Site (Acquire GPS)"
                        Toast.makeText(context, "Check-in failed: ${err.message}", Toast.LENGTH_LONG).show()
                    }
                }
            }
        } catch (e: Exception) {
            binding.btnGeofenceCheckIn.text = "📍 Check In On-Site (Acquire GPS)"
            binding.btnGeofenceCheckIn.isEnabled = true
            Toast.makeText(context, "Location error: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    private fun openProductPicker(binding: DialogSiteVisitBinding) {
        val cached = cachedCategories
        if (cached != null) {
            showProductSheet(cached, binding)
        } else {
            scope.launch {
                val result = ApiClient.fetchProducts()
                withContext(Dispatchers.Main) {
                    result.onSuccess { cats ->
                        cachedCategories = cats
                        ProductImageLoader.prefetchCatalog(context, cats, maxItems = 40)
                        showProductSheet(cats, binding)
                    }.onFailure { err ->
                        Toast.makeText(context, "Could not load catalogue: ${err.message}", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
    }

    private fun showProductSheet(categories: List<DfurnProductCategory>, binding: DialogSiteVisitBinding) {
        ProductPickerBottomSheet(context, categories) { product ->
            addProductToSelected(product, binding)
        }.show()
    }

    private fun addProductToSelected(product: DfurnProductItem, binding: DialogSiteVisitBinding) {
        // If already added, just increment quantity
        val existing = selectedProducts.find { it.product.id == product.id }
        if (existing != null) {
            existing.quantity++
            existing.binding.tvProductQty.text = existing.quantity.toString()
            return
        }

        binding.tvNoProductsHint.visibility = View.GONE

        val rowBinding = ItemSelectedProductRowBinding.inflate(
            LayoutInflater.from(context),
            binding.llSelectedProductsContainer,
            false
        )

        val entry = SelectedProductEntry(product, 1, rowBinding)
        selectedProducts.add(entry)

        rowBinding.tvRowProductName.text = product.name
        rowBinding.tvRowProductDims.text = product.dimensionsFormatted
        rowBinding.tvProductQty.text = "1"

        ProductImageLoader.loadThumb(rowBinding.ivSelectedProductThumb, product.imageUrl, 10f)

        rowBinding.btnQtyPlus.setOnClickListener {
            entry.quantity++
            rowBinding.tvProductQty.text = entry.quantity.toString()
        }

        rowBinding.btnQtyMinus.setOnClickListener {
            if (entry.quantity > 1) {
                entry.quantity--
                rowBinding.tvProductQty.text = entry.quantity.toString()
            }
        }

        rowBinding.btnRemoveSelectedProduct.setOnClickListener {
            binding.llSelectedProductsContainer.removeView(rowBinding.root)
            selectedProducts.remove(entry)
            if (selectedProducts.isEmpty()) {
                binding.tvNoProductsHint.visibility = View.VISIBLE
            }
        }

        binding.llSelectedProductsContainer.addView(rowBinding.root)
    }

    private fun addRoomMeasurementRow(binding: DialogSiteVisitBinding) {
        val rowBinding = ItemRoomMeasurementRowBinding.inflate(
            LayoutInflater.from(context),
            binding.llMeasurementsContainer,
            false
        )

        val roomIndex = roomMeasurementViews.size + 1
        rowBinding.etRoomName.hint = "Room $roomIndex (e.g. Main Hall)"

        rowBinding.btnRemoveRoom.setOnClickListener {
            binding.llMeasurementsContainer.removeView(rowBinding.root)
            roomMeasurementViews.remove(rowBinding)
        }

        roomMeasurementViews.add(rowBinding)
        binding.llMeasurementsContainer.addView(rowBinding.root)
    }

    private fun uploadCapturedPhoto(photoFile: File, binding: DialogSiteVisitBinding) {
        binding.tvPhotosCount.text = "⏳ Uploading photo..."
        scope.launch {
            val agentName = AuthSessionManager.getSession(context)?.name ?: "Field Agent"
            val result = ApiClient.uploadSitePhoto(
                photoFile = photoFile,
                leadId = lead.id,
                siteVisitId = activeVisitId,
                category = "SITE_PHOTO",
                caption = "Mobile Site Inspection Photo",
                agentName = agentName
            )

            withContext(Dispatchers.Main) {
                result.onSuccess {
                    uploadedPhotoCount++
                    binding.tvPhotosCount.text = "$uploadedPhotoCount photos uploaded for this visit."
                    ActivityLogger.logEvent(
                        context = context,
                        eventType = "PHOTO_UPLOADED",
                        description = "Uploaded site inspection photo for ${lead.companyName}",
                        leadId = lead.id,
                        leadName = lead.companyName
                    )
                    Toast.makeText(context, "Photo uploaded successfully!", Toast.LENGTH_SHORT).show()
                }.onFailure { err ->
                    binding.tvPhotosCount.text = "$uploadedPhotoCount photos uploaded. (Last upload failed)"
                    Toast.makeText(context, "Upload error: ${err.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun saveInspectionReport(binding: DialogSiteVisitBinding, dialog: BottomSheetDialog) {
        val visitId = activeVisitId
        if (visitId.isNullOrBlank() || !isGeofenceVerified) {
            Toast.makeText(context, "Please complete verified GPS check-in within 200 m of the site first.", Toast.LENGTH_LONG).show()
            return
        }

        // 1. Site Readiness
        val readiness = when (binding.chipGroupReadiness.checkedChipId) {
            R.id.chipCivilDone -> "Civil Done"
            R.id.chipFlooringDone -> "Flooring Done"
            R.id.chipReadyInstall -> "Ready to Install"
            else -> "Bare Shell"
        }

        // 2. Product Requirements
        val productsArray = JSONArray()
        for (item in selectedProducts) {
            val pObj = JSONObject().apply {
                put("productId", item.product.id)
                put("productName", item.product.name)
                put("productCode", item.product.code)
                put("quantity", item.quantity)
                put("dimensions", JSONObject().apply {
                    put("l", item.product.dimensions.l)
                    put("b", item.product.dimensions.b)
                    put("h", item.product.dimensions.h)
                })
            }
            productsArray.put(pObj)
        }

        // 3. Room Measurements (L x B x H)
        val measurementsArray = JSONArray()
        for (row in roomMeasurementViews) {
            val roomName = row.etRoomName.text.toString().trim().ifBlank { "Unassigned Room" }
            val l = row.etRoomLength.text.toString().trim()
            val b = row.etRoomBreadth.text.toString().trim()
            val h = row.etRoomHeight.text.toString().trim()

            if (l.isNotEmpty() || b.isNotEmpty() || h.isNotEmpty()) {
                val mObj = JSONObject().apply {
                    put("roomName", roomName)
                    put("length", l)
                    put("breadth", b)
                    put("height", h)
                    put("unit", "mm")
                }
                measurementsArray.put(mObj)
            }
        }

        binding.btnSaveInspectionReport.text = "Saving Inspection Report..."
        binding.btnSaveInspectionReport.isEnabled = false

        scope.launch {
            val result = ApiClient.completeSiteVisit(
                visitId = visitId,
                siteReadiness = readiness,
                productRequirements = productsArray,
                measurements = measurementsArray,
                checklist = JSONObject().apply {
                    put("photosUploaded", uploadedPhotoCount)
                    put("geofenceVerified", isGeofenceVerified)
                },
                metContactName = lead.contactPerson,
                metContactRole = "Site Contact",
                metContactPhone = lead.phone,
                visitNotes = "Mobile site inspection completed with $uploadedPhotoCount photos and ${productsArray.length()} product line items.",
                nextAction = "SEND_DETAILED_QUOTATION",
                nextFollowUpAt = TimeFormatHelper.toUtcIso(Date(System.currentTimeMillis() + 86400000L * 2))
            )

            withContext(Dispatchers.Main) {
                binding.btnSaveInspectionReport.isEnabled = true
                result.onSuccess {
                    ActivityLogger.logEvent(
                        context = context,
                        eventType = "VISIT_COMPLETED",
                        description = "Saved site visit report ($readiness, ${productsArray.length()} items) for ${lead.companyName}",
                        leadId = lead.id,
                        leadName = lead.companyName
                    )
                    Toast.makeText(context, "Site inspection report saved successfully!", Toast.LENGTH_LONG).show()
                    dialog.dismiss()
                    onVisitCompleted()
                }.onFailure { err ->
                    binding.btnSaveInspectionReport.text = "SAVE SITE INSPECTION REPORT"
                    Toast.makeText(context, "Failed to save report: ${err.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }
}
