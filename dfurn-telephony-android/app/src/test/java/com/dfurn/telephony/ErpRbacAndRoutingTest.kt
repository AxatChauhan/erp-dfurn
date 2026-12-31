package com.dfurn.telephony

import com.dfurn.telephony.erp.ErpApiGateway
import com.dfurn.telephony.erp.ErpModuleId
import com.dfurn.telephony.erp.ErpRbacNavigator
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
}
