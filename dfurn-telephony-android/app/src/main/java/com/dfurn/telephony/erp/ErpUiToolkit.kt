package com.dfurn.telephony.erp

import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.net.Uri
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.TypedValue
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import android.widget.CheckBox
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.widget.NestedScrollView
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.dfurn.telephony.R
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import java.io.File
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

data class ErpKpiSpec(
    val id: String,
    val label: String,
    val value: String,
    val isActive: Boolean = false,
    val accentColorRes: Int = R.color.dfurn_black,
    val onClick: (() -> Unit)? = null
)

data class ErpSegmentSpec(
    val id: String,
    val label: String,
    val showDot: Boolean = false,
    val isSelected: Boolean = false,
    val onSelect: () -> Unit
)

data class ErpChipSpec(
    val id: String,
    val label: String,
    val isSelected: Boolean = false,
    val onSelect: () -> Unit
)

enum class ErpBadgeTone {
    BLACK, GREEN, ORANGE, BLUE, PURPLE, RED, NEUTRAL
}

data class ErpCardAction(
    val label: String,
    val isPrimary: Boolean = false,
    val isDanger: Boolean = false,
    val onClick: () -> Unit
)

data class ErpCardModel(
    val id: String,
    val title: String,
    val metaLine: String,
    val primaryPill: String? = null,
    val primaryPillTone: ErpBadgeTone = ErpBadgeTone.BLACK,
    val secondaryBadge: String? = null,
    val secondaryBadgeTone: ErpBadgeTone = ErpBadgeTone.NEUTRAL,
    val leftValue: String = "",
    val rightValue: String = "",
    val bodyLine: String? = null,
    val isStarred: Boolean = false,
    val actions: List<ErpCardAction> = emptyList(),
    val onCardClick: () -> Unit
)

class ErpCardAdapter : RecyclerView.Adapter<ErpCardAdapter.VH>() {
    private val items = mutableListOf<ErpCardModel>()

    fun submit(list: List<ErpCardModel>) {
        items.clear()
        items.addAll(list)
        notifyDataSetChanged()
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
        val v = LayoutInflater.from(parent.context).inflate(R.layout.item_erp_card, parent, false)
        return VH(v)
    }

    override fun getItemCount(): Int = items.size

    override fun onBindViewHolder(holder: VH, position: Int) {
        holder.bind(items[position])
    }

    class VH(itemView: View) : RecyclerView.ViewHolder(itemView) {
        private val ivStar: ImageView = itemView.findViewById(R.id.ivErpStar)
        private val tvTitle: TextView = itemView.findViewById(R.id.tvErpTitle)
        private val tvSecondary: TextView = itemView.findViewById(R.id.tvErpSecondaryBadge)
        private val tvPrimary: TextView = itemView.findViewById(R.id.tvErpPrimaryPill)
        private val tvMeta: TextView = itemView.findViewById(R.id.tvErpMetaLine)
        private val llMetrics: LinearLayout = itemView.findViewById(R.id.llErpMetricsRow)
        private val tvLeft: TextView = itemView.findViewById(R.id.tvErpLeftValue)
        private val tvRight: TextView = itemView.findViewById(R.id.tvErpRightValue)
        private val tvBody: TextView = itemView.findViewById(R.id.tvErpBodyLine)
        private val llActions: LinearLayout = itemView.findViewById(R.id.llErpActions)

