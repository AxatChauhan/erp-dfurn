package com.dfurn.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Message
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.view.View
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.lifecycle.lifecycleScope
import com.dfurn.app.databinding.ActivityMainBinding
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.File
import java.net.URLEncoder
import java.util.Collections
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.coroutines.resume

class MainActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_OPEN_ROUTE = "openRoute"
        private const val STATE_LAST_URL = "state_last_url"
        private const val JS_BRIDGE_NAME = "DfurnNative"
        private const val MOBILE_ACCESS_DISABLED_MSG =
            "Mobile App access is disabled for your account. Contact Super Admin."
    }

    private lateinit var binding: ActivityMainBinding
    private val baseUrl: String by lazy { BuildConfig.ERP_BASE_URL.trimEnd('/') }
    private val mainHandler = Handler(Looper.getMainLooper())
    private val isLoggingOut = AtomicBoolean(false)
    private val pendingTempWebViews = Collections.synchronizedSet(mutableSetOf<WebView>())

    private var activePrintWebView: WebView? = null
    private var mainFrameLoadFailed = false
    private var accessRevoked = false
    private var rendererGone = false
    private var webViewDestroyed = false
    private var lastAttemptedUrl: String? = null

    private var pendingFilePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingFileChooserParams: WebChromeClient.FileChooserParams? = null
    private var pendingCameraOutputUri: Uri? = null

    private var pendingGeoOrigin: String? = null
    private var pendingGeoCallback: GeolocationPermissions.Callback? = null

    private val unauthorizedListener: () -> Unit = {
        runOnUiThread {
            if (!isFinishing && !isDestroyed) {
                performNativeLogout(sessionExpired = true)
            }
        }
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { /* Notification delivery gracefully degrades when denied */ }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = pendingFilePathCallback
        val cameraUri = pendingCameraOutputUri
        pendingFilePathCallback = null
        pendingFileChooserParams = null
        pendingCameraOutputUri = null

        if (callback == null) return@registerForActivityResult
        try {
            val uris = extractChosenUris(result.resultCode, result.data, cameraUri)
            callback.onReceiveValue(uris)
        } catch (e: Exception) {
            CrashReporter.recordNonFatal("file_chooser_result", e)
            callback.onReceiveValue(null)
        }
    }

    private val cameraPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val callback = pendingFilePathCallback ?: return@registerForActivityResult
        val params = pendingFileChooserParams
        try {
            launchFileChooserIntent(params, allowCamera = granted)
        } catch (e: Exception) {
            CrashReporter.recordNonFatal("camera_permission_launch_chooser", e)
            pendingFilePathCallback = null
            pendingFileChooserParams = null
            pendingCameraOutputUri = null
            callback.onReceiveValue(null)
        }
    }

    private val locationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val origin = pendingGeoOrigin
        val callback = pendingGeoCallback
        pendingGeoOrigin = null
        pendingGeoCallback = null
        if (origin != null && callback != null) {
            val granted = results[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
                results[Manifest.permission.ACCESS_COARSE_LOCATION] == true
            callback.invoke(origin, granted, false)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val session = AuthSessionManager.getSession(this)
        if (session == null || !session.canUseMobileApp) {
            redirectToLogin(forwardRoute = true)
            return
        }

        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        ErpApiClient.onUnauthorized = unauthorizedListener
        CrashReporter.syncUser(session)
        DfurnFirebaseMessagingService.syncCurrentToken(applicationContext)

        requestNotificationPermissionIfNeeded()
        setupOverlayActions()
        setupSwipeRefresh()
        setupBackNavigation()
        configureWebView()
        syncSessionCookies(session)

        val restoredUrl = savedInstanceState
            ?.getString(STATE_LAST_URL)
            ?.takeIf { ErpUrlPolicy.isSameOrigin(it, baseUrl) }
        val startUrl = restoredUrl ?: "$baseUrl${resolveIntentRoute(intent)}"
        lastAttemptedUrl = startUrl
        binding.erpWebView.loadUrl(startUrl)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        val urlToSave = lastAttemptedUrl?.takeIf { ErpUrlPolicy.isSameOrigin(it, baseUrl) }
        if (!urlToSave.isNullOrBlank()) {
            outState.putString(STATE_LAST_URL, urlToSave)
        }
    }

    override fun onResume() {
        super.onResume()
        if (::binding.isInitialized && !isLoggingOut.get() && !webViewDestroyed) {
            binding.erpWebView.onResume()
            refreshLiveSession()
        }
    }

    override fun onPause() {
        if (::binding.isInitialized && !webViewDestroyed) {
            binding.erpWebView.onPause()
        }
        super.onPause()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (!::binding.isInitialized) return
        if (!hasRouteSignal(intent)) return
        val safeRoute = resolveIntentRoute(intent)
        val targetUrl = "$baseUrl$safeRoute"
        lastAttemptedUrl = targetUrl
        if (rendererGone || webViewDestroyed) {
            recreate()
            return
        }
        if (!accessRevoked) {
            hideErrorOverlay()
            binding.erpWebView.loadUrl(targetUrl)
        }
    }

    override fun onDestroy() {
        if (ErpApiClient.onUnauthorized === unauthorizedListener) {
            ErpApiClient.onUnauthorized = null
        }
        mainHandler.removeCallbacksAndMessages(null)
        resolveFileChooser(null)
        pendingGeoCallback?.let { cb ->
            pendingGeoOrigin?.let { origin -> cb.invoke(origin, false, false) }
        }
        pendingGeoCallback = null
        pendingGeoOrigin = null

        destroyTempWebViews()
        destroyPrintWebView()
        if (::binding.isInitialized && !webViewDestroyed) {
            webViewDestroyed = true
            binding.erpWebView.removeJavascriptInterface(JS_BRIDGE_NAME)
            binding.erpWebView.stopLoading()
            binding.erpWebView.destroy()
        }
        super.onDestroy()
    }

    private fun extractFcmDataExtras(targetIntent: Intent?): Map<String, String?> = mapOf(
        "route" to targetIntent?.getStringExtra("route"),
        "href" to targetIntent?.getStringExtra("href"),
        "leadId" to targetIntent?.getStringExtra("leadId"),
        "orderId" to targetIntent?.getStringExtra("orderId")
    )

    private fun hasRouteSignal(targetIntent: Intent?): Boolean {
        if (targetIntent == null) return false
        if (!targetIntent.getStringExtra(EXTRA_OPEN_ROUTE).isNullOrBlank()) return true
        return extractFcmDataExtras(targetIntent).values.any { !it.isNullOrBlank() }
    }

    private fun resolveIntentRoute(targetIntent: Intent?): String {
        return ErpUrlPolicy.resolveIntentRoute(
            targetIntent?.getStringExtra(EXTRA_OPEN_ROUTE),
            extractFcmDataExtras(targetIntent)
        )
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun setupOverlayActions() {
        binding.btnRetry.setOnClickListener {
            if (rendererGone) {
                recreate()
            } else if (accessRevoked) {
                refreshLiveSession(forceReloadIfAllowed = true)
            } else {
                hideErrorOverlay()
                mainFrameLoadFailed = false
                if (!webViewDestroyed) {
                    binding.erpWebView.reload()
                }
            }
        }
        binding.btnErrorLogout.setOnClickListener {
            performNativeLogout(sessionExpired = false)
        }
    }

    private fun setupSwipeRefresh() {
        binding.swipeRefresh.setColorSchemeResources(R.color.dfurn_orange, R.color.dfurn_black)
        binding.swipeRefresh.setOnChildScrollUpCallback { _, _ ->
            webViewDestroyed || binding.erpWebView.scrollY > 0 || binding.erpWebView.canScrollVertically(-1)
        }
        binding.swipeRefresh.setOnRefreshListener {
            if (rendererGone || webViewDestroyed) {
                binding.swipeRefresh.isRefreshing = false
                recreate()
                return@setOnRefreshListener
            }
            mainFrameLoadFailed = false
            binding.erpWebView.reload()
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (::binding.isInitialized && !webViewDestroyed && binding.erpWebView.canGoBack()) {
                    binding.erpWebView.goBack()
                } else {
                    finish()
                }
            }
        })
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val webView = binding.erpWebView
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            loadWithOverviewMode = true
            useWideViewPort = true
            setSupportMultipleWindows(true)
            javaScriptCanOpenWindowsAutomatically = true
            setGeolocationEnabled(true)
            allowFileAccess = false
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            userAgentString = "$userAgentString DfurnAndroid/${BuildConfig.VERSION_NAME}"
        }

        val bridge = ErpJsBridge(
            context = applicationContext,
            onPrintHtml = { html, title ->
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        printHtmlDocument(html, title)
                    }
                }
            },
            onLogoutRequested = {
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        performNativeLogout(sessionExpired = false)
                    }
                }
            },
            onShareFile = { file, mimeType, displayName ->
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        shareExportedFile(file, mimeType, displayName)
                    }
                }
            },
            onError = { message ->
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        Toast.makeText(this, sanitizeMessage(message), Toast.LENGTH_SHORT).show()
                    }
                }
            }
        )

        webView.addJavascriptInterface(bridge, JS_BRIDGE_NAME)
        webView.webViewClient = ErpWebViewClient()
        webView.webChromeClient = ErpWebChromeClient()
        webView.setDownloadListener { url, _, contentDisposition, mimeType, _ ->
            if (url.isNullOrBlank()) return@setDownloadListener
            if (url.startsWith("blob:") || url.startsWith("data:")) {
                Toast.makeText(
                    this,
                    "Please use the Share or Export button inside the page.",
                    Toast.LENGTH_SHORT
                ).show()
                return@setDownloadListener
            }
            if (ErpUrlPolicy.isSameOrigin(url, baseUrl)) {
                downloadAndOpenProtectedFile(url, contentDisposition, mimeType)
            } else {
                openExternalUrl(url, ErpUrlPolicy.classifyUrl(url, baseUrl))
            }
        }
    }

    private fun syncSessionCookies(session: LoggedInUserSession) {
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        val secureAttr = if (baseUrl.startsWith("https://", ignoreCase = true)) "; Secure" else ""
        val commonAttrs = "Path=/; Max-Age=604800; SameSite=Lax$secureAttr"

        fun setCookieValue(name: String, rawValue: String) {
            val cleaned = rawValue.replace("\r", "").replace("\n", "").replace(";", "").trim()
            val encoded = URLEncoder.encode(cleaned, "UTF-8").replace("+", "%20")
            cookieManager.setCookie(baseUrl, "$name=$encoded; $commonAttrs")
        }

        setCookieValue("auth_token", session.authToken)
        setCookieValue("user_role", session.role)
        setCookieValue("user_name", session.name)
        setCookieValue("user_id", session.userId)
        if (!session.employeeId.isNullOrBlank()) {
            setCookieValue("employee_id", session.employeeId)
        } else {
            cookieManager.setCookie(baseUrl, "employee_id=; Path=/; Max-Age=0; SameSite=Lax$secureAttr")
        }
        cookieManager.flush()
    }

    private fun handleNavigationUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        return when (val action = ErpUrlPolicy.classifyUrl(url, baseUrl)) {
            ErpUrlPolicy.UrlAction.INTERNAL_WEB -> false
            ErpUrlPolicy.UrlAction.LOGOUT_LOGIN -> {
                performNativeLogout(sessionExpired = false)
                true
            }
            ErpUrlPolicy.UrlAction.PDF_DOWNLOAD -> {
                downloadAndOpenProtectedFile(url, null, null)
                true
            }
            ErpUrlPolicy.UrlAction.EXTERNAL_INTENT,
            ErpUrlPolicy.UrlAction.EXTERNAL_BROWSER -> {
                openExternalUrl(url, action)
                true
            }
        }
    }

    private fun openExternalUrl(url: String, action: ErpUrlPolicy.UrlAction) {
        try {
            val intentAction = if (url.startsWith("tel:", ignoreCase = true)) {
                Intent.ACTION_DIAL
            } else {
                Intent.ACTION_VIEW
            }
            val intent = Intent(intentAction, Uri.parse(url))
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            val label = if (action == ErpUrlPolicy.UrlAction.EXTERNAL_INTENT) {
                "No app available to handle this action."
            } else {
                "No browser app available to open this link."
            }
            Toast.makeText(this, label, Toast.LENGTH_SHORT).show()
        } catch (e: Exception) {
            CrashReporter.recordNonFatal("external_url_open", e)
            Toast.makeText(this, "Unable to open link.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun downloadAndOpenProtectedFile(
        url: String,
        contentDisposition: String?,
        mimeType: String?
    ) {
        val filename = extractFilename(contentDisposition, url, mimeType)
        val safeMime = mimeType?.substringBefore(';')?.trim()
            ?.takeIf { it.isNotBlank() && it != "application/octet-stream" }
            ?: inferMimeType(filename)

        val exportsDir = File(cacheDir, "exports").apply { mkdirs() }
        val destFile = File(exportsDir, filename)

        Toast.makeText(this, "Downloading document...", Toast.LENGTH_SHORT).show()
        lifecycleScope.launch {
            val result = ErpApiClient.downloadProtectedFile(url, destFile)
            if (isFinishing || isDestroyed) return@launch
            result.fold(
                onSuccess = { file -> openOrShareExportedFile(file, safeMime, filename) },
                onFailure = { error ->
                    CrashReporter.recordNonFatal("protected_file_download", error)
                    Toast.makeText(
                        this@MainActivity,
                        sanitizeMessage(error.message ?: "Download failed."),
                        Toast.LENGTH_SHORT
                    ).show()
                }
            )
        }
    }

    private fun openOrShareExportedFile(file: File, mimeType: String, displayName: String) {
        try {
            val uri = FileProvider.getUriForFile(
                this,
                "${BuildConfig.APPLICATION_ID}.fileprovider",
                file
            )
            val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, mimeType)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            try {
                startActivity(viewIntent)
            } catch (_: ActivityNotFoundException) {
                shareExportedFile(file, mimeType, displayName)
            }
        } catch (e: Exception) {
            CrashReporter.recordNonFatal("open_exported_file", e)
            Toast.makeText(this, "Unable to open file.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun shareExportedFile(file: File, mimeType: String, displayName: String) {
        try {
            val uri = FileProvider.getUriForFile(
                this,
                "${BuildConfig.APPLICATION_ID}.fileprovider",
                file
            )
            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_TITLE, displayName)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(Intent.createChooser(shareIntent, "Share $displayName"))
        } catch (e: Exception) {
            CrashReporter.recordNonFatal("share_exported_file", e)
            Toast.makeText(this, "Unable to share file.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun extractFilename(contentDisposition: String?, url: String, mimeType: String?): String {
        if (!contentDisposition.isNullOrBlank()) {
            val match = Regex("""filename\*?=(?:UTF-8'')?\"?([^\";]+)\"?""", RegexOption.IGNORE_CASE)
                .find(contentDisposition)
            val rawName = match?.groupValues?.getOrNull(1)?.trim()
            if (!rawName.isNullOrBlank()) {
                return ErpUrlPolicy.sanitizeFilename(rawName, mimeType)
            }
        }
        val ext = when (mimeType?.substringBefore(';')?.trim()?.lowercase()) {
            "text/csv" -> ".csv"
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" -> ".xlsx"
            "application/vnd.ms-excel" -> ".xls"
            "application/zip" -> ".zip"
            "image/png" -> ".png"
            "image/jpeg" -> ".jpg"
            else -> ".pdf"
        }
        return ErpUrlPolicy.resolveFilenameFromUrl(url, ext)
    }

    private fun inferMimeType(filename: String): String {
        val lower = filename.lowercase()
        return when {
            lower.endsWith(".pdf") -> "application/pdf"
            lower.endsWith(".csv") -> "text/csv"
            lower.endsWith(".xlsx") -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            lower.endsWith(".xls") -> "application/vnd.ms-excel"
            lower.endsWith(".png") -> "image/png"
            lower.endsWith(".jpg") || lower.endsWith(".jpeg") -> "image/jpeg"
            lower.endsWith(".zip") -> "application/zip"
            else -> "application/octet-stream"
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun printHtmlDocument(html: String, title: String) {
        try {
            destroyPrintWebView()
            val printView = WebView(this).apply {
                settings.javaScriptEnabled = false
                settings.allowFileAccess = false
                settings.allowContentAccess = false
            }
            activePrintWebView = printView

            var printDispatched = false
            printView.webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    if (printDispatched || isFinishing || isDestroyed || view == null) return
                    printDispatched = true
                    val printManager = getSystemService(Context.PRINT_SERVICE) as? PrintManager
                    if (printManager == null) {
                        Toast.makeText(
                            this@MainActivity,
                            "Print service is not available on this device.",
                            Toast.LENGTH_SHORT
                        ).show()
                        return
                    }
                    try {
                        val adapter = view.createPrintDocumentAdapter(title)
                        printManager.print(title, adapter, PrintAttributes.Builder().build())
                    } catch (e: Exception) {
                        CrashReporter.recordNonFatal("print_manager_start", e)
                        Toast.makeText(
                            this@MainActivity,
                            "Unable to start print job.",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
            }

            printView.loadDataWithBaseURL(baseUrl, html, "text/html", "UTF-8", null)
        } catch (e: Exception) {
            CrashReporter.recordNonFatal("print_html_document", e)
            Toast.makeText(this, "Unable to prepare print preview.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun destroyPrintWebView() {
        activePrintWebView?.let { wv ->
            try {
                wv.stopLoading()
                wv.destroy()
            } catch (_: Exception) {}
        }
        activePrintWebView = null
    }

    private fun destroyTempWebViews() {
        val snapshot = synchronized(pendingTempWebViews) {
            val copy = pendingTempWebViews.toList()
            pendingTempWebViews.clear()
            copy
        }
        snapshot.forEach { wv ->
            try {
                wv.stopLoading()
                wv.destroy()
            } catch (_: Exception) {}
        }
    }

    private fun refreshLiveSession(forceReloadIfAllowed: Boolean = false) {
        lifecycleScope.launch {
            val result = ErpApiClient.fetchMe()
            if (isFinishing || isDestroyed || isLoggingOut.get()) return@launch
            result.onSuccess { refreshed ->
                AuthSessionManager.saveSession(this@MainActivity, refreshed)
                CrashReporter.syncUser(refreshed)
                syncSessionCookies(refreshed)
                if (!refreshed.canUseMobileApp) {
                    accessRevoked = true
                    if (!webViewDestroyed) {
                        binding.erpWebView.stopLoading()
                    }
                    showErrorOverlay(
                        title = "Mobile App Access Disabled",
                        body = MOBILE_ACCESS_DISABLED_MSG
                    )
                } else if (accessRevoked || forceReloadIfAllowed) {
                    accessRevoked = false
                    if (rendererGone || webViewDestroyed) {
                        recreate()
                        return@onSuccess
                    }
                    hideErrorOverlay()
                    mainFrameLoadFailed = false
                    binding.erpWebView.reload()
                }
            }
        }
    }

    private fun performNativeLogout(sessionExpired: Boolean) {
        if (!isLoggingOut.compareAndSet(false, true)) return
        if (ErpApiClient.onUnauthorized === unauthorizedListener) {
            ErpApiClient.onUnauthorized = null
        }

        if (::binding.isInitialized && !webViewDestroyed) {
            binding.erpWebView.stopLoading()
        }

        lifecycleScope.launch {
            try {
                withTimeoutOrNull(2000L) {
                    val fcmToken = fetchCurrentFcmTokenOrNull()
                    if (!fcmToken.isNullOrBlank()) {
                        ErpApiClient.unregisterDeviceToken(fcmToken)
                    }
                    ErpApiClient.logout()
                }
            } finally {
                withContext(NonCancellable + Dispatchers.Main) {
                    AuthSessionManager.clearSession(applicationContext)
                    CrashReporter.syncUser(null)
                    try {
                        WebStorage.getInstance().deleteAllData()
                    } catch (_: Exception) {}
                    try {
                        val cm = CookieManager.getInstance()
                        cm.removeAllCookies {
                            try {
                                CookieManager.getInstance().flush()
                            } catch (_: Exception) {}
                        }
                    } catch (_: Exception) {}
                    if (::binding.isInitialized && !webViewDestroyed) {
                        binding.erpWebView.clearHistory()
                    }
                    if (sessionExpired) {
                        Toast.makeText(
                            applicationContext,
                            "Session expired. Please sign in again.",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                    redirectToLogin()
                }
            }
        }
    }

    private suspend fun fetchCurrentFcmTokenOrNull(): String? = suspendCancellableCoroutine { cont ->
        try {
            FirebaseMessaging.getInstance().token
                .addOnSuccessListener { token ->
                    if (cont.isActive) cont.resume(token)
                }
                .addOnFailureListener {
                    if (cont.isActive) cont.resume(null)
                }
        } catch (_: Exception) {
            if (cont.isActive) cont.resume(null)
        }
    }

    private fun redirectToLogin(forwardRoute: Boolean = false) {
        val loginIntent = Intent(this, LoginActivity::class.java).apply {
            if (forwardRoute && hasRouteSignal(intent)) {
                putExtra(EXTRA_OPEN_ROUTE, resolveIntentRoute(intent))
            }
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
        }
        startActivity(loginIntent)
        finish()
    }

    private fun showErrorOverlay(title: String, body: String) {
        binding.swipeRefresh.isRefreshing = false
        binding.webProgress.visibility = View.GONE
        binding.tvErrorTitle.text = sanitizeMessage(title)
        binding.tvErrorBody.text = sanitizeMessage(body)
        binding.errorOverlay.visibility = View.VISIBLE
    }

    private fun hideErrorOverlay() {
        binding.errorOverlay.visibility = View.GONE
    }

    private fun resolveFileChooser(uris: Array<Uri>?) {
        val callback = pendingFilePathCallback
        pendingFilePathCallback = null
        pendingFileChooserParams = null
        pendingCameraOutputUri = null
        callback?.onReceiveValue(uris)
    }

    private fun acceptsImages(params: WebChromeClient.FileChooserParams?): Boolean {
        val types = params?.acceptTypes?.filter { it.isNotBlank() }.orEmpty()
        if (types.isEmpty()) return true
        return types.any { raw ->
            val t = raw.trim().lowercase()
            t == "*/*" || t.startsWith("image/") || t == ".jpg" || t == ".jpeg" || t == ".png" || t == ".webp"
        }
    }

    private fun createCameraCaptureIntent(): Intent? {
        return try {
            val imagesDir = File(cacheDir, "images").apply { mkdirs() }
            val photoFile = File(imagesDir, "capture-${System.currentTimeMillis()}.jpg")
            val photoUri = FileProvider.getUriForFile(
                this,
                "${BuildConfig.APPLICATION_ID}.fileprovider",
                photoFile
            )
            val captureIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, photoUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }
            if (captureIntent.resolveActivity(packageManager) == null) {
                pendingCameraOutputUri = null
                try {
                    photoFile.delete()
                } catch (_: Exception) {}
                null
            } else {
                pendingCameraOutputUri = photoUri
                captureIntent
            }
        } catch (e: Exception) {
            pendingCameraOutputUri = null
            CrashReporter.recordNonFatal("create_camera_intent", e)
            null
        }
    }

    private fun launchFileChooserIntent(
        params: WebChromeClient.FileChooserParams?,
        allowCamera: Boolean
    ) {
        val acceptTypes = params?.acceptTypes
            ?.map { it.trim() }
            ?.filter { it.isNotBlank() }
            .orEmpty()
        val allowMultiple = params?.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE

        val normalizedMimeTypes = acceptTypes.mapNotNull { entry ->
            when {
                entry.contains("/") -> entry
                entry.equals(".pdf", ignoreCase = true) -> "application/pdf"
                entry.equals(".jpg", ignoreCase = true) || entry.equals(".jpeg", ignoreCase = true) -> "image/jpeg"
                entry.equals(".png", ignoreCase = true) -> "image/png"
                entry.equals(".webp", ignoreCase = true) -> "image/webp"
                else -> null
            }
        }.distinct()

        val contentIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            when {
                normalizedMimeTypes.size == 1 -> type = normalizedMimeTypes.first()
                normalizedMimeTypes.size > 1 -> {
                    type = "*/*"
                    putExtra(Intent.EXTRA_MIME_TYPES, normalizedMimeTypes.toTypedArray())
                }
                else -> type = "*/*"
            }
            if (allowMultiple) {
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            }
        }

        val extraIntents = mutableListOf<Intent>()
        if (allowCamera && acceptsImages(params)) {
            createCameraCaptureIntent()?.let { extraIntents.add(it) }
        } else {
            pendingCameraOutputUri = null
        }

        val chooser = Intent.createChooser(contentIntent, "Select file or take photo").apply {
            if (extraIntents.isNotEmpty()) {
                putExtra(Intent.EXTRA_INITIAL_INTENTS, extraIntents.toTypedArray())
            }
        }
        fileChooserLauncher.launch(chooser)
    }

    private fun extractChosenUris(
        resultCode: Int,
        data: Intent?,
        cameraUri: Uri?
    ): Array<Uri>? {
        if (resultCode != RESULT_OK) return null

        val clipData = data?.clipData
        if (clipData != null && clipData.itemCount > 0) {
            val collected = mutableListOf<Uri>()
            for (i in 0 until clipData.itemCount) {
                clipData.getItemAt(i).uri?.let { collected.add(it) }
            }
            if (collected.isNotEmpty()) return collected.toTypedArray()
        }

        val singleData = data?.data
        if (singleData != null) return arrayOf(singleData)

        if (cameraUri != null) {
            val filePath = cameraUri.lastPathSegment
            val maybeFile = if (!filePath.isNullOrBlank()) File(File(cacheDir, "images"), filePath) else null
            if (maybeFile == null || (maybeFile.exists() && maybeFile.length() > 0L)) {
                return arrayOf(cameraUri)
            }
        }
        return null
    }

    private fun sanitizeMessage(text: String): String =
        text.replace('\u2014', '-').trim()

    private inner class ErpWebViewClient : WebViewClient() {

        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
            return handleNavigationUrl(request?.url?.toString())
        }

        @Deprecated("Deprecated in Java")
        override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
            return handleNavigationUrl(url)
        }

        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
            super.onPageStarted(view, url, favicon)
            mainFrameLoadFailed = false
            if (!url.isNullOrBlank() && ErpUrlPolicy.isSameOrigin(url, baseUrl)) {
                lastAttemptedUrl = url
            }
            if (!accessRevoked) {
                hideErrorOverlay()
            }
            binding.webProgress.visibility = View.VISIBLE
        }

        override fun onPageFinished(view: WebView?, url: String?) {
            super.onPageFinished(view, url)
            binding.swipeRefresh.isRefreshing = false
            binding.webProgress.visibility = View.GONE
            if (mainFrameLoadFailed || accessRevoked) {
                return
            }
            hideErrorOverlay()
        }

        override fun onReceivedError(
            view: WebView?,
            request: WebResourceRequest?,
            error: WebResourceError?
        ) {
            super.onReceivedError(view, request, error)
            if (request?.isForMainFrame != true) return
            if (error?.errorCode == ERROR_UNSUPPORTED_SCHEME) return
            mainFrameLoadFailed = true
            val desc = error?.description?.toString().orEmpty()
            val body = if (desc.isNotBlank()) {
                "Unable to load d'furn ERP ($desc). Check your connection and try again."
            } else {
                "Unable to load d'furn ERP. Check your internet connection and try again."
            }
            showErrorOverlay(title = "Connection Issue", body = body)
        }

        override fun onRenderProcessGone(view: WebView?, detail: RenderProcessGoneDetail?): Boolean {
            CrashReporter.recordNonFatal(
                "webview_render_gone",
                RuntimeException("WebView renderer gone, didCrash=${detail?.didCrash()}")
            )
            rendererGone = true
            if (!webViewDestroyed) {
                webViewDestroyed = true
                try {
                    binding.swipeRefresh.removeView(binding.erpWebView)
                } catch (_: Exception) {}
                try {
                    binding.erpWebView.removeJavascriptInterface(JS_BRIDGE_NAME)
                    binding.erpWebView.destroy()
                } catch (_: Exception) {}
            }
            showErrorOverlay(
                title = "Display Reset Required",
                body = "The ERP screen stopped unexpectedly. Tap Retry to reload."
            )
            return true
        }
    }

    private inner class ErpWebChromeClient : WebChromeClient() {

        override fun onProgressChanged(view: WebView?, newProgress: Int) {
            super.onProgressChanged(view, newProgress)
            if (newProgress in 1..99) {
                binding.webProgress.visibility = View.VISIBLE
                binding.webProgress.setProgressCompat(newProgress, true)
            } else {
                binding.webProgress.visibility = View.GONE
            }
        }

        override fun onShowFileChooser(
            webView: WebView?,
            filePathCallback: ValueCallback<Array<Uri>>?,
            fileChooserParams: FileChooserParams?
        ): Boolean {
            if (filePathCallback == null) return false
            resolveFileChooser(null)
            pendingFilePathCallback = filePathCallback
            pendingFileChooserParams = fileChooserParams

            return try {
                val wantsImage = acceptsImages(fileChooserParams)
                val hasCamera = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.CAMERA
                ) == PackageManager.PERMISSION_GRANTED

                if (wantsImage && !hasCamera) {
                    cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                } else {
                    launchFileChooserIntent(fileChooserParams, allowCamera = wantsImage && hasCamera)
                }
                true
            } catch (e: Exception) {
                CrashReporter.recordNonFatal("show_file_chooser", e)
                resolveFileChooser(null)
                Toast.makeText(this@MainActivity, "Unable to open file picker.", Toast.LENGTH_SHORT).show()
                false
            }
        }

        override fun onGeolocationPermissionsShowPrompt(
            origin: String?,
            callback: GeolocationPermissions.Callback?
        ) {
            if (origin.isNullOrBlank() || callback == null) {
                callback?.invoke(origin, false, false)
                return
            }
            if (!ErpUrlPolicy.isSameOrigin(origin, baseUrl)) {
                callback.invoke(origin, false, false)
                return
            }

            val hasFine = ContextCompat.checkSelfPermission(
                this@MainActivity,
                Manifest.permission.ACCESS_FINE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED
            val hasCoarse = ContextCompat.checkSelfPermission(
                this@MainActivity,
                Manifest.permission.ACCESS_COARSE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED

            if (hasFine || hasCoarse) {
                callback.invoke(origin, true, false)
                return
            }

            pendingGeoCallback?.let { prev ->
                pendingGeoOrigin?.let { prevOrigin -> prev.invoke(prevOrigin, false, false) }
            }
            pendingGeoOrigin = origin
            pendingGeoCallback = callback
            locationPermissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                )
            )
        }

        override fun onJsAlert(
            view: WebView?,
            url: String?,
            message: String?,
            result: JsResult?
        ): Boolean {
            if (isFinishing || isDestroyed) {
                result?.cancel()
                return true
            }
            var handled = false
            MaterialAlertDialogBuilder(this@MainActivity)
                .setTitle("d'furn")
                .setMessage(sanitizeMessage(message.orEmpty()))
                .setPositiveButton("OK") { _, _ ->
                    if (!handled) {
                        handled = true
                        result?.confirm()
                    }
                }
                .setOnCancelListener {
                    if (!handled) {
                        handled = true
                        result?.cancel()
                    }
                }
                .show()
            return true
        }

        override fun onJsConfirm(
            view: WebView?,
            url: String?,
            message: String?,
            result: JsResult?
        ): Boolean {
            if (isFinishing || isDestroyed) {
                result?.cancel()
                return true
            }
            var handled = false
            MaterialAlertDialogBuilder(this@MainActivity)
                .setTitle("Confirm")
                .setMessage(sanitizeMessage(message.orEmpty()))
                .setPositiveButton("OK") { _, _ ->
                    if (!handled) {
                        handled = true
                        result?.confirm()
                    }
                }
                .setNegativeButton("Cancel") { _, _ ->
                    if (!handled) {
                        handled = true
                        result?.cancel()
                    }
                }
                .setOnCancelListener {
                    if (!handled) {
                        handled = true
                        result?.cancel()
                    }
                }
                .show()
            return true
        }

        override fun onJsPrompt(
            view: WebView?,
            url: String?,
            message: String?,
            defaultValue: String?,
            result: JsPromptResult?
        ): Boolean {
            if (isFinishing || isDestroyed) {
                result?.cancel()
                return true
            }
            val input = EditText(this@MainActivity).apply {
                setText(defaultValue.orEmpty())
            }
            val container = FrameLayout(this@MainActivity).apply {
                val pad = (20 * resources.displayMetrics.density).toInt()
                setPadding(pad, pad / 2, pad, 0)
                addView(input)
            }
            var handled = false
            MaterialAlertDialogBuilder(this@MainActivity)
                .setTitle("d'furn")
                .setMessage(sanitizeMessage(message.orEmpty()))
                .setView(container)
                .setPositiveButton("OK") { _, _ ->
                    if (!handled) {
                        handled = true
                        result?.confirm(input.text?.toString().orEmpty())
                    }
                }
                .setNegativeButton("Cancel") { _, _ ->
                    if (!handled) {
                        handled = true
                        result?.cancel()
                    }
                }
                .setOnCancelListener {
                    if (!handled) {
                        handled = true
                        result?.cancel()
                    }
                }
                .show()
            return true
        }

        override fun onCreateWindow(
            view: WebView?,
            isDialog: Boolean,
            isUserGesture: Boolean,
            resultMsg: Message?
        ): Boolean {
            val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
            val tempWebView = WebView(this@MainActivity)
            pendingTempWebViews.add(tempWebView)

            val destroyed = AtomicBoolean(false)
            fun cleanupTemp() {
                if (destroyed.compareAndSet(false, true)) {
                    pendingTempWebViews.remove(tempWebView)
                    try {
                        tempWebView.stopLoading()
                        tempWebView.destroy()
                    } catch (_: Exception) {}
                }
            }

            fun routePopupUrl(targetUrl: String?) {
                if (!targetUrl.isNullOrBlank()) {
                    val handledExternally = handleNavigationUrl(targetUrl)
                    if (!handledExternally &&
                        ErpUrlPolicy.isSameOrigin(targetUrl, baseUrl) &&
                        !isFinishing &&
                        !isDestroyed &&
                        !webViewDestroyed
                    ) {
                        lastAttemptedUrl = targetUrl
                        binding.erpWebView.loadUrl(targetUrl)
                    }
                }
                cleanupTemp()
            }

            tempWebView.webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    routePopupUrl(request?.url?.toString())
                    return true
                }

                @Deprecated("Deprecated in Java")
                override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                    routePopupUrl(url)
                    return true
                }
            }

            transport.webView = tempWebView
            resultMsg.sendToTarget()
            mainHandler.postDelayed({ cleanupTemp() }, 15_000L)
            return true
        }
    }
}
