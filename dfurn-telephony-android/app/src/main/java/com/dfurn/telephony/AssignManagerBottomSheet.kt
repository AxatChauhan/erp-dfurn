package com.dfurn.telephony

import android.content.Context
import android.view.LayoutInflater
import android.widget.ArrayAdapter
import android.widget.CheckBox
import android.widget.Toast
import com.dfurn.telephony.databinding.DialogAssignManagerBinding
import com.google.android.material.bottomsheet.BottomSheetDialog
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class AssignManagerBottomSheet(
    private val context: Context,
    private val scope: CoroutineScope,
    private val manager: LeadManagerSummary,
    private val batches: List<LeadBatchSummary>,
    private val onSaved: () -> Unit
) {

    companion object {
        val ALL_LEAD_CATEGORIES = listOf(
            "CORPORATE_OFFICE" to "Corporate Offices",
            "IT_TECH" to "IT & SaaS Tech Hubs",
            "COWORKING" to "Coworking Spaces",
            "ARCHITECT" to "Architects & Interior Designers",
            "INDUSTRIAL_FACTORY" to "GIDC Factories & Plants",
            "EDU_INSTITUTE" to "Institutes & Hostels",
            "HOSPITALITY" to "Hospitality & Hotels",
            "TOWER_SWEEP" to "Tower-by-Tower Commercial Sweep"
        )
    }

    fun show() {
        val dialog = BottomSheetDialog(context)
        val binding = DialogAssignManagerBinding.inflate(LayoutInflater.from(context))
        dialog.setContentView(binding.root)

        binding.tvAssignManagerName.text = "${manager.name} (${manager.employeeCode})"
        binding.btnAssignClose.setOnClickListener { dialog.dismiss() }

        // Populate Batch Dropdown
        val batchLabels = mutableListOf("No New Batch (Keep Existing)")
        batchLabels.addAll(batches.map { b ->
            val currentOwner = b.assignedToName?.let { " -> $it" } ?: " [Unassigned]"
            "${b.zone} · ${b.category} (${b.commercialCount})$currentOwner"
        })

        val spinnerAdapter = ArrayAdapter(context, android.R.layout.simple_spinner_dropdown_item, batchLabels)
        binding.spinnerAssignBatch.adapter = spinnerAdapter

        // Populate Category Checkboxes
        val checkboxPairs = mutableListOf<Pair<String, CheckBox>>()
        val currentAssigned = manager.assignedCategories.toSet()

        for ((key, label) in ALL_LEAD_CATEGORIES) {
            val cb = CheckBox(context).apply {
                text = "$label ($key)"
                isChecked = currentAssigned.contains(key)
                textSize = 12.5f
            }
            checkboxPairs.add(key to cb)
            binding.llCategoryCheckboxes.addView(cb)
        }

        binding.btnSaveAssignment.setOnClickListener {
            val selectedPos = binding.spinnerAssignBatch.selectedItemPosition
            val selectedBatchId = if (selectedPos > 0) batches[selectedPos - 1].id else null
            val selectedCategories = checkboxPairs.filter { it.second.isChecked }.map { it.first }

            binding.btnSaveAssignment.isEnabled = false
            binding.btnSaveAssignment.text = "Assigning..."

            scope.launch {
                val res = SupabaseCloudClient.assignBatchAndCategoriesToManager(
                    employeeId = manager.employeeId,
                    batchId = selectedBatchId,
                    categories = selectedCategories
                )

                withContext(Dispatchers.Main) {
                    binding.btnSaveAssignment.isEnabled = true
                    res.onSuccess {
                        ActivityLogger.logEvent(
                            context = context,
                            eventType = "BATCH_ASSIGNED",
                            description = "Assigned ${selectedCategories.size} categories${if (selectedBatchId != null) " + batch" else ""} to ${manager.name}"
                        )
                        Toast.makeText(context, "✓ Assigned to ${manager.name}!", Toast.LENGTH_SHORT).show()
                        dialog.dismiss()
                        onSaved()
                    }.onFailure { err ->
                        binding.btnSaveAssignment.text = "SAVE BATCH & CATEGORY ACCESS"
                        Toast.makeText(context, "Assign error: ${err.message}", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }

        binding.btnRemoveManager.setOnClickListener {
            androidx.appcompat.app.AlertDialog.Builder(context)
                .setTitle("Remove Manager Account")
                .setMessage("Remove ${manager.name} (${manager.employeeCode}) and revoke their login? Any assigned leads will return to unassigned.")
                .setPositiveButton("Remove") { _, _ ->
                    binding.btnRemoveManager.isEnabled = false
                    scope.launch {
                        val res = SupabaseCloudClient.removeSalesManagerAccount(manager.employeeId)
                        withContext(Dispatchers.Main) {
                            binding.btnRemoveManager.isEnabled = true
                            res.onSuccess {
                                ActivityLogger.logEvent(
                                    context = context,
                                    eventType = "MANAGER_REMOVED",
                                    description = "Removed manager ${manager.name} (${manager.employeeCode})"
                                )
                                Toast.makeText(context, "Removed ${manager.name}", Toast.LENGTH_SHORT).show()
                                dialog.dismiss()
                                onSaved()
                            }.onFailure { err ->
                                Toast.makeText(context, "Remove error: ${err.message}", Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                }
                .setNegativeButton("Cancel", null)
                .show()
        }

        dialog.show()
    }
}
