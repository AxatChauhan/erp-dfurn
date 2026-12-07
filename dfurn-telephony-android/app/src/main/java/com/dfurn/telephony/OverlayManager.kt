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
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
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
            y = 140
        }

        val container = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(36, 28, 28, 28)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#111111"))
                cornerRadius = 32f
                setStroke(2, Color.parseColor("#FF7700"))
            }
            elevation = 24f

            val textCol = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)

                val tvBadge = TextView(context).apply {
                    text = "D'FURN FIELD CRM · PROSPECT CALL"
                    setTextColor(Color.parseColor("#FF7700"))
                    textSize = 10f
                    typeface = Typeface.DEFAULT_BOLD
                }

                val tvCompany = TextView(context).apply {
                    text = companyName
                    setTextColor(Color.WHITE)
                    textSize = 18f
                    typeface = Typeface.DEFAULT_BOLD
                    setPadding(0, 4, 0, 2)
                }

                val tvSubtitle = TextView(context).apply {
                    val cleanPerson = contactPerson?.trim()
                    val showPerson = !cleanPerson.isNullOrBlank() &&
                        !cleanPerson.equals("Decision Maker", ignoreCase = true)
                    val personTag = if (showPerson) "$cleanPerson · " else ""
                    text = "$personTag$businessTitle"
                    setTextColor(Color.parseColor("#D4D4D8"))
                    textSize = 13f
                }

                addView(tvBadge)
                addView(tvCompany)
                addView(tvSubtitle)
            }
            addView(textCol)

            val btnClose = Button(context).apply {
                text = "✕"
                setTextColor(Color.parseColor("#A1A1AA"))
                background = null
                textSize = 16f
                setOnClickListener { dismissIncomingCallerId() }
            }
            addView(btnClose)
        }

        try {
            windowManager.addView(container, wmParams)
            callerIdView = container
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
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            y = 60
        }

        val targetName = companyName?.takeIf { it.isNotBlank() } ?: phoneNumber

        val container = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 28, 32, 28)
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadius = 40f
                setStroke(2, Color.parseColor("#E4E4E7"))
            }
            elevation = 30f

            val headerRow = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )

                val titleCol = LinearLayout(context).apply {
                    orientation = LinearLayout.VERTICAL
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)

                    val tvTitle = TextView(context).apply {
                        text = "Call Completed: $targetName"
                        setTextColor(Color.BLACK)
                        textSize = 15f
                        typeface = Typeface.DEFAULT_BOLD
                    }
                    val tvSub = TextView(context).apply {
                        text = "Duration: ${durationSeconds}s · Auto-synced to Cloud DB"
                        setTextColor(Color.parseColor("#71717A"))
                        textSize = 11.5f
                    }
                    addView(tvTitle)
                    addView(tvSub)
                }
                addView(titleCol)

                val btnClose = Button(context).apply {
                    text = "✕"
                    setTextColor(Color.parseColor("#71717A"))
                    background = null
                    textSize = 14f
                    setOnClickListener { dismissPostCallHud() }
                }
                addView(btnClose)
            }
            addView(headerRow)

            val waRow = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(0, 16, 0, 12)
                gravity = Gravity.CENTER_VERTICAL

                val btnCatalog = createPillButton("📄 Catalog", "#22C55E", Color.WHITE) {
                    openWhatsApp(
                        phoneNumber,
                        "Hello Team $targetName, thank you for speaking with D'furn Modular Systems. Here is our official commercial portfolio: https://dfurn.in"
                    )
                }
                val btnGreeting = createPillButton("👋 Intro", "#000000", Color.WHITE) {
                    openWhatsApp(
                        phoneNumber,
                        "Hello Team $targetName, reaching out from D'furn Modular Systems regarding your commercial modular furniture requirements."
                    )
                }
                val btnSms = createPillButton("✉ Missed SMS", "#EA580C", Color.WHITE) {
                    AutoSmsManager.sendMissedCallSms(context, phoneNumber)
                }

                addView(btnCatalog)
                addView(createSpacer(8))
                addView(btnGreeting)
                addView(createSpacer(8))
                addView(btnSms)
            }
            addView(waRow)

            val outcomes = listOf(
                Triple("INTERESTED_CATALOG", "Interested · Send Catalog", "#DCFCE7" to "#166534"),
                Triple("QUOTE_REQUESTED", "Quote Requested", "#FEF3C7" to "#92400E"),
                Triple("FOLLOW_UP", "Follow Up Needed", "#FEF08A" to "#854D0E"),
                Triple("GATEKEEPER", "Gatekeeper / Re-route", "#F1F5F9" to "#334155"),
                Triple("BUSY_CALLBACK", "Busy / Call Later", "#F3F4F6" to "#374151"),
                Triple("NOT_ICP", "Not a Fit / Wrong #", "#FEE2E2" to "#991B1B")
            )

            val grid = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
            for (i in outcomes.indices step 2) {
                val row = LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                    setPadding(0, 4, 0, 4)
                }

                val item1 = outcomes[i]
                val btn1 = createOutcomeButton(item1.second, item1.third.first, item1.third.second) {
                    submitDisposition(sessionId, phoneNumber, item1.first)
                }
                row.addView(btn1)

                if (i + 1 < outcomes.size) {
                    row.addView(createSpacer(8))
                    val item2 = outcomes[i + 1]
                    val btn2 = createOutcomeButton(item2.second, item2.third.first, item2.third.second) {
                        submitDisposition(sessionId, phoneNumber, item2.first)
                    }
                    row.addView(btn2)
                }
                grid.addView(row)
            }
            addView(grid)
        }

        try {
            windowManager.addView(container, wmParams)
            postCallHudView = container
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

    private fun submitDisposition(sessionId: String?, phoneNumber: String, outcome: String) {
        scope.launch(Dispatchers.IO) {
            ApiClient.submitDisposition(sessionId, phoneNumber, outcome, "Tagged via mobile overlay")
            ActivityLogger.logEvent(
                context = context,
                eventType = "STATUS_UPDATED",
                description = "Tagged call outcome [$outcome] for $phoneNumber"
            )
            scope.launch(Dispatchers.Main) {
                dismissPostCallHud()
                TelephonyService.log("Outcome [$outcome] saved directly to Cloud DB.")
            }
        }
    }

    private fun openWhatsApp(phoneNumber: String, message: String) {
        try {
            val cleanDigits = phoneNumber.replace("\\D".toRegex(), "")
            val fullPhone = if (cleanDigits.length == 10) "91$cleanDigits" else cleanDigits
            val encodedMsg = URLEncoder.encode(message, "UTF-8")
            val uri = Uri.parse("https://wa.me/$fullPhone?text=$encodedMsg")
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
        } catch (e: Exception) {
            Log.e(TAG, "Could not launch WhatsApp", e)
        }
    }

    private fun createPillButton(text: String, bgColorHex: String, textColor: Int, onClick: () -> Unit): Button {
        return Button(context).apply {
            this.text = text
            setTextColor(textColor)
            textSize = 11.5f
            typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply {
                setColor(Color.parseColor(bgColorHex))
                cornerRadius = 24f
            }
            layoutParams = LinearLayout.LayoutParams(0, 88, 1f)
            setOnClickListener { onClick() }
        }
    }

    private fun createOutcomeButton(text: String, bgHex: String, textHex: String, onClick: () -> Unit): Button {
        return Button(context).apply {
            this.text = text
            setTextColor(Color.parseColor(textHex))
            textSize = 10.5f
            typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply {
                setColor(Color.parseColor(bgHex))
                cornerRadius = 16f
                setStroke(1, Color.parseColor(textHex))
            }
            layoutParams = LinearLayout.LayoutParams(0, 96, 1f)
            setOnClickListener { onClick() }
        }
    }

    private fun createSpacer(widthDp: Int): View {
        return View(context).apply {
            layoutParams = LinearLayout.LayoutParams(widthDp, LinearLayout.LayoutParams.MATCH_PARENT)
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
