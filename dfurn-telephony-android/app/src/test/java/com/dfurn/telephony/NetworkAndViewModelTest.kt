package com.dfurn.telephony

import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class NetworkAndViewModelTest {

    private lateinit var server: MockWebServer

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        SupabaseCloudClient.setTestOverrides(
            baseUrl = server.url("/").toString(),
            token = "test_bearer_token"
        )
        SupabaseCloudClient.onUnauthorized = null
    }

    @After
    fun tearDown() {
        SupabaseCloudClient.setTestOverrides(null, null)
        SupabaseCloudClient.onUnauthorized = null
        server.shutdown()
    }

    @Test
    fun `shouldReuseExistingVisit only reuses SCHEDULED or IN_PROGRESS`() {
        assertTrue(LeadRules.shouldReuseExistingVisit("SCHEDULED"))
        assertTrue(LeadRules.shouldReuseExistingVisit("in_progress"))
        assertFalse(LeadRules.shouldReuseExistingVisit("COMPLETED"))
        assertFalse(LeadRules.shouldReuseExistingVisit("CANCELLED"))
        assertFalse(LeadRules.shouldReuseExistingVisit(null))
    }

    @Test
    fun `defaultRolePermissions enforces leads edit parity`() {
        val sales = LeadRules.defaultRolePermissions("SALES")
        val manager = LeadRules.defaultRolePermissions("MANAGER")
        val analyst = LeadRules.defaultRolePermissions("LEAD_ANALYST")
        val admin = LeadRules.defaultRolePermissions("SUPER_ADMIN")

        assertEquals(true, sales["leads.view"])
        assertEquals(false, sales["leads.edit"])
        assertEquals(true, manager["leads.edit"])
        assertEquals(false, analyst["leads.edit"])
        assertEquals(true, admin["leads.edit"])
        assertEquals(true, analyst["leads.teamActivity"])
    }

    @Test
    fun `global 401 interceptor invokes onUnauthorized on protected endpoint`() = runBlocking {
        var unauthorizedTriggered = false
        SupabaseCloudClient.onUnauthorized = { unauthorizedTriggered = true }

        server.enqueue(
            MockResponse()
                .setResponseCode(401)
                .setBody("""{"error":"Unauthorized"}""")
        )

        val res = SupabaseCloudClient.fetchAppVersion()
        assertTrue(res.isFailure)
        assertTrue(unauthorizedTriggered)
    }

    @Test
    fun `checkInSiteVisit parses blocked 403 and verified 200 responses accurately`() = runBlocking {
        server.enqueue(
            MockResponse()
                .setResponseCode(403)
                .setBody("""{"error":"Check-in blocked","blocked":true,"distanceMeters":420}""")
        )

        val blockedRes = SupabaseCloudClient.checkInSiteVisit(
            visitId = null,
            leadId = "lead_1",
            lat = 23.0225,
            lng = 72.5714
        )
        assertTrue(blockedRes.isSuccess)
        val blockedVal = blockedRes.getOrThrow()
        assertTrue(blockedVal.blocked)
        assertFalse(blockedVal.isGeofenceVerified)
        assertEquals(420, blockedVal.distanceMeters)

        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody("""{"ok":true,"isGeofenceVerified":true,"distanceMeters":45,"visit":{"id":"visit_99"}}""")
        )

        val okRes = SupabaseCloudClient.checkInSiteVisit(
            visitId = null,
            leadId = "lead_1",
            lat = 23.0225,
            lng = 72.5714
        )
        assertTrue(okRes.isSuccess)
        val okVal = okRes.getOrThrow()
        assertFalse(okVal.blocked)
        assertTrue(okVal.isGeofenceVerified)
        assertEquals("visit_99", okVal.visitId)
        assertEquals(45, okVal.distanceMeters)
    }

    @Test
    fun `fetchAppVersion parses release metadata from backend`() = runBlocking {
        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody(
                    """{
                        "latestVersionCode": 18,
                        "latestVersionName": "3.0.0",
                        "minSupportedVersionCode": 16,
                        "downloadPath": "/downloads/dfurn.apk",
                        "apkUrl": "https://dfurn.example.com/downloads/dfurn.apk",
                        "releaseNotes": "Firebase notifications & performance upgrade"
                    }""".trimIndent()
                )
        )

        val res = SupabaseCloudClient.fetchAppVersion()
        assertTrue(res.isSuccess)
        val info = res.getOrThrow()
        assertEquals(18, info.latestVersionCode)
        assertEquals("3.0.0", info.latestVersionName)
        assertEquals(16, info.minSupportedVersionCode)
        assertEquals("/downloads/dfurn.apk", info.downloadPath)
    }

    @Test
    fun `fetchAndUpdateAdminNotificationSettings roundtrips switches and digest time`() = runBlocking {
        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody(
                    """{
                        "settings": {
                            "noteReviewEnabled": true,
                            "leadConvertedEnabled": true,
                            "siteVisitCompletedEnabled": false,
                            "aiLeadsVerifiedEnabled": true,
                            "dailyDigestEnabled": true,
                            "dailyDigestTime": "18:15",
                            "lastDigestSentDate": "2026-12-08"
                        }
                    }""".trimIndent()
                )
        )

        val fetched = SupabaseCloudClient.fetchAdminNotificationSettings().getOrThrow()
        assertTrue(fetched.noteReviewEnabled)
        assertFalse(fetched.siteVisitCompletedEnabled)
        assertEquals("18:15", fetched.dailyDigestTime)
        assertEquals("2026-12-08", fetched.lastDigestSentDate)

        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody(
                    """{
                        "success": true,
                        "settings": {
                            "noteReviewEnabled": true,
                            "leadConvertedEnabled": true,
                            "siteVisitCompletedEnabled": true,
                            "aiLeadsVerifiedEnabled": false,
                            "dailyDigestEnabled": true,
                            "dailyDigestTime": "19:30"
                        }
                    }""".trimIndent()
                )
        )

        val saved = SupabaseCloudClient.updateAdminNotificationSettings(
            AdminNotificationSettings(
                noteReviewEnabled = true,
                leadConvertedEnabled = true,
                siteVisitCompletedEnabled = true,
                aiLeadsVerifiedEnabled = false,
                dailyDigestEnabled = true,
                dailyDigestTime = "19:30"
            )
        ).getOrThrow()
        assertEquals("19:30", saved.dailyDigestTime)
        assertFalse(saved.aiLeadsVerifiedEnabled)

        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody(
                    """{
                        "success": true,
                        "preview": true,
                        "dateStr": "2026-12-08",
                        "callsCount": 14,
                        "connectedCount": 6,
                        "visitsCompletedCount": 2,
                        "conversionsCount": 1,
                        "pendingAiCount": 4,
                        "summary": "14 calls (6 connected)"
                    }""".trimIndent()
                )
        )
        val preview = SupabaseCloudClient.previewDailyDigest().getOrThrow()
        assertEquals("2026-12-08", preview.dateStr)
        assertEquals(14, preview.callsCount)
        assertEquals(6, preview.connectedCount)
        assertEquals(2, preview.visitsCompletedCount)
        assertEquals(1, preview.conversionsCount)
        assertEquals(4, preview.pendingAiCount)

        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody("""{"success":true,"summary":"14 calls (6 connected)"}""")
        )
        val digestSummary = SupabaseCloudClient.triggerDailyDigestNow().getOrThrow()
        assertEquals("14 calls (6 connected)", digestSummary)
    }

    @Test
    fun `authenticateUser skips redundant auth me call when login includes employee snapshot`() = runBlocking {
        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody(
                    """{
                        "success": true,
                        "token": "signed-jwt-123",
                        "id": "usr_1",
                        "name": "Rohan Rep",
                        "role": "SALES",
                        "employeeId": "emp_1",
                        "assignedCategories": ["CORPORATE_OFFICE", "IT_TECH"],
                        "isOnDuty": true,
                        "permissions": {"leads.view": true, "leads.edit": true}
                    }""".trimIndent()
                )
        )

        val res = SupabaseCloudClient.authenticateUser("rohan", "secret")
        assertTrue(res.isSuccess)
        val session = res.getOrThrow()
        assertEquals("signed-jwt-123", session.authToken)
        assertEquals("emp_1", session.employeeId)
        assertEquals(listOf("CORPORATE_OFFICE", "IT_TECH"), session.assignedCategories)
        assertEquals(true, session.hasPermission("leads.edit"))
        assertEquals(1, server.requestCount)
    }

    @Test
    fun `parseLeadsPageResponse parses server-wide kpis summary`() {
        val json = org.json.JSONObject(
            """{
                "success": true,
                "count": 1,
                "hasMore": true,
                "nextCursor": "lead_2",
                "kpis": {
                    "totalLeads": 142,
                    "tierHighCount": 38,
                    "dueTodayCount": 7,
                    "priorityCount": 12
                },
                "leads": [
                    {
                        "id": "lead_1",
                        "leadCode": "DF-LEAD-2026-00001",
                        "companyName": "Acme Corp",
                        "phone": "+91 98250 11111",
                        "officeSqFt": 6500,
                        "city": "Ahmedabad",
                        "status": "NEW"
                    }
                ]
            }""".trimIndent()
        )

        val page = SupabaseCloudClient.parseLeadsPageResponse(json)
        assertEquals(1, page.leads.size)
        assertEquals(6500, page.leads[0].officeSqFt)
        assertEquals("lead_2", page.nextCursor)
        assertTrue(page.hasMore)
        assertEquals(142, page.kpis?.totalLeads)
        assertEquals(38, page.kpis?.tierHighCount)
        assertEquals(7, page.kpis?.dueTodayCount)
        assertEquals(12, page.kpis?.priorityCount)
    }
}
