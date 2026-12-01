package com.dfurn.telephony

import android.content.Context
import android.text.Editable
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.LinearLayoutManager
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
        for (cat in categories.filter { it.products.isNotEmpty() }.sortedByDescending { it.products.size }) {
            val chip = Chip(context).apply {
                text = "${cat.name} (${cat.products.size})"
                isCheckable = true
                setOnClickListener {
                    selectedCategoryName = cat.name
                    filterProducts(adapter)
                }
            }
            binding.chipGroupProductCategories.addView(chip)
        }

        binding.chipCategoryAll.setOnClickListener {
            selectedCategoryName = null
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
    ) : RecyclerView.Adapter<ProductCatalogAdapter.ViewHolder>() {

        private var items: List<DfurnProductItem> = emptyList()

        fun submitList(newItems: List<DfurnProductItem>) {
            items = newItems
            notifyDataSetChanged()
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
            holder.bind(items[position])
        }

        override fun getItemCount(): Int = items.size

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