        fun bind(model: ErpCardModel) {
            val ctx = itemView.context
            ivStar.visibility = if (model.isStarred) View.VISIBLE else View.GONE
            tvTitle.text = model.title
            tvMeta.text = model.metaLine

            if (!model.secondaryBadge.isNullOrBlank()) {
                tvSecondary.visibility = View.VISIBLE
                tvSecondary.text = model.secondaryBadge
                ErpUiUtils.applyPillTone(ctx, tvSecondary, model.secondaryBadgeTone, outlined = true)
            } else {
                tvSecondary.visibility = View.GONE
            }

            if (!model.primaryPill.isNullOrBlank()) {
                tvPrimary.visibility = View.VISIBLE
                tvPrimary.text = model.primaryPill
                ErpUiUtils.applyPillTone(ctx, tvPrimary, model.primaryPillTone, outlined = false)
            } else {
                tvPrimary.visibility = View.GONE
            }

            if (model.leftValue.isBlank() && model.rightValue.isBlank()) {
                llMetrics.visibility = View.GONE
            } else {
                llMetrics.visibility = View.VISIBLE
                tvLeft.text = model.leftValue
                tvRight.text = model.rightValue
            }

            if (!model.bodyLine.isNullOrBlank()) {
                tvBody.visibility = View.VISIBLE
                tvBody.text = model.bodyLine
            } else {
                tvBody.visibility = View.GONE
            }

            llActions.removeAllViews()
            if (model.actions.isEmpty()) {
                llActions.visibility = View.GONE
            } else {
                llActions.visibility = View.VISIBLE
                model.actions.forEachIndexed { index, action ->
                    val btn = MaterialButton(
                        ctx,
                        null,
                        if (action.isPrimary || action.isDanger) {
                            com.google.android.material.R.attr.materialButtonStyle
                        } else {
                            com.google.android.material.R.attr.materialButtonOutlinedStyle
                        }
                    ).apply {
                        text = action.label
                        isAllCaps = false
                        textSize = 11.5f
                        minHeight = 0
                        minimumHeight = 0
                        minWidth = 0
                        minimumWidth = 0
                        insetTop = 0
                        insetBottom = 0
                        cornerRadius = ErpUiUtils.dp(ctx, 8)
                        setPadding(ErpUiUtils.dp(ctx, 10), ErpUiUtils.dp(ctx, 6), ErpUiUtils.dp(ctx, 10), ErpUiUtils.dp(ctx, 6))
                        when {
                            action.isDanger -> {
                                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_card))
                                backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(ctx, R.color.dfurn_red))
                            }
                            action.isPrimary -> {
                                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_card))
                                backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(ctx, R.color.dfurn_orange))
                            }
                            else -> {
                                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_text_primary))
                                strokeColor = ColorStateList.valueOf(ContextCompat.getColor(ctx, R.color.dfurn_border))
                                strokeWidth = ErpUiUtils.dp(ctx, 1)
                            }
                        }
                        val lp = LinearLayout.LayoutParams(
                            LinearLayout.LayoutParams.WRAP_CONTENT,
                            ErpUiUtils.dp(ctx, 32)
                        )
                        if (index > 0) lp.marginStart = ErpUiUtils.dp(ctx, 6)
                        layoutParams = lp
                        setOnClickListener { action.onClick() }
                    }
                    llActions.addView(btn)
                }
            }

            itemView.setOnClickListener { model.onCardClick() }
        }
    }
}

class ErpModuleShellHolder(val root: View) {
    val tvTitle: TextView = root.findViewById(R.id.tvModuleTitle)
    val tvSubtitle: TextView = root.findViewById(R.id.tvModuleSubtitle)
    val btnRefresh: MaterialButton = root.findViewById(R.id.btnModuleRefresh)
    val btnPrimaryAction: MaterialButton = root.findViewById(R.id.btnModulePrimaryAction)
    val llSegmentContainer: LinearLayout = root.findViewById(R.id.llSegmentContainer)
    val llSegmentShell: LinearLayout = root.findViewById(R.id.llSegmentShell)
    val hsvKpiStrip: HorizontalScrollView = root.findViewById(R.id.hsvKpiStrip)
    val llKpiStrip: LinearLayout = root.findViewById(R.id.llKpiStrip)
    val llSearchBar: LinearLayout = root.findViewById(R.id.llSearchBar)
    val etSearch: EditText = root.findViewById(R.id.etModuleSearch)
    val btnClearSearch: TextView = root.findViewById(R.id.btnClearSearch)
    val hsvFilterChips: HorizontalScrollView = root.findViewById(R.id.hsvFilterChips)
    val llFilterChips: LinearLayout = root.findViewById(R.id.llFilterChips)
    val pbLoading: ProgressBar = root.findViewById(R.id.pbErpLoading)
    val rvItems: RecyclerView = root.findViewById(R.id.rvErpItems)
    val nsvCustom: NestedScrollView = root.findViewById(R.id.nsvErpCustom)
    val llCustomSections: LinearLayout = root.findViewById(R.id.llErpCustomSections)
    val llEmpty: LinearLayout = root.findViewById(R.id.llErpEmpty)
    val tvEmptyTitle: TextView = root.findViewById(R.id.tvErpEmptyTitle)
    val tvEmptySubtitle: TextView = root.findViewById(R.id.tvErpEmptySubtitle)
    val btnRetry: MaterialButton = root.findViewById(R.id.btnErpRetry)
    val adapter = ErpCardAdapter()

