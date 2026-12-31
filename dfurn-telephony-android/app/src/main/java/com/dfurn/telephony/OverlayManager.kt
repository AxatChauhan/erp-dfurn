package com.dfurn.telephony

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.net.URLEncoder

@SuppressLint("SetTextI18n")
class OverlayManager(
    private val context: Context,
    private val scope: CoroutineScope
) {
    companion object {
        private const val TAG = "DfurnOverlay"
        var instance: OverlayManager? = null
            private set
    }

    init {
        instance = this
    }

    private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager

    private var callerIdView: View? = null
    private var postCallHudView: View? = null

    private fun dp(value: Float): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            context.resources.displayMetrics
        ).toInt()
    }

    private fun dpF(value: Float): Float {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            context.resources.displayMetrics
        )
    }

    private fun makeRoundedBg(bgHex: String, borderHex: String? = null, radiusDp: Float = 10f, strokeDp: Float = 1f): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(Color.parseColor(bgHex))
            cornerRadius = dpF(radiusDp)
            if (borderHex != null) {
                setStroke(dp(strokeDp).coerceAtLeast(1), Color.parseColor(borderHex))
            }
        }
    }

    private fun makeDfMark(): TextView {
        return TextView(context).apply {
            text = "DF"
            setTextColor(Color.WHITE)
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            background = makeRoundedBg("#FF7700", radiusDp = 9f)
            layoutParams = LinearLayout.LayoutParams(dp(34f), dp(34f)).apply {
                marginEnd = dp(10f)
            }
        }
    }

    private fun makeHairlineDivider(): View {
        return View(context).apply {
            setBackgroundColor(Color.parseColor("#F0ECE4"))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                dp(1f).coerceAtLeast(1)
            ).apply {
                topMargin = dp(10f)
                bottomMargin = dp(10f)
            }
        }
    }

    fun showIncomingCallerId(companyName: String, businessTitle: String, contactPerson: String?) {
        if (!hasOverlayPermission()) {
            Log.w(TAG, "Cannot show Caller ID: SYSTEM_ALERT_WINDOW permission not granted")
            return
        }

        dismissIncomingCallerId()

        val wmParams = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            else
                @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = dp(48f)
        }

        val wrapper = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), 0, dp(12f), 0)
        }

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(14f), dp(12f), dp(12f), dp(12f))
            background = makeRoundedBg("#FFFFFF", "#E5DFD3", radiusDp = 14f, strokeDp = 1f)
            elevation = dpF(8f)

            addView(makeDfMark())

            val textCol = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)

                addView(TextView(context).apply {
                    text = "INCOMING PROSPECT"
                    setTextColor(Color.parseColor("#C2410C"))
                    textSize = 10f
                    typeface = Typeface.DEFAULT_BOLD
                })

                addView(TextView(context).apply {
                    text = companyName
                    setTextColor(Color.BLACK)
                    textSize = 15.5f
                    typeface = Typeface.DEFAULT_BOLD
                    setPadding(0, dp(2f), 0, dp(1f))
                })

                val cleanPerson = contactPerson?.trim()
                val showPerson = !cleanPerson.isNullOrBlank() &&
                    !cleanPerson.equals("Decision Maker", ignoreCase = true) &&
                    !cleanPerson.equals("Unknown", ignoreCase = true)
                val personTag = if (showPerson) "$cleanPerson · " else ""
                addView(TextView(context).apply {
                    text = "$personTag${businessTitle.replace("_", " ")}"
                    setTextColor(Color.parseColor("#666258"))
                    textSize = 12f
                })
            }
            addView(textCol)

            val btnClose = TextView(context).apply {
                text = "✕"
                setTextColor(Color.parseColor("#111111"))
                textSize = 13f
                typeface = Typeface.DEFAULT_BOLD
                gravity = Gravity.CENTER
                background = makeRoundedBg("#FAF8F5", "#E5DFD3", radiusDp = 8f)
                layoutParams = LinearLayout.LayoutParams(dp(30f), dp(30f)).apply {
                    marginStart = dp(8f)
                }
                setOnClickListener { dismissIncomingCallerId() }
            }
            addView(btnClose)
        }

        wrapper.addView(card)

        try {
            windowManager.addView(wrapper, wmParams)
            callerIdView = wrapper
            Log.i(TAG, "Displayed Inbound Caller ID overlay for $companyName")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to display Inbound Caller ID overlay", e)
        }
    }

    fun dismissIncomingCallerId() {
        callerIdView?.let {
            try {
                windowManager.removeView(it)
            } catch (_: Exception) {}
            callerIdView = null
        }
    }

    fun showPostCallHud(
        phoneNumber: String,
        sessionId: String?,
        companyName: String?,
        durationSeconds: Int
    ) {
        if (!hasOverlayPermission()) {
            Log.w(TAG, "Cannot show Mobile Disposition HUD: SYSTEM_ALERT_WINDOW not granted")
            return
        }

        dismissPostCallHud()

        val wmParams = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            else
                @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            y = dp(20f)
        }

        val targetName = companyName?.takeIf { it.isNotBlank() } ?: phoneNumber

        val wrapper = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f), 0, dp(12f), 0)
        }

        var pendingConfirmAction: (() -> Unit)? = null

        val tvConfirmPrompt = TextView(context).apply {
            setTextColor(Color.parseColor("#111111"))
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            setPadding(0, 0, 0, dp(8f))
        }

        val btnConfirmProceed = TextView(context).apply {
            text = "Confirm"
            setTextColor(Color.WHITE)
            textSize = 11.5f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            background = makeRoundedBg("#FF7700", radiusDp = 8f)
            setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }

        val confirmBox = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            background = makeRoundedBg("#FAF8F5", "#FF7700", radiusDp = 10f, strokeDp = 1f)
            setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(10f)
            }
        }

        val btnConfirmCancel = TextView(context).apply {
            text = "Cancel"
            setTextColor(Color.parseColor("#666258"))
            textSize = 11.5f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            background = makeRoundedBg("#FFFFFF", "#DCD5C4", radiusDp = 8f)
            setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(8f)
            }
            setOnClickListener {
                pendingConfirmAction = null
                confirmBox.visibility = View.GONE
            }
        }

        val confirmBtnRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            addView(btnConfirmCancel)
            addView(btnConfirmProceed)
        }
        confirmBox.addView(tvConfirmPrompt)
        confirmBox.addView(confirmBtnRow)

        val tvStatusFeedback = TextView(context).apply {
            setTextColor(Color.parseColor("#15803D"))
            textSize = 11.5f
            typeface = Typeface.DEFAULT_BOLD
            background = makeRoundedBg("#EAF7EF", "#BBF7D0", radiusDp = 8f)
            setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(10f)
            }
        }

        fun requestConfirm(promptText: String, confirmLabel: String, confirmColorHex: String = "#FF7700", onConfirmed: () -> Unit) {
            tvStatusFeedback.visibility = View.GONE
            tvConfirmPrompt.text = promptText
            btnConfirmProceed.text = confirmLabel
            btnConfirmProceed.isEnabled = true
            btnConfirmProceed.background = makeRoundedBg(confirmColorHex, radiusDp = 8f)
            pendingConfirmAction = onConfirmed
            btnConfirmProceed.setOnClickListener {
                val act = pendingConfirmAction ?: return@setOnClickListener
                pendingConfirmAction = null
                btnConfirmProceed.isEnabled = false
                confirmBox.visibility = View.GONE
                act.invoke()
            }
            confirmBox.visibility = View.VISIBLE
        }

        fun showStatusFeedback(message: String, isError: Boolean = false) {
            tvStatusFeedback.text = message
            if (isError) {
                tvStatusFeedback.setTextColor(Color.parseColor("#B91C1C"))
                tvStatusFeedback.background = makeRoundedBg("#FEF2F2", "#FECACA", radiusDp = 8f)
            } else {
                tvStatusFeedback.setTextColor(Color.parseColor("#15803D"))
                tvStatusFeedback.background = makeRoundedBg("#EAF7EF", "#BBF7D0", radiusDp = 8f)
            }
            tvStatusFeedback.visibility = View.VISIBLE
            Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
        }

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14f), dp(14f), dp(14f), dp(14f))
            background = makeRoundedBg("#FFFFFF", "#E5DFD3", radiusDp = 16f, strokeDp = 1f)
            elevation = dpF(12f)

            val headerRow = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )

                addView(makeDfMark())

                val titleCol = LinearLayout(context).apply {
                    orientation = LinearLayout.VERTICAL
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)

                    addView(TextView(context).apply {
                        text = "CALL COMPLETED"
                        setTextColor(Color.parseColor("#C2410C"))
                        textSize = 10f
                        typeface = Typeface.DEFAULT_BOLD
                    })
                    addView(TextView(context).apply {
                        text = targetName
                        setTextColor(Color.BLACK)
                        textSize = 15f
                        typeface = Typeface.DEFAULT_BOLD
                    })
                    addView(TextView(context).apply {
                        text = "${durationSeconds}s · Cloud DB Synced"
                        setTextColor(Color.parseColor("#666258"))
                        textSize = 11.5f
                    })
                }
                addView(titleCol)

                val btnClose = TextView(context).apply {
                    text = "✕"
                    setTextColor(Color.parseColor("#111111"))
                    textSize = 13f
                    typeface = Typeface.DEFAULT_BOLD
                    gravity = Gravity.CENTER
                    background = makeRoundedBg("#FAF8F5", "#E5DFD3", radiusDp = 8f)
                    layoutParams = LinearLayout.LayoutParams(dp(32f), dp(32f)).apply {
                        marginStart = dp(8f)
                    }
                    setOnClickListener { dismissPostCallHud() }
                }
                addView(btnClose)
            }
            addView(headerRow)
            addView(makeHairlineDivider())

            // Inline confirmation + status feedback areas
            addView(confirmBox)
            addView(tvStatusFeedback)

            addView(TextView(context).apply {
                text = "QUICK FOLLOW-UP"
                setTextColor(Color.parseColor("#8B8778"))
                textSize = 10f
                typeface = Typeface.DEFAULT_BOLD
                setPadding(0, 0, 0, dp(6f))
            })

            val waRow = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL

                val btnCatalog = createPillButton("Catalog", "#EAF7EF", "#15803D", "#BBF7D0") {
                    val msg = "Hello Team $targetName, thank you for speaking with D'furn Modular Systems. Here is our official commercial portfolio: https://dfurn.in"
                    requestConfirm(
                        promptText = "Send WhatsApp Catalog to $targetName ($phoneNumber)?",
                        confirmLabel = "Open WhatsApp",
                        confirmColorHex = "#15803D"
                    ) {
                        val launched = openWhatsApp(phoneNumber, msg)
                        if (launched) {
                            logOutreachInBackground(phoneNumber, "WHATSAPP", msg, "CATALOG_INTRO")
                            showStatusFeedback("✓ Opening WhatsApp Catalog for $targetName")
                        } else {
                            showStatusFeedback("WhatsApp is not installed on this device", isError = true)
                        }
                    }
                }
                val btnGreeting = createPillButton("Intro", "#000000", "#FFFFFF", "#000000") {
                    val msg = "Hello Team $targetName, reaching out from D'furn Modular Systems regarding your commercial modular furniture requirements."
                    requestConfirm(
                        promptText = "Send WhatsApp Intro to $targetName ($phoneNumber)?",
                        confirmLabel = "Open WhatsApp",
                        confirmColorHex = "#000000"
                    ) {
                        val launched = openWhatsApp(phoneNumber, msg)
                        if (launched) {
                            logOutreachInBackground(phoneNumber, "WHATSAPP", msg, "INTRO")
                            showStatusFeedback("✓ Opening WhatsApp Intro for $targetName")
                        } else {
                            showStatusFeedback("WhatsApp is not installed on this device", isError = true)
                        }
                    }
                }
                val btnSms = createPillButton("Missed SMS", "#FFF7ED", "#C2410C", "#FDBA74") {
                    requestConfirm(
                        promptText = "Send Missed Call SMS to $targetName ($phoneNumber)?",
                        confirmLabel = "Send SMS",
                        confirmColorHex = "#FF7700"
                    ) {
                        val opened = AutoSmsManager.sendMissedCallSms(
                            context = context,
                            rawPhone = phoneNumber,
                            manualOverride = true,
                            targetName = targetName
                        )
                        if (opened) {
                            showStatusFeedback("Opening Messages for $phoneNumber")
                        } else {
                            showStatusFeedback("Could not open Messages app", isError = true)
                        }
                    }
                }

                addView(btnCatalog)
                addView(createSpacer(6))
                addView(btnGreeting)
                addView(createSpacer(6))
                addView(btnSms)
            }
            addView(waRow)
            addView(makeHairlineDivider())

            addView(TextView(context).apply {
                text = "TAG CALL OUTCOME"
                setTextColor(Color.parseColor("#8B8778"))
                textSize = 10f
                typeface = Typeface.DEFAULT_BOLD
                setPadding(0, 0, 0, dp(6f))
            })

            val outcomes = listOf(
                Triple("INTERESTED_CATALOG", "Interested · Catalog", "#EAF7EF" to "#15803D"),
                Triple("QUOTE_REQUESTED", "Quote Requested", "#FFF7ED" to "#C2410C"),
                Triple("FOLLOW_UP", "Follow-Up Needed", "#FFF7ED" to "#C2410C"),
                Triple("GATEKEEPER", "Gatekeeper / Re-route", "#F4F1EC" to "#333333"),
                Triple("BUSY_CALLBACK", "Busy · Call Later", "#F4F1EC" to "#666258"),
                Triple("NOT_ICP", "Not a Fit / Wrong #", "#FEF2F2" to "#B91C1C")
            )

            val grid = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
            for (i in outcomes.indices step 2) {
                val row = LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                    setPadding(0, dp(3f), 0, dp(3f))
                }

                val item1 = outcomes[i]
                val btn1 = createOutcomeButton(item1.second, item1.third.first, item1.third.second) {
                    requestConfirm(
                        promptText = "Save outcome \"${item1.second}\" for $targetName?",
                        confirmLabel = "Save Outcome",
                        confirmColorHex = "#000000"
                    ) {
                        submitDisposition(sessionId, phoneNumber, item1.first, item1.second)
                    }
                }
                row.addView(btn1)

                if (i + 1 < outcomes.size) {
                    row.addView(createSpacer(6))
                    val item2 = outcomes[i + 1]
                    val btn2 = createOutcomeButton(item2.second, item2.third.first, item2.third.second) {
                        requestConfirm(
                            promptText = "Save outcome \"${item2.second}\" for $targetName?",
                            confirmLabel = "Save Outcome",
                            confirmColorHex = "#000000"
                        ) {
                            submitDisposition(sessionId, phoneNumber, item2.first, item2.second)
                        }
                    }
                    row.addView(btn2)
                }
                grid.addView(row)
            }
            addView(grid)
        }

        wrapper.addView(card)

        try {
            windowManager.addView(wrapper, wmParams)
            postCallHudView = wrapper
            Log.i(TAG, "Mobile Disposition HUD displayed on phone")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to display mobile Post-Call HUD", e)
        }
    }

    fun dismissPostCallHud() {
        postCallHudView?.let {
            try {
                windowManager.removeView(it)
            } catch (_: Exception) {}
            postCallHudView = null
        }
    }

    private fun logOutreachInBackground(phoneNumber: String, channel: String, message: String, templateType: String) {
        val cleanDigits = phoneNumber.replace("\\D".toRegex(), "")
        val fullPhone = if (cleanDigits.length == 10) "91$cleanDigits" else cleanDigits
        val repName = AuthSessionManager.getSession(context)?.name ?: "Field Sales Rep"
        scope.launch(Dispatchers.IO) {
            ApiClient.logOutreach(
                leadId = "PHONE-$fullPhone",
                channel = channel,
                recipientPhone = fullPhone,
                messageContent = message,
                templateType = templateType,
                repName = repName
            )
            ActivityLogger.logEvent(
                context = context,
                eventType = "${channel}_OPENED",
                description = "Dispatched $channel ($templateType) to $fullPhone via HUD"
            )
        }
    }

    private fun submitDisposition(sessionId: String?, phoneNumber: String, outcome: String, label: String) {
        scope.launch(Dispatchers.IO) {
            val res = ApiClient.submitDisposition(sessionId, phoneNumber, outcome, "Tagged via mobile overlay")
            ActivityLogger.logEvent(
                context = context,
                eventType = "STATUS_UPDATED",
                description = "Tagged call outcome [$outcome] for $phoneNumber"
            )
            scope.launch(Dispatchers.Main) {
                if (res.isSuccess) {
                    val queued = res.getOrNull() == "QUEUED_OFFLINE"
                    val msg = if (queued) "✓ Outcome queued offline (will sync): $label" else "✓ Outcome saved: $label"
                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(context, "Could not save outcome: ${res.exceptionOrNull()?.message ?: "Server error"}", Toast.LENGTH_LONG).show()
                }
                dismissPostCallHud()
                TelephonyService.log("Outcome [$outcome] ${if (res.isSuccess) "synced." else "failed: ${res.exceptionOrNull()?.message}"}")
            }
        }
    }

    private fun openWhatsApp(phoneNumber: String, message: String): Boolean {
        return try {
            val cleanDigits = phoneNumber.replace("\\D".toRegex(), "")
            val fullPhone = if (cleanDigits.length == 10) "91$cleanDigits" else cleanDigits
            val encodedMsg = URLEncoder.encode(message, "UTF-8")
            val uri = Uri.parse("https://api.whatsapp.com/send?phone=$fullPhone&text=$encodedMsg")
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Could not launch WhatsApp", e)
            false
        }
    }

    private fun createPillButton(
        text: String,
        bgHex: String,
        textHex: String,
        borderHex: String,
        onClick: () -> Unit
    ): TextView {
        return TextView(context).apply {
            this.text = text
            setTextColor(Color.parseColor(textHex))
            textSize = 11.5f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            background = makeRoundedBg(bgHex, borderHex, radiusDp = 8f)
            layoutParams = LinearLayout.LayoutParams(0, dp(36f), 1f)
            setOnClickListener { onClick() }
        }
    }

    private fun createOutcomeButton(text: String, bgHex: String, textHex: String, onClick: () -> Unit): TextView {
        val borderHex = when (bgHex.uppercase()) {
            "#EAF7EF" -> "#BBF7D0"
            "#FFF7ED" -> "#FDBA74"
            "#FEF2F2" -> "#FECACA"
            else -> "#DCD5C4"
        }
        return TextView(context).apply {
            this.text = text
            setTextColor(Color.parseColor(textHex))
            textSize = 11f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            background = makeRoundedBg(bgHex, borderHex, radiusDp = 8f)
            layoutParams = LinearLayout.LayoutParams(0, dp(36f), 1f)
            setOnClickListener { onClick() }
        }
    }

    private fun createSpacer(widthDp: Int): View {
        return View(context).apply {
            layoutParams = LinearLayout.LayoutParams(dp(widthDp.toFloat()), LinearLayout.LayoutParams.MATCH_PARENT)
        }
    }

    fun hasOverlayPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Settings.canDrawOverlays(context)
        } else {
            true
        }
    }
}
