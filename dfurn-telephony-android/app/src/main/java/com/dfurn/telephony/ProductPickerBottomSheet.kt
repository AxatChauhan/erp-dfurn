package com.dfurn.telephony

import android.content.Context
import android.content.res.ColorStateList
import android.text.Editable
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import com.dfurn.telephony.databinding.DialogProductPickerBinding
import com.dfurn.telephony.databinding.ItemProductSelectBinding
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.chip.Chip

class ProductPickerBottomSheet(
    private val context: Context,
    private val categories: List<DfurnProductCategory>,
    private val onProductSelected: (DfurnProductItem) -> Unit
) {

    private val allProducts: List<Pair<DfurnProductItem, String>> = categories.flatMap { cat ->
        cat.products.map { it to cat.name }
    }
    private var displayedProducts: List<Pair<DfurnProductItem, String>> = allProducts
    private var selectedCategoryName: String? = null
    private var searchQuery: String = ""

    fun show() {
        val dialog = BottomSheetDialog(context)
        val binding = DialogProductPickerBinding.inflate(LayoutInflater.from(context))
        dialog.setContentView(binding.root)

        binding.btnProductPickerClose.setOnClickListener {
            dialog.dismiss()
        }

        val adapter = ProductCatalogAdapter { product ->
            onProductSelected(product)
            dialog.dismiss()
        }

        binding.rvCatalogProducts.layoutManager = LinearLayoutManager(context)
        binding.rvCatalogProducts.adapter = adapter
        adapter.submitList(displayedProducts.map { it.first })
        ProductImageLoader.prefetchCatalog(context, categories, maxItems = 40)

        // Populate Non-Empty Category Chips sorted by item count
        val chipCategoryMap = HashMap<Int, String?>()
        chipCategoryMap[binding.chipCategoryAll.id] = null

        val orangeBg = ContextCompat.getColor(context, R.color.dfurn_orange_bg)
        val moonshell = ContextCompat.getColor(context, R.color.dfurn_moonshell)
        val border = ContextCompat.getColor(context, R.color.dfurn_border)
        val orange = ContextCompat.getColor(context, R.color.dfurn_orange)
        val textPrimary = ContextCompat.getColor(context, R.color.dfurn_text_primary)
        val checkedStates = arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf())

        for (cat in categories.filter { it.products.isNotEmpty() }.sortedByDescending { it.products.size }) {
            val chipId = android.view.View.generateViewId()
            val chip = Chip(context).apply {
                id = chipId
                text = "${cat.name} (${cat.products.size})"
                isCheckable = true
                chipBackgroundColor = ColorStateList(checkedStates, intArrayOf(orangeBg, moonshell))
                chipStrokeColor = ColorStateList(checkedStates, intArrayOf(orange, border))
                chipStrokeWidth = resources.displayMetrics.density
                setTextColor(ColorStateList(checkedStates, intArrayOf(orange, textPrimary)))
            }
            chipCategoryMap[chipId] = cat.name
            binding.chipGroupProductCategories.addView(chip)
        }

        binding.chipGroupProductCategories.setOnCheckedStateChangeListener { _, checkedIds ->
            val selectedId = checkedIds.firstOrNull()
            selectedCategoryName = if (selectedId != null) chipCategoryMap[selectedId] else null
            filterProducts(adapter)
        }

        binding.etProductSearch.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) {
                searchQuery = s?.toString()?.trim() ?: ""
                filterProducts(adapter)
            }
        })

        dialog.show()
    }

    private fun filterProducts(adapter: ProductCatalogAdapter) {
        val filtered = allProducts.filter { (product, categoryName) ->
            val matchesCategory = selectedCategoryName == null || categoryName.equals(selectedCategoryName, ignoreCase = true)
            val matchesSearch = searchQuery.isEmpty() ||
                    product.name.contains(searchQuery, ignoreCase = true) ||
                    product.code.contains(searchQuery, ignoreCase = true)
            matchesCategory && matchesSearch
        }
        displayedProducts = filtered
        adapter.submitList(filtered.map { it.first })
    }

    private class ProductCatalogAdapter(
        private val onSelect: (DfurnProductItem) -> Unit
    ) : ListAdapter<DfurnProductItem, ProductCatalogAdapter.ViewHolder>(DIFF_CALLBACK) {

        companion object {
            private val DIFF_CALLBACK = object : DiffUtil.ItemCallback<DfurnProductItem>() {
                override fun areItemsTheSame(oldItem: DfurnProductItem, newItem: DfurnProductItem): Boolean =
                    oldItem.id == newItem.id

                override fun areContentsTheSame(oldItem: DfurnProductItem, newItem: DfurnProductItem): Boolean =
                    oldItem == newItem
            }
        }

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ViewHolder {
            val binding = ItemProductSelectBinding.inflate(
                LayoutInflater.from(parent.context),
                parent,
                false
            )
            return ViewHolder(binding)
        }

        override fun onBindViewHolder(holder: ViewHolder, position: Int) {
            holder.bind(getItem(position))
        }

        inner class ViewHolder(private val binding: ItemProductSelectBinding) :
            RecyclerView.ViewHolder(binding.root) {

            fun bind(item: DfurnProductItem) {
                binding.tvProductCode.text = item.code
                binding.tvProductName.text = item.name
                binding.tvProductDimensions.text = item.dimensionsFormatted

                ProductImageLoader.loadThumb(binding.ivProductThumb, item.imageUrl, 14f)

                binding.btnAddProduct.setOnClickListener {
                    onSelect(item)
                }

                binding.root.setOnClickListener {
                    onSelect(item)
                }
            }
        }
    }
}
