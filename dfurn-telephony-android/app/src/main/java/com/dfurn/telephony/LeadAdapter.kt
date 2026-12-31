package com.dfurn.telephony

import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import com.dfurn.telephony.databinding.ItemLeadCardBinding

class LeadAdapter(
    private val context: Context,
    private val onItemClicked: (LeadItem) -> Unit,
    private val onMapClicked: (LeadItem) -> Unit,
    private val onCallClicked: (LeadItem) -> Unit,
    private val onWhatsAppClicked: (LeadItem) -> Unit,
    private val onVisitClicked: (LeadItem) -> Unit
) : ListAdapter<LeadItem, LeadAdapter.LeadViewHolder>(DIFF_CALLBACK) {

    companion object {
        private val DIFF_CALLBACK = object : DiffUtil.ItemCallback<LeadItem>() {
            override fun areItemsTheSame(oldItem: LeadItem, newItem: LeadItem): Boolean =
                oldItem.id == newItem.id

            override fun areContentsTheSame(oldItem: LeadItem, newItem: LeadItem): Boolean =
                oldItem == newItem
        }

        private fun makePill(bgHex: String, borderHex: String, radiusDp: Float, context: Context): GradientDrawable {
            val density = context.resources.displayMetrics.density
            return GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = radiusDp * density
                setColor(Color.parseColor(bgHex))
                setStroke((1f * density).toInt().coerceAtLeast(1), Color.parseColor(borderHex))
            }
        }
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): LeadViewHolder {
        val binding = ItemLeadCardBinding.inflate(
            LayoutInflater.from(parent.context),
            parent,
            false
        )
        return LeadViewHolder(binding)
    }

    override fun onBindViewHolder(holder: LeadViewHolder, position: Int) {
        holder.bind(getItem(position))
    }

    fun setLeads(leads: List<LeadItem>) {
        submitList(leads.toList())
    }

    inner class LeadViewHolder(private val binding: ItemLeadCardBinding) :
        RecyclerView.ViewHolder(binding.root) {

        fun bind(item: LeadItem) {
            binding.tvCompanyName.text = item.companyName

            if (item.isStarredByBoss || item.bossPriority == "HIGH") {
                binding.ivStarBadge.visibility = View.VISIBLE
            } else {
                binding.ivStarBadge.visibility = View.GONE
            }

            // AI Verified vs Pending AI pill matching web row
            if (item.aiStatus.equals("OPTIMIZED", ignoreCase = true)) {
                binding.tvAiStatusBadge.text = "AI Verified"
                binding.tvAiStatusBadge.setTextColor(Color.parseColor("#166534"))
                binding.tvAiStatusBadge.background = makePill("#DCFCE7", "#BBF7D0", 4f, context)
            } else {
                binding.tvAiStatusBadge.text = "Pending AI"
                binding.tvAiStatusBadge.setTextColor(Color.parseColor("#7C3AED"))
                binding.tvAiStatusBadge.background = makePill("#FAF5FF", "#E9D5FF", 4f, context)
            }

            // Tier & Score Pill (Black #000000 badge matching site: A+ · 99)
            val tierClean = item.leadTier.ifBlank { "B" }.uppercase()
            binding.tvTierBadge.text = "$tierClean · ${item.qualityScore}"

            // City · Sector · Office Sq.Ft (leadCode shown only inside detail card)
            val segClean = (item.segment ?: item.category).replace("_", " ").lowercase()
                .replaceFirstChar { it.uppercase() }
            val sqFtLabel = LeadRules.formatOfficeSqFt(item.officeSqFt)
            binding.tvLeadMetaLine.text = if (sqFtLabel != null) {
                "${item.city} · $segClean · $sqFtLabel"
            } else {
                "${item.city} · $segClean"
            }

            // Contact Person (non-bold #333333) + Monospace Phone
            val rawPerson = item.contactPerson.trim()
            val hasNamedContact = rawPerson.isNotBlank() &&
                !rawPerson.equals("Decision Maker", ignoreCase = true) &&
                !rawPerson.equals("Unknown", ignoreCase = true)
            binding.tvContactPersonAndArea.text = if (hasNamedContact) {
                rawPerson
            } else {
                item.category.replace("_", " ").lowercase().replaceFirstChar { it.uppercase() }
            }
            binding.tvLeadPhone.text = item.phone.ifBlank {
                if (item.doNotCall) "Do Not Call (Erased)" else "No phone"
            }

            // Compact Map Pill
            binding.tvLeadAddress.text = MapsHelper.formatLeadLocation(item)
            binding.llLeadLocation.setOnClickListener {
                onMapClicked(item)
            }

            // Pipeline Stage Pill colored to match website leadHelpers.ts
            val effectiveStatus = if (!item.convertedEnquiryNumber.isNullOrBlank()) "CONVERTED" else item.status
            binding.tvStatusPill.text = LeadRules.statusDisplayLabel(effectiveStatus)
            val (bgHex, fgHex, borderHex) = LeadRules.statusBadgeColors(effectiveStatus)
            binding.tvStatusPill.setTextColor(Color.parseColor(fgHex))
            binding.tvStatusPill.background = makePill(bgHex, borderHex, 99f, context)

            // Contact Channel Pills matching web row (Call (N) / Text / Manual)
            val channelSummary = LeadRules.getLeadContactChannels(
                status = item.status,
                contactedAt = item.contactedAt,
                callsCount = item.counts.calls,
                outreachCount = item.counts.outreach,
                rawContactChannels = item.rawContactChannels,
                auditEntries = item.auditLog
            )

            if (channelSummary.byCall) {
                binding.pillCallChannel.visibility = View.VISIBLE
                binding.pillCallChannel.background = makePill("#EFF6FF", "#BFDBFE", 5f, context)
                binding.tvCallChannelText.text = if (item.counts.calls > 1) "Call (${item.counts.calls})" else "Call"
            } else {
                binding.pillCallChannel.visibility = View.GONE
            }

            if (channelSummary.byText) {
                binding.pillTextChannel.visibility = View.VISIBLE
                binding.pillTextChannel.background = makePill("#EAF7EF", "#BBF7D0", 5f, context)
                binding.tvTextChannelText.text = if (item.counts.outreach > 1) "Text (${item.counts.outreach})" else "Text"
            } else {
                binding.pillTextChannel.visibility = View.GONE
            }

            if (channelSummary.isManual) {
                binding.tvManualChannelBadge.visibility = View.VISIBLE
                binding.tvManualChannelBadge.background = makePill("#F4F1EC", "#DCD5C4", 5f, context)
            } else {
                binding.tvManualChannelBadge.visibility = View.GONE
            }

            // Right-side Agenda / Assignee note
            if (item.latestVisit != null) {
                binding.tvAgendaNote.visibility = View.VISIBLE
                val verifiedTag = if (item.latestVisit.isGeofenceVerified) "Verified" else "Visit"
                binding.tvAgendaNote.text = "$verifiedTag · ${item.latestVisit.status}"
                binding.tvAgendaNote.setTextColor(Color.parseColor("#15803D"))
            } else if (!item.assignedToName.isNullOrBlank()) {
                binding.tvAgendaNote.visibility = View.VISIBLE
                binding.tvAgendaNote.text = item.assignedToName
                binding.tvAgendaNote.setTextColor(Color.parseColor("#666258"))
            } else if (!item.nextFollowUpAt.isNullOrBlank()) {
                binding.tvAgendaNote.visibility = View.VISIBLE
                binding.tvAgendaNote.text = "Follow-Up Due"
                binding.tvAgendaNote.setTextColor(Color.parseColor("#C2410C"))
            } else {
                binding.tvAgendaNote.visibility = View.GONE
            }

            // Converted Enquiry pill on action strip
            if (!item.convertedEnquiryNumber.isNullOrBlank()) {
                binding.tvConvertedEnquiryBadge.visibility = View.VISIBLE
                binding.tvConvertedEnquiryBadge.text = item.convertedEnquiryNumber
                binding.tvConvertedEnquiryBadge.background = makePill("#FFF7ED", "#FDBA74", 7f, context)
            } else {
                binding.tvConvertedEnquiryBadge.visibility = View.GONE
            }

            binding.btnCallLead.isEnabled = !item.doNotCall
            binding.btnCallLead.alpha = if (item.doNotCall) 0.4f else 1.0f
            binding.btnWhatsAppLead.isEnabled = !item.doNotCall
            binding.btnWhatsAppLead.alpha = if (item.doNotCall) 0.4f else 1.0f

            binding.root.setOnClickListener { onItemClicked(item) }
            binding.btnCallLead.setOnClickListener { onCallClicked(item) }
            binding.btnWhatsAppLead.setOnClickListener { onWhatsAppClicked(item) }
            binding.btnVisitLead.setOnClickListener { onVisitClicked(item) }
        }
    }
}
