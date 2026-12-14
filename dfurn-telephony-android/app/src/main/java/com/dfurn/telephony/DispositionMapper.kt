package com.dfurn.telephony

data class DispositionLeadUpdate(
    val nextStatus: String,
    val outcomeLabel: String,
    val stampContactedAt: Boolean,
    val stampInterestedAt: Boolean,
    val stampFollowUpAt: Boolean,
    val markDoNotCall: Boolean = false,
    val doNotCallReason: String? = null
)

object DispositionMapper {

    fun resolveDispositionLeadUpdate(outcomeRaw: String?, currentStatusRaw: String?): DispositionLeadUpdate {
        val outcome = outcomeRaw?.trim()?.uppercase() ?: "CONTACTED"
        val currentStatus = currentStatusRaw?.trim()?.uppercase()?.ifBlank { "NEW" } ?: "NEW"

        val candidateStatus = when (outcome) {
            "INTERESTED_CATALOG", "QUOTE_REQUESTED", "INTERESTED", "SITE_VISIT_SCHEDULED" -> {
                if (currentStatus == "QUALIFIED" || currentStatus == "CONVERTED") currentStatus else "INTERESTED"
            }
            "FOLLOW_UP", "BUSY_CALLBACK", "CALLBACK" -> {
                if (currentStatus == "CONVERTED") currentStatus else "FOLLOW_UP"
            }
            "NOT_ICP", "WRONG_NUMBER", "DO_NOT_CALL", "DISQUALIFIED" -> {
                if (currentStatus == "CONVERTED") currentStatus else "DISQUALIFIED"
            }
            else -> {
                if (currentStatus == "NEW") "CONTACTED" else currentStatus
            }
        }

        // Enforce monotonic forward progression so follow-up calls do not pull ahead leads backward
        val nextStatus = if (candidateStatus != currentStatus && candidateStatus != "DISQUALIFIED") {
            val check = LeadRules.canTransitionLeadStatus(currentStatus, candidateStatus)
            if (check.allowed) candidateStatus else currentStatus
        } else {
            candidateStatus
        }

        val label = LeadRules.formatCallOutcomeLabel(outcome)
        val shouldMarkDnc = outcome == "WRONG_NUMBER" || outcome == "DO_NOT_CALL"

        return DispositionLeadUpdate(
            nextStatus = nextStatus,
            outcomeLabel = label,
            stampContactedAt = true,
            stampInterestedAt = nextStatus == "INTERESTED" || nextStatus == "QUALIFIED",
            stampFollowUpAt = nextStatus == "FOLLOW_UP",
            markDoNotCall = shouldMarkDnc,
            doNotCallReason = if (shouldMarkDnc) outcome else null
        )
    }
}
