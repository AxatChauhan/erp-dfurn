package com.dfurn.telephony.erp

import android.text.InputType
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.lifecycle.LifecycleCoroutineScope
import com.dfurn.telephony.R
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class HrmController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.HRM
    private lateinit var holder: ErpModuleShellHolder

    private var boardDate: String = ""
    private var notCheckedIn: List<JSONObject> = emptyList()
    private var onGoing: List<JSONObject> = emptyList()
    private var checkedOut: List<JSONObject> = emptyList()
    private var employees: List<JSONObject> = emptyList()
    private var activeTab: String = "attendance"
    private var attendanceBucket: String = "all"
    private var searchQuery: String = ""

    private fun isSuperAdmin() = host.session.role.equals("SUPER_ADMIN", ignoreCase = true)
    private fun canAttendance() = host.session.hasPermission("hrm.attendance") || isSuperAdmin()
    private fun canEmployees() = host.session.hasPermission("hrm.employees") || isSuperAdmin()

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        if (!canAttendance() && canEmployees()) activeTab = "employees"
        updateHeader()
        holder.enableSearch("Search employee name, code, designation, phone...") { q ->
            searchQuery = q.trim().lowercase()
            renderTab()
        }
        return view
    }

    private fun updateHeader() {
        holder.configureHeader(
            title = "HRM & Attendance",
            subtitle = "Daily punches & staff directory",
            primaryActionLabel = if (activeTab == "employees" && canEmployees()) "+ Employee" else null,
            onPrimaryAction = if (activeTab == "employees" && canEmployees()) { { showAddEmployeeSheet() } } else null,
            onRefresh = { onRefresh() }
        )
    }

    override fun onShow(deepLinkEntityId: String?) {
        host.updateHeaderStatus("${host.session.role} · HRM")
        onRefresh()
    }

    override fun onRefresh() {
        holder.setLoading(true)
        scope.launch {
            try {
                coroutineScope {
                    val attDef = if (canAttendance()) async { ErpApiGateway.getJson("/api/hrm/attendance") } else null
                    val empDef = if (canEmployees()) async { ErpApiGateway.getJsonArray("/api/hrm/employees") } else null

                    attDef?.await()?.onSuccess { obj ->
                        boardDate = obj.optString("date")
                        val buckets = obj.optJSONObject("buckets") ?: JSONObject()
                        notCheckedIn = buckets.optJSONArray("notCheckedIn").toObjList()
                        onGoing = buckets.optJSONArray("onGoing").toObjList()
                        checkedOut = buckets.optJSONArray("checkedOut").toObjList()
                    }
                    empDef?.await()?.onSuccess { arr ->
                        employees = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                    }
                }
                renderTab()
            } finally {
                holder.setLoading(false)
            }
        }
    }

    private fun renderTab() {
        updateHeader()
        val segs = mutableListOf<ErpSegmentSpec>()
        if (canAttendance()) {
            segs.add(ErpSegmentSpec("attendance", "Attendance", true, activeTab == "attendance") {
                activeTab = "attendance"; renderTab()
            })
        }
        if (canEmployees()) {
            segs.add(ErpSegmentSpec("employees", "Staff (${employees.size})", false, activeTab == "employees") {
                activeTab = "employees"; renderTab()
            })
        }
        if (segs.none { it.id == activeTab } && segs.isNotEmpty()) activeTab = segs.first().id
        holder.setSegments(segs)

        val present = onGoing.size + checkedOut.size
        holder.setKpis(
            listOf(
                ErpKpiSpec("pres", "Present Today", present.toString(), accentColorRes = R.color.dfurn_green),
                ErpKpiSpec("ongo", "Punched IN", onGoing.size.toString(), accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("out", "Punched OUT", checkedOut.size.toString()),
                ErpKpiSpec("not", "Not In", notCheckedIn.size.toString(), accentColorRes = R.color.dfurn_red)
            )
        )

        if (activeTab == "employees") {
            holder.setChips(emptyList())
            renderEmployees()
        } else {
            val buckets = listOf("all" to "All", "not_in" to "Not In", "ongoing" to "Punched In", "out" to "Checked Out")
            holder.setChips(
                buckets.map { (id, lbl) ->
                    ErpChipSpec(id, lbl, attendanceBucket == id) {
                        attendanceBucket = id
                        renderTab()
                    }
                }
            )
            renderAttendance()
        }
    }

    private fun renderAttendance() {
        val combined = mutableListOf<Pair<String, JSONObject>>()
        if (attendanceBucket == "all" || attendanceBucket == "ongoing") {
            onGoing.forEach { combined.add("IN" to it) }
        }
        if (attendanceBucket == "all" || attendanceBucket == "not_in") {
            notCheckedIn.forEach { combined.add("NOT_IN" to it) }
        }
        if (attendanceBucket == "all" || attendanceBucket == "out") {
            checkedOut.forEach { combined.add("OUT" to it) }
        }

        val ctx = holder.root.context
        val canPunch = canAttendance()
        val cards = combined.filter { (_, e) ->
            searchQuery.isBlank() ||
                "${e.optString("name")} ${e.optString("employeeCode")} ${e.optString("designation")}".lowercase().contains(searchQuery)
        }.map { (state, e) ->
            val id = e.optString("id")
            val name = e.optString("name")
            val code = e.optString("employeeCode")
            val desig = e.optString("designation").ifBlank { "Staff" }
            val phone = e.optString("phone")
            val pill = when (state) {
                "IN" -> "Punched IN"
                "OUT" -> "Checked OUT"
                else -> "Not Punched In"
            }
            val tone = when (state) {
                "IN" -> ErpBadgeTone.GREEN
                "OUT" -> ErpBadgeTone.NEUTRAL
                else -> ErpBadgeTone.ORANGE
            }
            val actions = mutableListOf<ErpCardAction>()
            if (phone.isNotBlank()) actions.add(ErpCardAction("Call") { ErpUiUtils.dialPhone(ctx, phone) })
            if (canPunch) {
                if (state == "IN") {
                    actions.add(ErpCardAction("Punch OUT", isPrimary = true) { punch(id, "Out") })
                } else {
                    actions.add(ErpCardAction("Punch IN", isPrimary = true) { punch(id, "In") })
                }
            }
            ErpCardModel(
                id = id,
                title = name,
                metaLine = "$code · $desig · $boardDate",
                primaryPill = pill,
                primaryPillTone = tone,
                leftValue = phone.ifBlank { "-" },
                rightValue = e.optJSONObject("department")?.optString("name").orEmpty(),
                actions = actions,
                onCardClick = {}
            )
        }
        holder.showList(cards, "No staff in bucket", "Adjust attendance filter or refresh.")
    }

    private fun renderEmployees() {
        val ctx = holder.root.context
        val canEdit = canEmployees()
        val cards = employees.filter { e ->
            searchQuery.isBlank() ||
                "${e.optString("name")} ${e.optString("employeeCode")} ${e.optString("designation")}".lowercase().contains(searchQuery)
        }.map { e ->
            val id = e.optString("id")
            val name = e.optString("name")
            val phone = e.optString("phone")
            val actions = mutableListOf<ErpCardAction>()
            if (phone.isNotBlank()) actions.add(ErpCardAction("Call") { ErpUiUtils.dialPhone(ctx, phone) })
            if (canEdit) actions.add(ErpCardAction("Edit", isPrimary = true) { openEditEmployeeSheet(e) })

            ErpCardModel(
                id = id,
                title = name,
                metaLine = "${e.optString("employeeCode")} · ${e.optString("designation")}",
                primaryPill = if (e.optBoolean("isActive", true)) "Active" else "Inactive",
                primaryPillTone = if (e.optBoolean("isActive", true)) ErpBadgeTone.GREEN else ErpBadgeTone.RED,
                leftValue = phone.ifBlank { "-" },
                rightValue = e.optJSONObject("department")?.optString("name").orEmpty(),
                actions = actions,
                onCardClick = { if (canEdit) openEditEmployeeSheet(e) }
            )
        }
        holder.showList(cards, "No employees found", "Tap + Employee to add staff.")
    }

    private fun punch(employeeId: String, type: String) {
        val ctx = holder.root.context
        scope.launch {
            ErpApiGateway.postJson(
                "/api/hrm/attendance",
                JSONObject().put("employeeId", employeeId).put("type", type).put("source", "Mobile App")
            ).onSuccess {
                Toast.makeText(ctx, "Punched $type", Toast.LENGTH_SHORT).show()
                onRefresh()
            }.onFailure { err ->
                Toast.makeText(ctx, err.message ?: "Punch failed", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun openEditEmployeeSheet(emp: JSONObject) {
        val ctx = holder.root.context
        val id = emp.optString("id")
        val sheet = ErpSheetBuilder(ctx).setHeader(emp.optString("employeeCode"), emp.optString("name"), "Edit Employee Profile")
        sheet.addSectionCard("Details") { body ->
            val etName = sheet.addTextInput(body, "Full Name", emp.optString("name"))
            val etPhone = sheet.addTextInput(body, "Phone", emp.optString("phone"), "", InputType.TYPE_CLASS_PHONE)
            val etDesig = sheet.addTextInput(body, "Designation", emp.optString("designation"))
            val cbActive = sheet.addCheckbox(body, "Employee Active", emp.optBoolean("isActive", true))
            val etRate = if (isSuperAdmin()) {
                val curRate = emp.optDouble("baseRate", 0.0).takeIf { !emp.isNull("baseRate") }?.toInt()?.toString().orEmpty()
                sheet.addTextInput(body, "Base Rate / Salary (Super Admin Only)", curRate, "", InputType.TYPE_CLASS_NUMBER)
            } else null

            sheet.addActionButton(body, "Save Employee", ErpBadgeTone.ORANGE) {
                val payload = JSONObject()
                    .put("name", etName.text.toString().trim())
                    .put("phone", etPhone.text.toString().trim())
                    .put("designation", etDesig.text.toString().trim())
                    .put("isActive", cbActive.isChecked)
                if (isSuperAdmin() && etRate != null && etRate.text.isNotBlank()) {
                    payload.put("baseRate", etRate.text.toString().toDoubleOrNull() ?: 0.0)
                }
                scope.launch {
                    ErpApiGateway.putJson("/api/hrm/employees/$id", payload)
                        .onSuccess {
                            Toast.makeText(ctx, "Employee updated", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }
                        .onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Update failed", Toast.LENGTH_SHORT).show()
                        }
                }
            }
        }
        sheet.show()
    }

    private fun showAddEmployeeSheet() {
        val ctx = holder.root.context
        scope.launch {
            val depts = mutableListOf<JSONObject>()
            ErpApiGateway.getJsonArray("/api/hrm/departments").onSuccess { arr ->
                for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { depts.add(it) }
            }
            val sheet = ErpSheetBuilder(ctx).setHeader("NEW EMPLOYEE", "Register Staff Member")
            sheet.addSectionCard("Employee Details") { body ->
                val etName = sheet.addTextInput(body, "Full Name", "", "Name")
                val etPhone = sheet.addTextInput(body, "Phone", "", "10-digit mobile", InputType.TYPE_CLASS_PHONE)
                val etDesig = sheet.addTextInput(body, "Designation", "Technician")
                val deptLabels = if (depts.isNotEmpty()) depts.map { it.optString("name") } else listOf("General")
                val spDept = sheet.addSpinner(body, "Department", deptLabels)
                val spPay = sheet.addSpinner(body, "Pay Type", listOf("Monthly", "Daily", "Contract"))
                val etRate = if (isSuperAdmin()) {
                    sheet.addTextInput(body, "Base Rate (INR, Super Admin Only)", "0", "0", InputType.TYPE_CLASS_NUMBER)
                } else null

                sheet.addActionButton(body, "Create Employee", ErpBadgeTone.ORANGE) {
                    val dIdx = spDept.selectedItemPosition
                    val payload = JSONObject()
                        .put("name", etName.text.toString().trim())
                        .put("phone", etPhone.text.toString().trim())
                        .put("designation", etDesig.text.toString().trim())
                        .put("payType", spPay.selectedItem?.toString() ?: "Monthly")
                    if (dIdx in depts.indices) payload.put("departmentId", depts[dIdx].optString("id"))
                    if (isSuperAdmin() && etRate != null) {
                        payload.put("baseRate", etRate.text.toString().toDoubleOrNull() ?: 0.0)
                    }
                    scope.launch {
                        ErpApiGateway.postJson("/api/hrm/employees", payload)
                            .onSuccess {
                                Toast.makeText(ctx, "Employee created", Toast.LENGTH_SHORT).show()
                                sheet.dialog.dismiss()
                                onRefresh()
                            }
                            .onFailure { err ->
                                Toast.makeText(ctx, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                            }
                    }
                }
            }
            sheet.show()
        }
    }

    private fun JSONArray?.toObjList(): List<JSONObject> {
        if (this == null) return emptyList()
        return (0 until length()).mapNotNull { optJSONObject(it) }
    }
}
