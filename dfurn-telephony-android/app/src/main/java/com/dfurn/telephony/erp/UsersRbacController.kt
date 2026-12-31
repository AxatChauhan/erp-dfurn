package com.dfurn.telephony.erp

import android.text.InputType
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.CheckBox
import android.widget.Toast
import androidx.lifecycle.LifecycleCoroutineScope
import com.dfurn.telephony.LeadRules
import com.dfurn.telephony.R
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class UsersRbacController(
    private val host: ErpHostBridge,
    private val scope: LifecycleCoroutineScope
) : ErpModuleController {

    override val moduleId = ErpModuleId.USERS
    private lateinit var holder: ErpModuleShellHolder

    private var users: List<JSONObject> = emptyList()
    private var rolesMeta: List<String> = listOf("SALES", "LEAD_ANALYST", "MANAGER", "INVENTORY", "FINANCE")
    private var modulesMeta: List<JSONObject> = emptyList()
    private var rolePermissionsObj: JSONObject = JSONObject()
    private var activeTab: String = "users"
    private var selectedRole: String = "SALES"
    private var searchQuery: String = ""

    override fun createView(inflater: LayoutInflater, parent: ViewGroup): View {
        val view = inflater.inflate(R.layout.layout_erp_module_shell, parent, false)
        holder = ErpModuleShellHolder(view)
        updateHeader()
        holder.enableSearch("Search name, username, role...") { q ->
            searchQuery = q.trim().lowercase()
            renderTab()
        }
        return view
    }

    private fun updateHeader() {
        val isAdmin = host.session.role.equals("SUPER_ADMIN", ignoreCase = true)
        holder.configureHeader(
            title = "Users & Access",
            subtitle = "ERP login accounts & role RBAC matrix",
            primaryActionLabel = if (isAdmin && activeTab == "users") "+ User" else null,
            onPrimaryAction = if (isAdmin && activeTab == "users") { { showCreateUserSheet() } } else null,
            onRefresh = { onRefresh() }
        )
    }

    override fun onShow(deepLinkEntityId: String?) {
        host.updateHeaderStatus("${host.session.role} · RBAC Admin")
        onRefresh()
    }

    override fun onRefresh() {
        if (!host.session.role.equals("SUPER_ADMIN", ignoreCase = true)) {
            holder.showError("Forbidden: Super Admin access required")
            return
        }
        holder.setLoading(true)
        scope.launch {
            try {
                coroutineScope {
                    val uDef = async { ErpApiGateway.getJsonArray("/api/users?includeMeta=1") }
                    val pDef = async { ErpApiGateway.getJson("/api/users/permissions") }

                    uDef.await().onSuccess { arr ->
                        users = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }
                    }
                    pDef.await().onSuccess { obj ->
                        val mods = obj.optJSONArray("modules") ?: JSONArray()
                        modulesMeta = (0 until mods.length()).mapNotNull { mods.optJSONObject(it) }
                        val roles = obj.optJSONArray("roles")
                        if (roles != null && roles.length() > 0) {
                            rolesMeta = (0 until roles.length()).mapNotNull { roles.optString(it) }
                                .filter { !it.equals("SUPER_ADMIN", ignoreCase = true) }
                        }
                        rolePermissionsObj = obj.optJSONObject("rolePermissions") ?: JSONObject()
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
        holder.setSegments(
            listOf(
                ErpSegmentSpec("users", "Accounts (${users.size})", false, activeTab == "users") {
                    activeTab = "users"; renderTab()
                },
                ErpSegmentSpec("roles", "Role Matrix", true, activeTab == "roles") {
                    activeTab = "roles"; renderTab()
                }
            )
        )

        val adminCount = users.count { it.optString("role").equals("SUPER_ADMIN", ignoreCase = true) }
        holder.setKpis(
            listOf(
                ErpKpiSpec("tot", "Users", users.size.toString()),
                ErpKpiSpec("adm", "Super Admins", adminCount.toString(), accentColorRes = R.color.dfurn_orange),
                ErpKpiSpec("roles", "Configurable Roles", rolesMeta.size.toString())
            )
        )

        if (activeTab == "roles") {
            holder.hideSearch()
            holder.setChips(
                rolesMeta.map { r ->
                    ErpChipSpec(r, r, selectedRole == r) {
                        selectedRole = r
                        renderTab()
                    }
                }
            )
            renderRoleMatrix()
        } else {
            holder.enableSearch("Search name, username, role...") { q ->
                searchQuery = q.trim().lowercase()
                renderUsers()
            }
            holder.setChips(emptyList())
            renderUsers()
        }
    }

    private fun renderUsers() {
        val ctx = holder.root.context
        val selfId = host.session.userId
        val cards = users.filter { u ->
            searchQuery.isBlank() ||
                "${u.optString("name")} ${u.optString("username")} ${u.optString("role")}".lowercase().contains(searchQuery)
        }.map { u ->
            val id = u.optString("id")
            val name = u.optString("name")
            val uname = u.optString("username")
            val role = u.optString("role")
            val empCode = u.optJSONObject("employee")?.optString("employeeCode").orEmpty()
            val actions = if (id != selfId) {
                listOf(ErpCardAction("Delete", isDanger = true) { deleteUser(id, name) })
            } else emptyList()

            ErpCardModel(
                id = id,
                title = name,
                metaLine = "@$uname · ${empCode.ifBlank { "No Linked Staff" }}",
                primaryPill = role,
                primaryPillTone = if (role == "SUPER_ADMIN") ErpBadgeTone.BLACK else ErpBadgeTone.ORANGE,
                leftValue = u.optJSONObject("employee")?.optString("designation").orEmpty().ifBlank { role },
                rightValue = if (id == selfId) "Current User" else "",
                actions = actions,
                onCardClick = {}
            )
        }
        holder.showList(cards, "No user accounts found", "Tap + User to create a staff ERP login.")
    }

    private fun renderRoleMatrix() {
        val ctx = holder.root.context
        val roleMap = rolePermissionsObj.optJSONObject(selectedRole) ?: JSONObject()
        val sheetHelper = ErpSheetBuilder(ctx)

        holder.showCustomSections { container ->
            val checkboxes = mutableMapOf<String, CheckBox>()

            if (modulesMeta.isEmpty()) {
                val fallbackCard = ErpUiUtils.buildSectionCard(ctx, "Permissions for $selectedRole") { body ->
                    LeadRules.ALL_PERMISSION_KEYS.forEach { key ->
                        val cb = sheetHelper.addCheckbox(body, key, roleMap.optBoolean(key, false))
                        checkboxes[key] = cb
                    }
                }
                container.addView(fallbackCard)
            } else {
                modulesMeta.forEach { mod ->
                    val modKey = mod.optString("moduleKey")
                    if (modKey == "users") return@forEach
                    val features = mod.optJSONArray("features") ?: JSONArray()
                    val card = ErpUiUtils.buildSectionCard(ctx, mod.optString("label").ifBlank { modKey }) { body ->
                        for (i in 0 until features.length()) {
                            val feat = features.optJSONObject(i) ?: continue
                            val key = feat.optString("key")
                            val lbl = feat.optString("label").ifBlank { key }
                            val cb = sheetHelper.addCheckbox(body, lbl, roleMap.optBoolean(key, false))
                            checkboxes[key] = cb
                        }
                    }
                    container.addView(card)
                }
            }

            val saveCard = ErpUiUtils.buildSectionCard(ctx, "Apply Changes to $selectedRole") { body ->
                sheetHelper.addActionButton(body, "Save $selectedRole Permissions", ErpBadgeTone.ORANGE) {
                    val permJson = JSONObject()
                    checkboxes.forEach { (k, cb) -> permJson.put(k, cb.isChecked) }
                    scope.launch {
                        ErpApiGateway.putJson(
                            "/api/users/permissions",
                            JSONObject().put("role", selectedRole).put("permissions", permJson)
                        ).onSuccess {
                            Toast.makeText(ctx, "Saved permissions for $selectedRole", Toast.LENGTH_SHORT).show()
                            onRefresh()
                        }.onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Save failed", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            container.addView(saveCard)
        }
    }

    private fun showCreateUserSheet() {
        val ctx = holder.root.context
        val sheet = ErpSheetBuilder(ctx).setHeader("NEW ERP ACCOUNT", "Create User & Assign Role")
        sheet.addSectionCard("Credentials & Role") { body ->
            val etName = sheet.addTextInput(body, "Full Name", "", "e.g. Amit Patel")
            val etUser = sheet.addTextInput(body, "Username", "", "e.g. amit.patel")
            val etPass = sheet.addTextInput(body, "Password", "", "Min 6 characters", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
            val spRole = sheet.addSpinner(body, "Role", rolesMeta + "SUPER_ADMIN")
            val cbEmp = sheet.addCheckbox(body, "Also create linked Employee profile", true)
            val etPhone = sheet.addTextInput(body, "Phone (Optional)", "", "10-digit mobile", InputType.TYPE_CLASS_PHONE)

            sheet.addActionButton(body, "Create User", ErpBadgeTone.ORANGE) {
                val name = etName.text.toString().trim()
                val uname = etUser.text.toString().trim()
                val pass = etPass.text.toString()
                if (name.isBlank() || uname.isBlank() || pass.length < 6) {
                    Toast.makeText(ctx, "Name, username, and min 6-char password required", Toast.LENGTH_SHORT).show()
                    return@addActionButton
                }
                val payload = JSONObject()
                    .put("name", name)
                    .put("username", uname)
                    .put("password", pass)
                    .put("role", spRole.selectedItem?.toString() ?: "SALES")
                    .put("createEmployee", cbEmp.isChecked)
                    .put("phone", etPhone.text.toString().trim())

                scope.launch {
                    ErpApiGateway.postJson("/api/users", payload)
                        .onSuccess {
                            Toast.makeText(ctx, "User @$uname created", Toast.LENGTH_SHORT).show()
                            sheet.dialog.dismiss()
                            onRefresh()
                        }
                        .onFailure { err ->
                            Toast.makeText(ctx, err.message ?: "Failed to create user", Toast.LENGTH_LONG).show()
                        }
                }
            }
        }
        sheet.show()
    }

    private fun deleteUser(id: String, name: String) {
        val ctx = holder.root.context
        scope.launch {
            ErpApiGateway.deleteJson("/api/users/$id")
                .onSuccess {
                    Toast.makeText(ctx, "Deleted user $name", Toast.LENGTH_SHORT).show()
                    onRefresh()
                }
                .onFailure { err ->
                    Toast.makeText(ctx, err.message ?: "Could not delete user", Toast.LENGTH_SHORT).show()
                }
        }
    }
}
