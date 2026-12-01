package com.dfurn.telephony

data class DfurnDimensions(
    val l: Int,
    val b: Int,
    val h: Int
) {
    fun toFormattedString(): String = "L $l × B $b × H $h mm"
}

data class DfurnProductItem(
    val id: String,
    val code: String,
    val name: String,
    val dimensions: DfurnDimensions,
    val dimensionsFormatted: String,
    val unit: String = "Nos",
    val rate: Double = 0.0,
    val imageUrl: String? = null
)

data class DfurnProductCategory(
    val id: String,
    val name: String,
    val code: String,
    val products: List<DfurnProductItem> = emptyList()
)

data class SelectedSurveyProduct(
    val masterProductId: String? = null,
    val categoryName: String,
    val productName: String,
    var l: Int,
    var b: Int,
    var h: Int,
    var qty: Int = 1,
    var notes: String = "",
    val imageUrl: String? = null
)
