package com.dfurn.telephony

data class DispositionLeadUpdate(
    val nextStatus: String,
    val outcomeLabel: String,
    val stampContactedAt: Boolean,
    val stampInterestedAt: Boolean,
    val stampFollowUpAt: Boolean
)

object DispositionMapper {

    fun resolveDispositionLeadUpdate(outcomeRaw: String?, currentStatusRaw: String?): DispositionLeadUpdate {
        val outcome = outcomeRaw?.trim()?.uppercase() ?: "CONTACTED"
        val currentStatus = currentStatusRaw?.trim()?.uppercase()?.ifBlank { "NEW" } ?: "NEW"

        val nextStatus = when (outcome) {
            "INTERESTED_CATALOG", "QUOTE_REQUESTED", "INTERESTED", "SITE_VISIT_SCHEDULED" -> {
                if (currentStatus == "QUALIFIED" || currentStatus == "CONVERTED") currentStatus else "INTERESTED"
            }
            "FOLLOW_UP", "BUSY_CALLBACK", "CALLBACK" -> {
                if (currentStatus == "CONVERTED") currentStatus else "FOLLOW_UP"
            }
            "NOT_ICP", "WRONG_NUMBER", "DISQUALIFIED" -> {
                if (currentStatus == "CONVERTED") currentStatus else "DISQUALIFIED"
            }
            else -> {
                if (currentStatus == "NEW") "CONTACTED" else currentStatus
            }
        }

        val label = when (outcome) {
            "INTERESTED_CATALOG" -> "Interested · Catalog Requested"
            "QUOTE_REQUESTED" -> "Interested · Quote Requested"
            "FOLLOW_UP" -> "Follow-Up Needed"
            "BUSY_CALLBACK" -> "Busy · Call Back Later"
            "GATEKEEPER" -> "Gatekeeper / Re-route"
            "NOT_ICP" -> "Not ICP / Disqualified"
            else -> outcome.replace("_", " ")
        }

        return DispositionLeadUpdate(
            nextStatus = nextStatus,
            outcomeLabel = label,
            stampContactedAt = true,
            stampInterestedAt = nextStatus == "INTERESTED" || nextStatus == "QUALIFIED",
            stampFollowUpAt = nextStatus == "FOLLOW_UP"
        )
    }
}