    private var searchWatcher: TextWatcher? = null

    init {
        rvItems.layoutManager = LinearLayoutManager(root.context)
        rvItems.adapter = adapter
    }

    fun configureHeader(
        title: String,
        subtitle: String,
        primaryActionLabel: String? = null,
        onPrimaryAction: (() -> Unit)? = null,
        onRefresh: () -> Unit
    ) {
        tvTitle.text = title
        tvSubtitle.text = subtitle
        btnRefresh.setOnClickListener { onRefresh() }
        btnRetry.setOnClickListener { onRefresh() }
        if (!primaryActionLabel.isNullOrBlank() && onPrimaryAction != null) {
            btnPrimaryAction.visibility = View.VISIBLE
            btnPrimaryAction.text = primaryActionLabel
            btnPrimaryAction.setOnClickListener { onPrimaryAction() }
        } else {
            btnPrimaryAction.visibility = View.GONE
            btnPrimaryAction.setOnClickListener(null)
        }
    }

    fun setLoading(loading: Boolean) {
        pbLoading.visibility = if (loading) View.VISIBLE else View.GONE
    }

    fun setSegments(segments: List<ErpSegmentSpec>) {
        val ctx = root.context
        llSegmentShell.removeAllViews()
        if (segments.isEmpty()) {
            llSegmentContainer.visibility = View.GONE
            return
        }
        llSegmentContainer.visibility = View.VISIBLE
        segments.forEach { seg ->
            val segView = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = android.view.Gravity.CENTER
                isClickable = true
                isFocusable = true
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f)
                if (seg.isSelected) {
                    setBackgroundResource(R.drawable.bg_segmented_active)
                } else {
                    background = null
                }
                setOnClickListener { seg.onSelect() }
            }
            val labelTv = TextView(ctx).apply {
                text = seg.label
                textSize = 12f
                setTypeface(null, Typeface.BOLD)
                setTextColor(
                    ContextCompat.getColor(
                        ctx,
                        if (seg.isSelected) R.color.dfurn_card else R.color.dfurn_text_secondary
                    )
                )
            }
            segView.addView(labelTv)
            if (seg.showDot && seg.isSelected) {
                val dot = View(ctx).apply {
                    setBackgroundResource(R.drawable.dot_orange)
                    val dp6 = ErpUiUtils.dp(ctx, 6)
                    layoutParams = LinearLayout.LayoutParams(dp6, dp6).apply {
                        marginStart = ErpUiUtils.dp(ctx, 5)
                    }
                }
                segView.addView(dot)
            }
            llSegmentShell.addView(segView)
        }
    }

    fun setKpis(kpis: List<ErpKpiSpec>) {
        val ctx = root.context
        llKpiStrip.removeAllViews()
        if (kpis.isEmpty()) {
            hsvKpiStrip.visibility = View.GONE
            return
        }
        hsvKpiStrip.visibility = View.VISIBLE
        kpis.forEachIndexed { idx, kpi ->
            val card = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                setBackgroundResource(if (kpi.isActive) R.drawable.bg_kpi_active else R.drawable.bg_kpi_normal)
                setPadding(
                    ErpUiUtils.dp(ctx, 12),
                    ErpUiUtils.dp(ctx, 10),
                    ErpUiUtils.dp(ctx, 14),
                    ErpUiUtils.dp(ctx, 10)
                )
                minimumWidth = ErpUiUtils.dp(ctx, 96)
                val lp = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
                if (idx > 0) lp.marginStart = ErpUiUtils.dp(ctx, 8)
                layoutParams = lp
                if (kpi.onClick != null) {
                    isClickable = true
                    isFocusable = true
                    setOnClickListener { kpi.onClick.invoke() }
                }
            }
            val valTv = TextView(ctx).apply {
                text = kpi.value
                textSize = 16f
                setTypeface(null, Typeface.BOLD)
                setTextColor(ContextCompat.getColor(ctx, kpi.accentColorRes))
            }
            val lblTv = TextView(ctx).apply {
                text = kpi.label
                textSize = 10.5f
                setTextColor(ContextCompat.getColor(ctx, R.color.dfurn_text_muted))
            }
            card.addView(valTv)
            card.addView(lblTv)
            llKpiStrip.addView(card)
        }
    }

    fun enableSearch(hint: String, onQueryChanged: (String) -> Unit) {
        llSearchBar.visibility = View.VISIBLE
        etSearch.hint = hint
        searchWatcher?.let { etSearch.removeTextChangedListener(it) }
        val watcher = object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                val q = s?.toString().orEmpty()
                btnClearSearch.visibility = if (q.isNotEmpty()) View.VISIBLE else View.GONE
                onQueryChanged(q)
            }
            override fun afterTextChanged(s: Editable?) {}
        }
        searchWatcher = watcher
        etSearch.addTextChangedListener(watcher)
        btnClearSearch.setOnClickListener { etSearch.setText("") }
    }

    fun hideSearch() {
        llSearchBar.visibility = View.GONE
    }

    fun setChips(chips: List<ErpChipSpec>) {
        val ctx = root.context
        llFilterChips.removeAllViews()
        if (chips.isEmpty()) {
            hsvFilterChips.visibility = View.GONE
            return
        }
        hsvFilterChips.visibility = View.VISIBLE
        chips.forEachIndexed { idx, chip ->
            val tv = TextView(ctx).apply {
                text = chip.label
                textSize = 11.5f
                setTypeface(null, Typeface.BOLD)
                setBackgroundResource(if (chip.isSelected) R.drawable.bg_chip_selected else R.drawable.bg_chip_unselected)
                setTextColor(
                    ContextCompat.getColor(
                        ctx,
                        if (chip.isSelected) R.color.dfurn_card else R.color.dfurn_text_secondary
                    )
                )
                setPadding(
                    ErpUiUtils.dp(ctx, 12),
                    ErpUiUtils.dp(ctx, 6),
                    ErpUiUtils.dp(ctx, 12),
                    ErpUiUtils.dp(ctx, 6)
                )
                isClickable = true
                isFocusable = true
                val lp = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
                if (idx > 0) lp.marginStart = ErpUiUtils.dp(ctx, 6)
                layoutParams = lp
                setOnClickListener { chip.onSelect() }
            }
            llFilterChips.addView(tv)
        }
    }

    fun showList(
        items: List<ErpCardModel>,
        emptyTitle: String = "No records found",
        emptySubtitle: String = "Try changing filters or tap Refresh."
    ) {
        nsvCustom.visibility = View.GONE
        adapter.submit(items)
        if (items.isEmpty()) {
            rvItems.visibility = View.GONE
            llEmpty.visibility = View.VISIBLE
            tvEmptyTitle.text = emptyTitle
            tvEmptySubtitle.text = emptySubtitle
        } else {
            rvItems.visibility = View.VISIBLE
            llEmpty.visibility = View.GONE
        }
    }

    fun showCustomSections(build: (LinearLayout) -> Unit) {
        rvItems.visibility = View.GONE
        llEmpty.visibility = View.GONE
        nsvCustom.visibility = View.VISIBLE
        llCustomSections.removeAllViews()
        build(llCustomSections)
    }

    fun showError(message: String) {
        nsvCustom.visibility = View.GONE
        rvItems.visibility = View.GONE
        llEmpty.visibility = View.VISIBLE
        tvEmptyTitle.text = "Unable to load"
        tvEmptySubtitle.text = ErpUiUtils.sanitizeText(message)
    }
}

