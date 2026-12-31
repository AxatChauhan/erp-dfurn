package com.dfurn.telephony

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.inputmethod.EditorInfo
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AppCompatDelegate
import androidx.lifecycle.lifecycleScope
import com.dfurn.telephony.databinding.ActivityLoginBinding
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class LoginActivity : AppCompatActivity() {

    private lateinit var binding: ActivityLoginBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO)
        super.onCreate(savedInstanceState)

        SupabaseCloudClient.init(applicationContext)

        lifecycleScope.launch {
            // Read EncryptedSharedPreferences off Main Thread to prevent Keystore stutter on first cold launch
            val existing = withContext(Dispatchers.IO) {
                AuthSessionManager.getSession(this@LoginActivity)
            }
            if (isFinishing || isDestroyed) return@launch
            if (existing != null) {
                goToMain()
                return@launch
            }

            binding = ActivityLoginBinding.inflate(layoutInflater)
            setContentView(binding.root)

            binding.btnLoginSubmit.setOnClickListener { attemptLogin() }
            binding.tvLoginPrivacyLink.setOnClickListener {
                try {
                    val base = BuildConfig.ERP_BASE_URL.trimEnd('/')
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("$base/privacy")))
                } catch (_: Exception) {}
            }
            binding.etLoginPassword.setOnEditorActionListener { _, actionId, _ ->
                if (actionId == EditorInfo.IME_ACTION_DONE) {
                    attemptLogin()
                    true
                } else false
            }
        }
    }

    private fun attemptLogin() {
        val username = binding.etLoginUsername.text.toString().trim()
        val password = binding.etLoginPassword.text.toString()

        if (username.isEmpty() || password.isEmpty()) {
            showError("Enter both username and password.")
            return
        }

        binding.tvLoginError.visibility = View.GONE
        binding.btnLoginSubmit.isEnabled = false
        binding.btnLoginSubmit.text = "Signing in..."

        lifecycleScope.launch {
            val result = SupabaseCloudClient.authenticateUser(username, password)
            result.onSuccess { session ->
                if (!session.canUseMobileApp) {
                    binding.btnLoginSubmit.isEnabled = true
                    binding.btnLoginSubmit.text = "Sign In"
                    showError("Mobile App access is disabled for your account. Contact Super Admin.")
                    return@onSuccess
                }
                withContext(Dispatchers.IO) {
                    AuthSessionManager.saveSession(this@LoginActivity, session, markFreshLogin = true)
                }
                CrashReporter.syncUser(session)
                ActivityLogger.logEvent(
                    context = this@LoginActivity,
                    eventType = "LOGIN",
                    description = "${session.name} (${session.role}) logged into d'furn"
                )
                goToMain()
            }.onFailure { err ->
                binding.btnLoginSubmit.isEnabled = true
                binding.btnLoginSubmit.text = "Sign In"
                showError(err.message ?: "Invalid username or password")
            }
        }
    }

    private fun showError(msg: String) {
        binding.tvLoginError.visibility = View.VISIBLE
        binding.tvLoginError.text = msg
    }

    private fun goToMain() {
        if (isFinishing || isDestroyed) return
        val next = Intent(this, MainActivity::class.java).apply {
            intent?.let { src ->
                val keys = listOf("openLeadId", "leadId", "openRoute", "route", "href", "openOrderId", "orderId")
                for (k in keys) {
                    val v = src.getStringExtra(k)
                    if (!v.isNullOrBlank()) putExtra(k, v)
                }
            }
        }
        startActivity(next)
        finish()
    }
}
