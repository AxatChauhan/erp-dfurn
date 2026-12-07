package com.dfurn.telephony

import android.content.Context
import android.graphics.Color
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.content.ContextCompat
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
        submitList(leads)
    }

    inner class LeadViewHolder(private val binding: ItemLeadCardBinding) :
        RecyclerView.ViewHolder(binding.root) {

        fun bind(item: LeadItem) {
            binding.tvCompanyName.text = item.companyName

            if (item.isStarredByBoss || item.bossPriority == "HIGH") {
                binding.tvStarBadge.visibility = View.VISIBLE
            } else {
                binding.tvStarBadge.visibility = View.GONE
            }

            val tier = item.leadTier.uppercase()
            if (tier.contains("A") || tier.contains("1") || tier.contains("ENTERPRISE")) {
                binding.tvTierBadge.text = "TIER $tier"
                binding.tvTierBadge.setTextColor(ContextCompat.getColor(context, R.color.dfurn_purple_text))
                binding.tvTierBadge.setBackgroundColor(ContextCompat.getColor(context, R.color.dfurn_purple_bg))
            } else {
                binding.tvTierBadge.text = "TIER $tier"
                binding.tvTierBadge.setTextColor(Color.parseColor("#4B5563"))
                binding.tvTierBadge.setBackgroundColor(Color.parseColor("#F3F4F6"))
            }

            // Avoid displaying placeholder 'Decision Maker' as a contact name
            val rawPerson = item.contactPerson.trim()
            val hasNamedContact = rawPerson.isNotBlank() &&
                !rawPerson.equals("Decision Maker", ignoreCase = true) &&
                !rawPerson.equals("Unknown", ignoreCase = true)
            val catClean = item.category.replace("_", " ").lowercase()
                .replaceFirstChar { it.uppercase() }
            binding.tvContactPersonAndArea.text = if (hasNamedContact) {
                "$rawPerson · $catClean"
            } else {
                catClean
            }

            // Visible Address + 1-Tap Google Maps Launcher
            binding.tvLeadAddress.text = "📍 ${MapsHelper.formatLeadLocation(item)}"
            binding.llLeadLocation.setOnClickListener {
                onMapClicked(item)
            }

            val statusLabel = when {
                !item.convertedEnquiryNumber.isNullOrBlank() -> "Enquiry ${item.convertedEnquiryNumber}"
                else -> LeadRules.statusDisplayLabel(item.status)
            }
            binding.tvStatusPill.text = statusLabel

            val channelSummary = LeadRules.getLeadContactChannels(
                status = item.status,
                contactedAt = item.contactedAt,
                callsCount = item.counts.calls,
                outreachCount = item.counts.outreach,
                rawContactChannels = item.rawContactChannels,
                auditEntries = item.auditLog
            )
            if (channelSummary.hasContact && !channelSummary.label.isNullOrBlank()) {
                binding.tvContactChannelPill.visibility = View.VISIBLE
                binding.tvContactChannelPill.text = when {
                    channelSummary.byCall && channelSummary.byText -> "📞💬 Call & Text"
                    channelSummary.byCall -> "📞 By Call"
                    channelSummary.byText -> "💬 By Text"
                    else -> "Manual"
                }
                if (channelSummary.isManual) {
                    binding.tvContactChannelPill.setTextColor(Color.parseColor("#4B5563"))
                    binding.tvContactChannelPill.setBackgroundColor(Color.parseColor("#F3F4F6"))
                } else {
                    binding.tvContactChannelPill.setTextColor(Color.parseColor("#065F46"))
                    binding.tvContactChannelPill.setBackgroundColor(Color.parseColor("#ECFDF5"))
                }
            } else {
                binding.tvContactChannelPill.visibility = View.GONE
            }

            if (item.latestVisit != null) {
                binding.tvAgendaNote.visibility = View.VISIBLE
                val verifiedTag = if (item.latestVisit.isGeofenceVerified) "✓ Verified" else "Visit"
                binding.tvAgendaNote.text = "📍 $verifiedTag: ${item.latestVisit.status}"
            } else if (!item.assignedToName.isNullOrBlank()) {
                binding.tvAgendaNote.visibility = View.VISIBLE
                binding.tvAgendaNote.text = "👤 ${item.assignedToName}"
            } else if (!item.nextFollowUpAt.isNullOrBlank()) {
                binding.tvAgendaNote.visibility = View.VISIBLE
                binding.tvAgendaNote.text = "🕒 Follow-Up Scheduled"
            } else {
                binding.tvAgendaNote.visibility = View.GONE
            }

            binding.root.setOnClickListener {
                onItemClicked(item)
            }

            binding.btnCallLead.setOnClickListener {
                onCallClicked(item)
            }

            binding.btnWhatsAppLead.setOnClickListener {
                onWhatsAppClicked(item)
            }

            binding.btnVisitLead.setOnClickListener {
                onVisitClicked(item)
            }
        }
    }
}
