package com.dfurn.telephony

import com.dfurn.telephony.erp.ErpApiGateway
import com.dfurn.telephony.erp.ErpModuleId
import com.dfurn.telephony.erp.ErpRbacNavigator
import com.dfurn.telephony.erp.ErpUiUtils
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class ErpRbacAndRoutingTest {

    private lateinit var server: MockWebServer

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        SupabaseCloudClient.setTestOverrides(
            baseUrl = server.url("/").toString(),
            token = "test_erp_bearer"
        )
        SupabaseCloudClient.onUnauthorized = null
    }

    @After
    fun tearDown() {
        SupabaseCloudClient.setTestOverrides(null, null)
        SupabaseCloudClient.onUnauthorized = null
        server.shutdown()
    }

    private fun sessionFor(role: String, extraPerms: Map<String, Boolean> = emptyMap()): LoggedInUserSession {
        val perms = LeadRules.defaultRolePermissions(role).toMutableMap()
        perms.putAll(extraPerms)
        return LoggedInUserSession(
            userId = "usr-1",
            name = "Test User",
            username = "tester",
            role = role,
            employeeId = "emp-1",
            assignedCategories = emptyList(),
            permissions = perms,
            authToken = "test_erp_bearer"
        )
    }

    @Test
    fun `resolvePermittedModules enforces strict RBAC per role`() {
        val salesModules = ErpRbacNavigator.resolvePermittedModules(sessionFor("SALES"))
        assertTrue(salesModules.contains(ErpModuleId.LEADS))
        assertFalse(salesModules.contains(ErpModuleId.ENQUIRIES))
        assertFalse(salesModules.contains(ErpModuleId.QUOTATIONS))
        assertFalse(salesModules.contains(ErpModuleId.USERS))

        val invModules = ErpRbacNavigator.resolvePermittedModules(sessionFor("INVENTORY"))
        assertTrue(invModules.contains(ErpModuleId.INVENTORY))
        assertTrue(invModules.contains(ErpModuleId.PRODUCTS))
        assertFalse(invModules.contains(ErpModuleId.LEADS))
        assertFalse(invModules.contains(ErpModuleId.HRM))

        val finModules = ErpRbacNavigator.resolvePermittedModules(sessionFor("FINANCE"))
        assertTrue(finModules.contains(ErpModuleId.HOME))
        assertTrue(finModules.contains(ErpModuleId.QUOTATIONS))
        assertTrue(finModules.contains(ErpModuleId.CLIENTS))
        assertFalse(finModules.contains(ErpModuleId.DELIVERY))

        val managerModules = ErpRbacNavigator.resolvePermittedModules(sessionFor("MANAGER"))
        assertTrue(managerModules.contains(ErpModuleId.DELIVERY))
        assertTrue(managerModules.contains(ErpModuleId.HRM))
        assertFalse(managerModules.contains(ErpModuleId.USERS))

        val adminModules = ErpRbacNavigator.resolvePermittedModules(sessionFor("SUPER_ADMIN"))
        assertTrue(adminModules.contains(ErpModuleId.USERS))
        assertTrue(adminModules.contains(ErpModuleId.D2C_ADMIN))
        assertEquals(13, adminModules.size)
    }

    @Test
    fun `resolveBottomNavTabs adapts dynamically and ends with Modules`() {
        val salesTabs = ErpRbacNavigator.resolveBottomNavTabs(sessionFor("SALES"))
        assertEquals(listOf(ErpModuleId.HOME, ErpModuleId.LEADS, ErpModuleId.MODULES), salesTabs)

        val invTabs = ErpRbacNavigator.resolveBottomNavTabs(sessionFor("INVENTORY"))
        assertTrue(invTabs.contains(ErpModuleId.INVENTORY))
        assertTrue(invTabs.contains(ErpModuleId.PRODUCTS))
        assertEquals(ErpModuleId.MODULES, invTabs.last())
        assertTrue(invTabs.size <= 5)

        val adminTabs = ErpRbacNavigator.resolveBottomNavTabs(sessionFor("SUPER_ADMIN"))
        assertEquals(5, adminTabs.size)
        assertEquals(ErpModuleId.HOME, adminTabs.first())
        assertTrue(adminTabs.contains(ErpModuleId.LEADS))
        assertEquals(ErpModuleId.MODULES, adminTabs.last())
    }

    @Test
    fun `resolveDefaultModule and resolveNotificationRoute enforce permissions and safe paths`() {
        assertEquals("/app/delivery", ErpRbacNavigator.resolveNotificationRoute(mapOf("route" to "/app/delivery")))
        assertEquals("/app/orders", ErpRbacNavigator.resolveNotificationRoute(mapOf("href" to "/d2c/orders/DFW-1")))
        assertEquals("/app/inventory", ErpRbacNavigator.resolveNotificationRoute(mapOf("href" to "/inventory")))
        assertEquals("/app", ErpRbacNavigator.resolveNotificationRoute(mapOf("route" to "https://evil.com")))
        assertEquals("/app", ErpRbacNavigator.resolveNotificationRoute(mapOf("route" to "/app/../login")))
        assertEquals("/app", ErpRbacNavigator.resolveNotificationRoute(mapOf("route" to "/app-evil")))

        val sales = sessionFor("SALES")
        assertEquals(ErpModuleId.LEADS, ErpRbacNavigator.resolveDefaultModule(sales, null, null))
        assertEquals(ErpModuleId.LEADS, ErpRbacNavigator.resolveDefaultModule(sales, null, "/app/delivery"))

        val manager = sessionFor("MANAGER")
        assertEquals(ErpModuleId.DELIVERY, ErpRbacNavigator.resolveDefaultModule(manager, null, "/app/delivery"))
        assertEquals(ErpModuleId.LEADS, ErpRbacNavigator.resolveDefaultModule(manager, "lead-9", null))
    }

    @Test
    fun `ErpApiGateway executes GET and POST with bearer auth and parses error JSON`() = runBlocking {
        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"ok":true,"count":7}"""))
        val getRes = ErpApiGateway.getJson("/api/job-orders")
        assertTrue(getRes.isSuccess)
        assertEquals(7, getRes.getOrThrow().optInt("count"))
        val recordedGet = server.takeRequest()
        assertEquals("Bearer test_erp_bearer", recordedGet.getHeader("Authorization"))

        server.enqueue(MockResponse().setResponseCode(403).setBody("""{"error":"Forbidden module"}"""))
        val postRes = ErpApiGateway.postJson("/api/users", JSONObject().put("name", "Test"))
        assertTrue(postRes.isFailure)
        assertEquals("Forbidden module", postRes.exceptionOrNull()?.message)
    }

    @Test
    fun `ErpApiGateway decodes Enquiries, Quotations, Clients, Search, and Notifications payloads`() = runBlocking {
        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"enquiries":[{"id":"e1","enquiryNumber":"ENQ-001","stage":"Qualified","opportunityValue":150000}],"kpis":{"totalInView":1}}"""
        ))
        val enq = ErpApiGateway.getJson("/api/enquiries").getOrThrow()
        assertEquals("ENQ-001", enq.getJSONArray("enquiries").getJSONObject(0).getString("enquiryNumber"))

        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"quotations":[{"id":"q1","displayCode":"QTN-001","status":"Admin Approval Required","totalAmount":245000}]}"""
        ))
        val qtn = ErpApiGateway.getJson("/api/quotations").getOrThrow()
        assertEquals("QTN-001", qtn.getJSONArray("quotations").getJSONObject(0).getString("displayCode"))

        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"clients":[{"id":"c1","clientCode":"CL-001","name":"Apex Corp","businessMode":"B2B"}]}"""
        ))
        val cli = ErpApiGateway.getJson("/api/clients?limit=150").getOrThrow()
        assertEquals("Apex Corp", cli.getJSONArray("clients").getJSONObject(0).getString("name"))

        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"ok":true,"items":[{"kind":"Order","id":"DFW-101","appHref":"/app/orders"}]}"""
        ))
        val srch = ErpApiGateway.getJson("/api/erp-search?q=DFW").getOrThrow()
        assertEquals("/app/orders", srch.getJSONArray("items").getJSONObject(0).getString("appHref"))

        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"ok":true,"unreadCount":2,"items":[]}"""))
        val notif = ErpApiGateway.getJson("/api/notifications").getOrThrow()
        assertEquals(2, notif.getInt("unreadCount"))
    }

    @Test
    fun `ErpUiUtils sanitizes em dashes and formats INR cleanly`() {
        assertEquals("Client - Ahmedabad", ErpUiUtils.sanitizeText("Client — Ahmedabad"))
        val inr = ErpUiUtils.formatInr(125000.0)
        assertTrue(inr.contains("1,25,000") || inr.contains("125,000"))
    }

    @Test
    fun `ErpApiGateway handles Delivery, Orders, JobOrders, and multipart proof upload`() = runBlocking {
        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"ok":true,"schedule":[{"id":"DFW-101","customerName":"Rohan","installDate":"2026-12-31"}],"crew":[],"vehicles":[],"partners":[],"kpis":{"todayCount":1}}"""
        ))
        val deliv = ErpApiGateway.getJson("/api/d2c-admin/logistics").getOrThrow()
        assertEquals(1, deliv.getJSONObject("kpis").getInt("todayCount"))

        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"ok":true,"rows":[{"id":"DFW-101","customerName":"Rohan","totalPaise":2500000,"status":"confirmed"}]}"""
        ))
        val ord = ErpApiGateway.getJson("/api/d2c-admin/orders").getOrThrow()
        assertEquals(2500000, ord.getJSONArray("rows").getJSONObject(0).getInt("totalPaise"))

        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"ok":true,"jobOrders":[{"id":"j1","jobNumber":"JOB-2026-01","status":"In Progress"}]}"""
        ))
        val jobs = ErpApiGateway.getJson("/api/job-orders").getOrThrow()
        assertEquals("JOB-2026-01", jobs.getJSONArray("jobOrders").getJSONObject(0).getString("jobNumber"))
        repeat(3) { server.takeRequest() }

        val tmp = kotlin.io.path.createTempFile("proof", ".jpg").toFile().apply {
            writeBytes(byteArrayOf(0x01, 0x02, 0x03))
            deleteOnExit()
        }
        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"ok":true,"url":"/uploads/test.jpg"}"""))
        val up = ErpApiGateway.uploadMultipartFile(
            path = "/api/d2c-admin/logistics/proof-photo",
            fieldName = "file",
            file = tmp,
            mimeType = "image/jpeg",
            extraFields = mapOf("orderId" to "DFW-101", "phase" to "after")
        ).getOrThrow()
        assertEquals("/uploads/test.jpg", up.getString("url"))
        val req = server.takeRequest()
        assertEquals("/api/d2c-admin/logistics/proof-photo", req.path)
        assertTrue(req.getHeader("Content-Type")?.contains("multipart/form-data") == true)
    }

    @Test
    fun `ErpApiGateway handles Inventory, Products, HRM, D2C Admin, and Users RBAC endpoints`() = runBlocking {
        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"ok":true,"rows":[{"id":"rm1","code":"PLY-18","name":"Plywood 18mm","availableQty":40}],"recentChecks":[]}"""
        ))
        val raw = ErpApiGateway.getJson("/api/inventory/raw-materials").getOrThrow()
        assertEquals("PLY-18", raw.getJSONArray("rows").getJSONObject(0).getString("code"))

        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"ok":true,"products":[{"slug":"exec-desk","name":"Executive Desk","variants":[]}]}"""
        ))
        val prod = ErpApiGateway.getJson("/api/d2c-admin/products?limit=60").getOrThrow()
        assertEquals("exec-desk", prod.getJSONArray("products").getJSONObject(0).getString("slug"))

        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"date":"2026-12-31","buckets":{"notCheckedIn":[],"onGoing":[{"id":"e1","name":"Karan"}],"checkedOut":[]}}"""
        ))
        val att = ErpApiGateway.getJson("/api/hrm/attendance").getOrThrow()
        assertEquals("Karan", att.getJSONObject("buckets").getJSONArray("onGoing").getJSONObject(0).getString("name"))

        server.enqueue(MockResponse().setResponseCode(200).setBody(
            """{"kpis":{"paidOrdersCount":5,"netRevenuePaise":12500000}}"""
        ))
        val ana = ErpApiGateway.getJson("/api/d2c-admin/analytics?period=30d").getOrThrow()
        assertEquals(5, ana.getJSONObject("kpis").getInt("paidOrdersCount"))

        server.enqueue(MockResponse().setResponseCode(200).setBody("""[{"id":"u1","username":"admin","role":"SUPER_ADMIN"}]"""))
        val usr = ErpApiGateway.getJsonArray("/api/users?includeMeta=1").getOrThrow()
        assertEquals("admin", usr.getJSONObject(0).getString("username"))

        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"success":true}"""))
        val putPerm = ErpApiGateway.putJson("/api/users/permissions", JSONObject().put("role", "SALES")).getOrThrow()
        assertTrue(putPerm.getBoolean("success"))
    }
}