class ErpSheetBuilder(private val context: Context) {
    private val rootView = LayoutInflater.from(context).inflate(R.layout.dialog_erp_bottom_sheet, null)
    val dialog = BottomSheetDialog(context)
    private val tvCode: TextView = rootView.findViewById(R.id.tvErpSheetCode)
    private val tvTitle: TextView = rootView.findViewById(R.id.tvErpSheetTitle)
    private val tvSubtitle: TextView = rootView.findViewById(R.id.tvErpSheetSubtitle)
    private val btnClose: MaterialButton = rootView.findViewById(R.id.btnErpSheetClose)
    private val llBody: LinearLayout = rootView.findViewById(R.id.llErpSheetBody)
    private val llFooter: LinearLayout = rootView.findViewById(R.id.llErpSheetFooter)

    init {
        dialog.setContentView(rootView)
        btnClose.setOnClickListener { dialog.dismiss() }
    }

    fun setHeader(code: String?, title: String, subtitle: String? = null): ErpSheetBuilder {
        if (!code.isNullOrBlank()) {
            tvCode.visibility = View.VISIBLE
            tvCode.text = code
        }
        tvTitle.text = ErpUiUtils.sanitizeText(title)
        if (!subtitle.isNullOrBlank()) {
            tvSubtitle.visibility = View.VISIBLE
            tvSubtitle.text = ErpUiUtils.sanitizeText(subtitle)
        }
        return this
    }

