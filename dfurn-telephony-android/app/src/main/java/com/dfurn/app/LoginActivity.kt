package com.dfurn.app

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.dfurn.app.databinding.ActivityLoginBinding
import kotlinx.coroutines.launch
import java.net.ConnectException
import java.net.SocketTimeoutException
import java.net.UnknownHostException

class LoginActivity : AppCompatActivity() {

    private lateinit var binding: ActivityLoginBinding

    companion object {
        private const val MOBILE_ACCESS_DISABLED_MSG =
            "Mobile App access is disabled for your account. Contact Super Admin."
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityLoginBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val existingSession = AuthSessionManager.getSession(this)
        if (existingSession != null) {
            if (existingSession.canUseMobileApp) {
                CrashReporter.syncUser(existingSession)
                DfurnFirebaseMessagingService.syncCurrentToken(applicationContext)
                launchMainAndFinish()
                return
            } else {
                AuthSessionManager.clearSession(this)
                CrashReporter.syncUser(null)
                showError(MOBILE_ACCESS_DISABLED_MSG)
            }
        }

        binding.etLoginPassword.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                attemptLogin()
                true
            } else {
                false
            }
        }

        binding.btnLoginSubmit.setOnClickListener {
            attemptLogin()
        }

        binding.tvLoginPrivacyLink.setOnClickListener {
            val privacyUrl = "${BuildConfig.ERP_BASE_URL.trimEnd('/')}/privacy"
            try {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(privacyUrl)))
            } catch (_: ActivityNotFoundException) {
                Toast.makeText(this, "No browser app found to open privacy policy.", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun attemptLogin() {
        val username = binding.etLoginUsername.text?.toString()?.trim().orEmpty()
        val password = binding.etLoginPassword.text?.toString().orEmpty()

        if (username.isEmpty() || password.isEmpty()) {
            showError("Please enter both username and password.")
            return
        }

        hideError()
        setSubmitting(true)

        lifecycleScope.launch {
            val result = ErpApiClient.authenticateUser(username, password)
            if (isFinishing || isDestroyed) return@launch
            setSubmitting(false)

            result.fold(
                onSuccess = { session ->
                    if (!session.canUseMobileApp) {
                        showError(MOBILE_ACCESS_DISABLED_MSG)
                        return@fold
                    }
                    AuthSessionManager.saveSession(this@LoginActivity, session)
                    CrashReporter.syncUser(session)
                    DfurnFirebaseMessagingService.syncCurrentToken(applicationContext)
                    launchMainAndFinish()
                },
                onFailure = { error ->
                    val message = when (error) {
                        is UnknownHostException,
                        is ConnectException -> "No internet connection. Check your network and try again."
                        is SocketTimeoutException -> "Server timed out. Please try again in a moment."
                        else -> sanitizeMessage(error.message ?: "Sign in failed. Please try again.")
                    }
                    showError(message)
                }
            )
        }
    }

    private fun launchMainAndFinish() {
        val dataExtras = mapOf(
            "route" to intent?.getStringExtra("route"),
            "href" to intent?.getStringExtra("href"),
            "leadId" to intent?.getStringExtra("leadId"),
            "orderId" to intent?.getStringExtra("orderId")
        )
        val openRouteExtra = intent?.getStringExtra(MainActivity.EXTRA_OPEN_ROUTE)
        val hasRouteSignal = !openRouteExtra.isNullOrBlank() || dataExtras.values.any { !it.isNullOrBlank() }

        val nextIntent = Intent(this, MainActivity::class.java).apply {
            if (hasRouteSignal) {
                putExtra(
                    MainActivity.EXTRA_OPEN_ROUTE,
                    ErpUrlPolicy.resolveIntentRoute(openRouteExtra, dataExtras)
                )
            }
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
        }
        startActivity(nextIntent)
        finish()
    }

    private fun setSubmitting(submitting: Boolean) {
        binding.btnLoginSubmit.isEnabled = !submitting
        binding.btnLoginSubmit.text = if (submitting) "Signing In..." else "Sign In"
        binding.etLoginUsername.isEnabled = !submitting
        binding.etLoginPassword.isEnabled = !submitting
    }

    private fun showError(message: String) {
        binding.tvLoginError.text = sanitizeMessage(message)
        binding.tvLoginError.visibility = View.VISIBLE
    }

    private fun hideError() {
        binding.tvLoginError.text = ""
        binding.tvLoginError.visibility = View.GONE
    }

    private fun sanitizeMessage(text: String): String =
        text.replace('\u2014', '-').trim()
}
