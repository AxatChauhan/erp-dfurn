package com.dfurn.telephony.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.dfurn.telephony.ApiClient
import com.dfurn.telephony.LeadItem
import com.dfurn.telephony.LeadKpiSummary
import com.dfurn.telephony.LoggedInUserSession
import com.dfurn.telephony.TeamCallingMetrics
import com.dfurn.telephony.data.local.DfurnDatabase
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class MainUiState(
    val leads: List<LeadItem> = emptyList(),
    val nextCursor: String? = null,
    val hasMore: Boolean = false,
    val isLoading: Boolean = false,
    val isLoadingMore: Boolean = false,
    val activeFilter: String = "ALL",
    val searchQuery: String = "",
    val errorMessage: String? = null,
    val kpis: LeadKpiSummary? = null,
    val teamMetrics: TeamCallingMetrics? = null,
    val pendingSyncCount: Int = 0
)

class MainViewModel(application: Application) : AndroidViewModel(application) {

    private val _uiState = MutableStateFlow(MainUiState())
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

    private var fetchJob: Job? = null
    private var loadMoreJob: Job? = null

    fun setFilterAndSearch(filter: String, search: String) {
        _uiState.update { it.copy(activeFilter = filter, searchQuery = search) }
    }

    fun refreshPendingSyncCount() {
        viewModelScope.launch {
            val count = try {
                DfurnDatabase.getInstance(getApplication()).pendingMutationDao().countPending()
            } catch (_: Exception) {
                0
            }
            _uiState.update { it.copy(pendingSyncCount = count) }
        }
    }

    fun loadInitialLeads(
        session: LoggedInUserSession?,
        adminFilterEmployeeId: String?,
        categoryFilter: String?,
        forceLive: Boolean = true
    ) {
        fetchJob?.cancel()
        loadMoreJob?.cancel()
        val state = _uiState.value
        _uiState.update { it.copy(isLoading = true, isLoadingMore = false, errorMessage = null) }

        fetchJob = viewModelScope.launch {
            val res = ApiClient.fetchLeadsPage(
                search = state.searchQuery,
                filter = state.activeFilter,
                limit = 30,
                cursor = null,
                session = session,
                adminFilterEmployeeId = adminFilterEmployeeId,
                categoryFilter = categoryFilter,
                forceLive = forceLive
            )

            val pending = try {
                DfurnDatabase.getInstance(getApplication()).pendingMutationDao().countPending()
            } catch (_: Exception) {
                state.pendingSyncCount
            }

            res.onSuccess { page ->
                _uiState.update {
                    it.copy(
                        leads = page.leads,
                        nextCursor = page.nextCursor,
                        hasMore = page.hasMore,
                        kpis = page.kpis ?: it.kpis,
                        isLoading = false,
                        errorMessage = null,
                        pendingSyncCount = pending
                    )
                }
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage = err.message ?: "Failed to load leads",
                        pendingSyncCount = pending
                    )
                }
            }
        }
    }

    fun loadMoreLeads(
        session: LoggedInUserSession?,
        adminFilterEmployeeId: String?,
        categoryFilter: String?
    ) {
        val current = _uiState.value
        if (current.isLoading || current.isLoadingMore || !current.hasMore) return
        val cursor = current.nextCursor ?: return

        _uiState.update { it.copy(isLoadingMore = true) }
        loadMoreJob = viewModelScope.launch {
            val res = ApiClient.fetchLeadsPage(
                search = current.searchQuery,
                filter = current.activeFilter,
                limit = 30,
                cursor = cursor,
                session = session,
                adminFilterEmployeeId = adminFilterEmployeeId,
                categoryFilter = categoryFilter,
                forceLive = true
            )
            res.onSuccess { page ->
                _uiState.update { prev ->
                    val existingIds = prev.leads.asSequence().map { it.id }.toHashSet()
                    val combined = prev.leads + page.leads.filter { it.id !in existingIds }
                    prev.copy(
                        leads = combined,
                        nextCursor = page.nextCursor,
                        hasMore = page.hasMore,
                        isLoadingMore = false
                    )
                }
            }.onFailure {
                _uiState.update { it.copy(isLoadingMore = false) }
            }
        }
    }

    fun loadTeamMetrics() {
        viewModelScope.launch {
            ApiClient.fetchTeamMetrics().onSuccess { metrics ->
                _uiState.update { it.copy(teamMetrics = metrics) }
            }
        }
    }
}
