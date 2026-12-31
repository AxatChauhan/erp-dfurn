package com.dfurn.app

import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.util.concurrent.atomic.AtomicInteger

class ErpShellAndRbacTest {

    private lateinit var server: MockWebServer
    private val baseUrl = "https://optimistic-carson-one.vercel.app"

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        ErpApiClient.onUnauthorized = null
        ErpApiClient.setTestOverrides(server.url("/").toString().trimEnd('/'), null)
    }

    @After
    fun tearDown() {
        ErpApiClient.onUnauthorized = null
        ErpApiClient.setTestOverrides(null, null)
        server.shutdown()
    }

    @Test
    fun classifyUrl_routesInternalLoginPdfAndExternalCorrectly() {
        assertEquals(
            ErpUrlPolicy.UrlAction.INTERNAL_WEB,
            ErpUrlPolicy.classifyUrl("/app/orders", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.INTERNAL_WEB,
            ErpUrlPolicy.classifyUrl("$baseUrl/app/delivery?tab=today", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.LOGOUT_LOGIN,
            ErpUrlPolicy.classifyUrl("/login", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.LOGOUT_LOGIN,
            ErpUrlPolicy.classifyUrl("$baseUrl/login?next=/app", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.PDF_DOWNLOAD,
            ErpUrlPolicy.classifyUrl("/api/d2c-admin/documents/d1/pdf", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.PDF_DOWNLOAD,
            ErpUrlPolicy.classifyUrl("$baseUrl/api/d2c-admin/documents/d1/pdf", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.EXTERNAL_INTENT,
            ErpUrlPolicy.classifyUrl("tel:+919825012345", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.EXTERNAL_INTENT,
            ErpUrlPolicy.classifyUrl("https://wa.me/919825012345", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.EXTERNAL_INTENT,
            ErpUrlPolicy.classifyUrl("geo:0,0", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.EXTERNAL_INTENT,
            ErpUrlPolicy.classifyUrl("mailto:sales@dfurn.in", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.EXTERNAL_BROWSER,
            ErpUrlPolicy.classifyUrl("https://google.com", baseUrl)
        )
    }

    @Test
    fun classifyUrl_doesNotTreatExternalOriginsAsLogoutOrPdfDownload() {
        assertEquals(
            ErpUrlPolicy.UrlAction.EXTERNAL_BROWSER,
            ErpUrlPolicy.classifyUrl("https://evil.com/login", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.EXTERNAL_BROWSER,
            ErpUrlPolicy.classifyUrl("https://evil.com/api/d2c-admin/documents/d1/pdf", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.EXTERNAL_BROWSER,
            ErpUrlPolicy.classifyUrl("//evil.com/app/orders", baseUrl)
        )
    }

    @Test
    fun classifyUrl_routesCsvAndXlsxExportsAsDownload() {
        assertEquals(
            ErpUrlPolicy.UrlAction.PDF_DOWNLOAD,
            ErpUrlPolicy.classifyUrl("/api/exports/orders.csv", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.PDF_DOWNLOAD,
            ErpUrlPolicy.classifyUrl("$baseUrl/exports/inventory-report.xlsx", baseUrl)
        )
        assertEquals(
            ErpUrlPolicy.UrlAction.EXTERNAL_BROWSER,
            ErpUrlPolicy.classifyUrl("https://evil.com/exports/orders.csv", baseUrl)
        )
    }

    @Test
    fun resolveIntentRoute_handlesBackgroundFcmExtrasAndOpenRouteOverride() {
        assertEquals(
            "/app/delivery",
            ErpUrlPolicy.resolveIntentRoute(
                openRouteExtra = null,
                dataExtras = mapOf("route" to "/app/delivery", "href" to "/inventory")
            )
        )
        assertEquals(
            "/app/orders",
            ErpUrlPolicy.resolveIntentRoute(
                openRouteExtra = null,
                dataExtras = mapOf("href" to "/d2c/orders/ORD-9")
            )
        )
        assertEquals(
            "/app/leads",
            ErpUrlPolicy.resolveIntentRoute(
                openRouteExtra = null,
                dataExtras = mapOf("leadId" to "lead-77")
            )
        )
        assertEquals(
            "/app/quotations",
            ErpUrlPolicy.resolveIntentRoute(
                openRouteExtra = "/app/quotations",
                dataExtras = mapOf("route" to "/app/delivery", "leadId" to "lead-77")
            )
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveIntentRoute(
                openRouteExtra = "/app/%2e%2e/login",
                dataExtras = emptyMap()
            )
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveIntentRoute(
                openRouteExtra = "/app/%2E%2E%2Flogin",
                dataExtras = emptyMap()
            )
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveIntentRoute(
                openRouteExtra = "/app/test%5c..%5clogin",
                dataExtras = emptyMap()
            )
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveIntentRoute(
                openRouteExtra = null,
                dataExtras = mapOf("route" to "https://evil.com", "href" to "/inventory")
            )
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveIntentRoute(openRouteExtra = "  ", dataExtras = emptyMap())
        )
    }

    @Test
    fun resolveNotificationRoute_mapsRoutesAndBlocksOpenRedirects() {
        assertEquals(
            "/app/delivery",
            ErpUrlPolicy.resolveNotificationRoute(mapOf("route" to "/app/delivery"))
        )
        assertEquals(
            "/app/orders",
            ErpUrlPolicy.resolveNotificationRoute(mapOf("href" to "/d2c/orders/ORD-1"))
        )
        assertEquals(
            "/app/inventory",
            ErpUrlPolicy.resolveNotificationRoute(mapOf("href" to "/inventory"))
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveNotificationRoute(mapOf("route" to "https://evil.com"))
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveNotificationRoute(mapOf("route" to "//evil.com/app"))
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveNotificationRoute(mapOf("route" to "/app/../login"))
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveNotificationRoute(mapOf("route" to "/app-evil/phish"))
        )
        assertEquals(
            "/app/leads",
            ErpUrlPolicy.resolveNotificationRoute(mapOf("leadId" to "lead-123"))
        )
        assertEquals(
            "/app/orders",
            ErpUrlPolicy.resolveNotificationRoute(mapOf("orderId" to "ord-456"))
        )
        assertEquals(
            "/app",
            ErpUrlPolicy.resolveNotificationRoute(emptyMap())
        )
    }

    @Test
    fun authenticateUser_parsesTokenAndPermissions() = runBlocking {
        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setHeader("Content-Type", "application/json")
                .setBody(
                    """
                    {
                      "success": true,
                      "token": "signed-jwt-token-123",
                      "id": "usr-42",
                      "name": "Riya Patel",
                      "username": "riya",
                      "role": "SALES",
                      "employeeId": "emp-9",
                      "permissions": {
                        "mobileApp.view": true,
                        "orders.view": true,
                        "users.manage": false
                      }
                    }
                    """.trimIndent()
                )
        )

        val result = ErpApiClient.authenticateUser("riya", "secret")
        assertTrue(result.isSuccess)
        val session = result.getOrThrow()
        assertEquals("signed-jwt-token-123", session.authToken)
        assertEquals("usr-42", session.userId)
        assertEquals("Riya Patel", session.name)
        assertEquals("SALES", session.role)
        assertEquals("emp-9", session.employeeId)
        assertTrue(session.canUseMobileApp)
        assertTrue(session.hasPermission("orders.view"))
        assertFalse(session.hasPermission("users.manage"))
    }

    @Test
    fun fetchMe_returnsUpdatedSessionAndCanDisableMobileAccess() = runBlocking {
        ErpApiClient.setTestOverrides(server.url("/").toString().trimEnd('/'), "active-token")
        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setHeader("Content-Type", "application/json")
                .setBody(
                    """
                    {
                      "user": {
                        "id": "usr-42",
                        "name": "Riya Patel",
                        "username": "riya",
                        "role": "SALES",
                        "employeeId": "emp-9",
                        "permissions": {
                          "mobileApp.view": false
                        }
                      }
                    }
                    """.trimIndent()
                )
        )

        val result = ErpApiClient.fetchMe()
        assertTrue(result.isSuccess)
        val session = result.getOrThrow()
        assertEquals("active-token", session.authToken)
        assertFalse(session.canUseMobileApp)
    }

    @Test
    fun unauthorized401_triggersCallbackOnlyOnNonLoginPaths() = runBlocking {
        val unauthorizedHits = AtomicInteger(0)
        ErpApiClient.onUnauthorized = { unauthorizedHits.incrementAndGet() }

        // Login 401 must NOT trigger global unauthorized callback
        server.enqueue(
            MockResponse()
                .setResponseCode(401)
                .setBody("""{"error":"Invalid username or password"}""")
        )
        val loginRes = ErpApiClient.authenticateUser("riya", "wrong")
        assertTrue(loginRes.isFailure)
        assertEquals(0, unauthorizedHits.get())

        // Non-login /api/auth/me 401 MUST trigger global unauthorized callback
        ErpApiClient.setTestOverrides(server.url("/").toString().trimEnd('/'), "expired-token")
        server.enqueue(
            MockResponse()
                .setResponseCode(401)
                .setBody("""{"error":"Unauthorized"}""")
        )
        val meRes = ErpApiClient.fetchMe()
        assertTrue(meRes.isFailure)
        assertEquals(1, unauthorizedHits.get())

        // Logout 401 must NOT trigger global unauthorized callback
        server.enqueue(MockResponse().setResponseCode(401).setBody("{}"))
        ErpApiClient.logout()
        assertEquals(1, unauthorizedHits.get())
    }
}
