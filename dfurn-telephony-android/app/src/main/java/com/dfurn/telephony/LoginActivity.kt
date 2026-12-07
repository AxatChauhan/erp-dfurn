package com.dfurn.telephony

import android.content.Intent
import android.os.Bundle
import android.view.View
import android.view.inputmethod.EditorInfo
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AppCompatDelegate
import androidx.lifecycle.lifecycleScope
import com.dfurn.telephony.databinding.ActivityLoginBinding
import kotlinx.coroutines.launch

class LoginActivity : AppCompatActivity() {

    private lateinit var binding: ActivityLoginBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO)
        super.onCreate(savedInstanceState)

        // Instant bypass if user is already logged in
        val existing = AuthSessionManager.getSession(this)
        if (existing != null) {
            goToMain()
            return
        }

        binding = ActivityLoginBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.btnLoginSubmit.setOnClickListener { attemptLogin() }
        binding.etLoginPassword.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                attemptLogin()
                true
            } else false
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
                AuthSessionManager.saveSession(this@LoginActivity, session)
                ActivityLogger.logEvent(
                    context = this@LoginActivity,
                    eventType = "LOGIN",
                    description = "${session.name} (${session.role}) logged into Mobile CRM"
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
        startActivity(Intent(this, MainActivity::class.java))
        finish()
    }
}