    fun addSectionCard(title: String, buildContent: (LinearLayout) -> Unit): ErpSheetBuilder {
        val card = MaterialCardView(context).apply {
            radius = ErpUiUtils.dp(context, 12).toFloat()
            cardElevation = 0f
            strokeWidth = ErpUiUtils.dp(context, 1)
            strokeColor = ContextCompat.getColor(context, R.color.dfurn_border)
            setCardBackgroundColor(ContextCompat.getColor(context, R.color.dfurn_card))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = ErpUiUtils.dp(context, 12)
            }
        }
        val inner = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            val p = ErpUiUtils.dp(context, 14)
            setPadding(p, p, p, p)
        }
        val header = TextView(context).apply {
            text = title.uppercase(Locale.US)
            textSize = 10.5f
            setTypeface(null, Typeface.BOLD)
            setTextColor(ContextCompat.getColor(context, R.color.dfurn_text_muted))
            setPadding(0, 0, 0, ErpUiUtils.dp(context, 8))
        }
        inner.addView(header)
        buildContent(inner)
        card.addView(inner)
        llBody.addView(card)
        return this
    }

    fun addKeyValueRow(parent: LinearLayout, key: String, value: String) {
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, ErpUiUtils.dp(context, 3), 0, ErpUiUtils.dp(context, 3))
        }
        val kTv = TextView(context).apply {
            text = key
            textSize = 12f
            setTextColor(ContextCompat.getColor(context, R.color.dfurn_text_muted))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 0.42f)
        }
        val vTv = TextView(context).apply {
            text = ErpUiUtils.sanitizeText(value.ifBlank { "-" })
            textSize = 12.5f
            setTypeface(null, Typeface.BOLD)
            setTextColor(ContextCompat.getColor(context, R.color.dfurn_text_ink))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 0.58f)
        }
        row.addView(kTv)
        row.addView(vTv)
        parent.addView(row)
    }

    fun addTextInput(
        parent: LinearLayout,
        label: String,
        initial: String = "",
        hint: String = "",
        inputType: Int = InputType.TYPE_CLASS_TEXT,
        minLines: Int = 1
    ): EditText {
        val lbl = TextView(context).apply {
            text = label
            textSize = 11.5f
            setTypeface(null, Typeface.BOLD)
            setTextColor(ContextCompat.getColor(context, R.color.dfurn_text_secondary))
            setPadding(0, ErpUiUtils.dp(context, 6), 0, ErpUiUtils.dp(context, 4))
        }
        val et = EditText(context).apply {
            setText(initial)
            this.hint = hint
            this.inputType = inputType
            if (minLines > 1) {
                this.minLines = minLines
                this.isSingleLine = false
                gravity = android.view.Gravity.TOP or android.view.Gravity.START
            }
            textSize = 13f
            setTextColor(ContextCompat.getColor(context, R.color.dfurn_black))
            setHintTextColor(ContextCompat.getColor(context, R.color.dfurn_text_muted))
            setBackgroundResource(R.drawable.bg_input_outline)
            setPadding(
                ErpUiUtils.dp(context, 12),
                ErpUiUtils.dp(context, 10),
                ErpUiUtils.dp(context, 12),
                ErpUiUtils.dp(context, 10)
            )
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = ErpUiUtils.dp(context, 6)
            }
        }
        parent.addView(lbl)
        parent.addView(et)
        return et
    }

    fun addSpinner(
        parent: LinearLayout,
        label: String,
        options: List<String>,
        selected: String? = null
    ): Spinner {
        val lbl = TextView(context).apply {
            text = label
            textSize = 11.5f
            setTypeface(null, Typeface.BOLD)
            setTextColor(ContextCompat.getColor(context, R.color.dfurn_text_secondary))
            setPadding(0, ErpUiUtils.dp(context, 6), 0, ErpUiUtils.dp(context, 4))
        }
        val spinner = Spinner(context).apply {
            setBackgroundResource(R.drawable.bg_input_outline)
            setPadding(
                ErpUiUtils.dp(context, 8),
                ErpUiUtils.dp(context, 4),
                ErpUiUtils.dp(context, 8),
                ErpUiUtils.dp(context, 4)
            )
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                ErpUiUtils.dp(context, 42)
            ).apply {
                bottomMargin = ErpUiUtils.dp(context, 6)
            }
        }
        val adapter = ArrayAdapter(context, android.R.layout.simple_spinner_dropdown_item, options)
        spinner.adapter = adapter
        if (!selected.isNullOrBlank()) {
            val idx = options.indexOfFirst { it.equals(selected, ignoreCase = true) }
            if (idx >= 0) spinner.setSelection(idx)
        }
        parent.addView(lbl)
        parent.addView(spinner)
        return spinner
    }

    fun addCheckbox(parent: LinearLayout, label: String, checked: Boolean = false): CheckBox {
        val cb = CheckBox(context).apply {
            text = ErpUiUtils.sanitizeText(label)
            isChecked = checked
            textSize = 12.5f
            setTextColor(ContextCompat.getColor(context, R.color.dfurn_text_primary))
        }
        parent.addView(cb)
        return cb
    }

    fun addActionButton(
        parent: LinearLayout,
        label: String,
        tone: ErpBadgeTone = ErpBadgeTone.ORANGE,
        outlined: Boolean = false,
        onClick: () -> Unit
    ): MaterialButton {
        val btn = MaterialButton(
            context,
            null,
            if (outlined) com.google.android.material.R.attr.materialButtonOutlinedStyle
            else com.google.android.material.R.attr.materialButtonStyle
        ).apply {
            text = label
            isAllCaps = false
            textSize = 13f
            setTypeface(null, Typeface.BOLD)
            cornerRadius = ErpUiUtils.dp(context, 10)
            if (outlined) {
                setTextColor(ContextCompat.getColor(context, R.color.dfurn_black))
                strokeColor = ColorStateList.valueOf(ContextCompat.getColor(context, R.color.dfurn_border))
                strokeWidth = ErpUiUtils.dp(context, 1)
            } else {
                val bgColor = when (tone) {
                    ErpBadgeTone.ORANGE -> R.color.dfurn_orange
                    ErpBadgeTone.GREEN -> R.color.dfurn_green_solid
                    ErpBadgeTone.RED -> R.color.dfurn_red
                    else -> R.color.dfurn_black
                }
                setTextColor(ContextCompat.getColor(context, R.color.dfurn_card))
                backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(context, bgColor))
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                ErpUiUtils.dp(context, 44)
            ).apply {
                topMargin = ErpUiUtils.dp(context, 6)
            }
            setOnClickListener { onClick() }
        }
        parent.addView(btn)
        return btn
    }

    fun addFooterButton(
        label: String,
        tone: ErpBadgeTone = ErpBadgeTone.BLACK,
        outlined: Boolean = false,
        onClick: () -> Unit
    ): MaterialButton {
        llFooter.visibility = View.VISIBLE
        val btn = MaterialButton(
            context,
            null,
            if (outlined) com.google.android.material.R.attr.materialButtonOutlinedStyle
            else com.google.android.material.R.attr.materialButtonStyle
        ).apply {
            text = label
            isAllCaps = false
            textSize = 13f
            setTypeface(null, Typeface.BOLD)
            cornerRadius = ErpUiUtils.dp(context, 10)
            if (outlined) {
                setTextColor(ContextCompat.getColor(context, R.color.dfurn_black))
                strokeColor = ColorStateList.valueOf(ContextCompat.getColor(context, R.color.dfurn_border))
                strokeWidth = ErpUiUtils.dp(context, 1)
            } else {
                val bgColor = when (tone) {
                    ErpBadgeTone.ORANGE -> R.color.dfurn_orange
                    ErpBadgeTone.GREEN -> R.color.dfurn_green_solid
                    ErpBadgeTone.RED -> R.color.dfurn_red
                    else -> R.color.dfurn_black
                }
                setTextColor(ContextCompat.getColor(context, R.color.dfurn_card))
                backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(context, bgColor))
            }
            val lp = LinearLayout.LayoutParams(0, ErpUiUtils.dp(context, 44), 1f)
            if (llFooter.childCount > 0) lp.marginStart = ErpUiUtils.dp(context, 8)
            layoutParams = lp
            setOnClickListener { onClick() }
        }
        llFooter.addView(btn)
        return btn
    }

    fun show(expanded: Boolean = true) {
        dialog.show()
        if (expanded) {
            dialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
            dialog.behavior.skipCollapsed = true
        }
    }
}

object ErpUiUtils {
    private val inrFormat: NumberFormat = NumberFormat.getCurrencyInstance(Locale("en", "IN")).apply {
        maximumFractionDigits = 0
    }

    fun dp(context: Context, value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            context.resources.displayMetrics
        ).toInt()
    }

    fun sanitizeText(raw: String?): String {
        if (raw.isNullOrBlank()) return ""
        return raw.replace("\u2014", "-").replace("—", "-")
    }

    fun formatInr(amount: Double?): String {
        val v = amount ?: 0.0
        return inrFormat.format(v)
    }

    fun formatDateIst(iso: String?): String {
        if (iso.isNullOrBlank() || iso == "null") return "-"
        val patterns = listOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd'T'HH:mm:ssXXX",
            "yyyy-MM-dd"
        )
        for (p in patterns) {
            try {
                val parser = SimpleDateFormat(p, Locale.US).apply {
                    timeZone = TimeZone.getTimeZone("UTC")
                }
                val date = parser.parse(iso)
                if (date != null) {
                    val out = SimpleDateFormat("dd MMM, hh:mm a", Locale.US).apply {
                        timeZone = TimeZone.getTimeZone("Asia/Kolkata")
                    }
                    return out.format(date)
                }
            } catch (_: Exception) {}
        }
        return iso.take(16)
    }

    fun applyPillTone(ctx: Context, tv: TextView, tone: ErpBadgeTone, outlined: Boolean) {
        val (bgRes, textRes) = when (tone) {
            ErpBadgeTone.BLACK -> R.color.dfurn_black to R.color.dfurn_card
            ErpBadgeTone.GREEN -> R.color.dfurn_green_light to R.color.dfurn_green
            ErpBadgeTone.ORANGE -> R.color.dfurn_orange_bg to R.color.dfurn_orange
            ErpBadgeTone.BLUE -> R.color.dfurn_blue_bg to R.color.dfurn_blue_text
            ErpBadgeTone.PURPLE -> R.color.dfurn_purple_bg to R.color.dfurn_purple_text
            ErpBadgeTone.RED -> R.color.dfurn_red_bg to R.color.dfurn_red
            ErpBadgeTone.NEUTRAL -> R.color.dfurn_moonshell to R.color.dfurn_text_primary
        }
        if (outlined) {
            tv.setBackgroundResource(R.drawable.bg_pill_outline)
            tv.backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(ctx, bgRes))
        } else {
            tv.setBackgroundResource(R.drawable.bg_score_pill)
            tv.backgroundTintList = ColorStateList.valueOf(ContextCompat.getColor(ctx, bgRes))
        }
        tv.setTextColor(ContextCompat.getColor(ctx, textRes))
    }

    fun dialPhone(context: Context, phone: String?) {
        val clean = phone?.trim().orEmpty()
        if (clean.isBlank()) {
            Toast.makeText(context, "Phone number unavailable", Toast.LENGTH_SHORT).show()
            return
        }
        try {
            context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$clean")))
        } catch (e: Exception) {
            Toast.makeText(context, "Could not open dialer: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    fun openWhatsApp(context: Context, phone: String?, message: String = "") {
        val digits = phone?.filter { it.isDigit() }.orEmpty()
        if (digits.length < 10) {
            Toast.makeText(context, "Valid phone number unavailable", Toast.LENGTH_SHORT).show()
            return
        }
        val e164 = if (digits.length == 10) "91$digits" else digits
        val encoded = Uri.encode(sanitizeText(message))
        val url = if (encoded.isBlank()) "https://wa.me/$e164" else "https://wa.me/$e164?text=$encoded"
        try {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (e: Exception) {
            Toast.makeText(context, "WhatsApp unavailable: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    fun openMaps(context: Context, query: String?) {
        val clean = query?.trim().orEmpty()
        if (clean.isBlank()) {
            Toast.makeText(context, "Address unavailable", Toast.LENGTH_SHORT).show()
            return
        }
        try {
            val uri = Uri.parse("geo:0,0?q=${Uri.encode(clean)}")
            context.startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: Exception) {
            try {
                context.startActivity(
                    Intent(Intent.ACTION_VIEW, Uri.parse("https://maps.google.com/?q=${Uri.encode(clean)}"))
                )
            } catch (e: Exception) {
                Toast.makeText(context, "Maps unavailable: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun shareFile(context: Context, file: File, mimeType: String, title: String) {
        try {
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(Intent.createChooser(intent, sanitizeText(title)))
        } catch (e: Exception) {
            Toast.makeText(context, "Unable to share file: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    fun openPdfFile(context: Context, file: File) {
        try {
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
            val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/pdf")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(Intent.createChooser(viewIntent, "Open PDF"))
        } catch (_: Exception) {
            shareFile(context, file, "application/pdf", "Share PDF")
        }
    }

    fun buildSectionCard(
        context: Context,
        title: String,
        subtitle: String? = null,
        buildBody: (LinearLayout) -> Unit
    ): MaterialCardView {
        val card = MaterialCardView(context).apply {
            radius = dp(context, 12).toFloat()
            cardElevation = 0f
            strokeWidth = dp(context, 1)
            strokeColor = ContextCompat.getColor(context, R.color.dfurn_border)
            setCardBackgroundColor(ContextCompat.getColor(context, R.color.dfurn_card))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(context, 10)
            }
        }
        val inner = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            val p = dp(context, 14)
            setPadding(p, p, p, p)
        }
        val titleTv = TextView(context).apply {
            text = sanitizeText(title)
            textSize = 13.5f
            setTypeface(null, Typeface.BOLD)
            setTextColor(ContextCompat.getColor(context, R.color.dfurn_black))
        }
        inner.addView(titleTv)
        if (!subtitle.isNullOrBlank()) {
            val subTv = TextView(context).apply {
                text = sanitizeText(subtitle)
                textSize = 11f
                setTextColor(ContextCompat.getColor(context, R.color.dfurn_text_muted))
                setPadding(0, dp(context, 2), 0, dp(context, 8))
            }
            inner.addView(subTv)
        } else {
            val spacer = View(context).apply {
                layoutParams = LinearLayout.LayoutParams(1, dp(context, 8))
            }
            inner.addView(spacer)
        }
        buildBody(inner)
        card.addView(inner)
        return card
    }
}
