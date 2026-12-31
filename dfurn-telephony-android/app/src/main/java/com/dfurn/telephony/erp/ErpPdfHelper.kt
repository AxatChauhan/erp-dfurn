package com.dfurn.telephony.erp

import android.content.Context
import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

object ErpPdfHelper {
    private fun exportsDir(context: Context): File {
        return File(context.cacheDir, "exports").apply { mkdirs() }
    }

    suspend fun downloadAndOpenRemotePdf(
        context: Context,
        apiPath: String,
        filename: String,
        shareAfter: Boolean = false
    ): Result<File> {
        val safeName = filename.replace(Regex("[^A-Za-z0-9._-]"), "_")
        val dest = File(exportsDir(context), if (safeName.endsWith(".pdf")) safeName else "$safeName.pdf")
        val res = ErpApiGateway.downloadBinary(apiPath, dest)
        return res.onSuccess { file ->
            if (shareAfter) {
                ErpUiUtils.shareFile(context, file, "application/pdf", "Share $safeName")
            } else {
                ErpUiUtils.openPdfFile(context, file)
            }
        }
    }

    suspend fun generateQuotationPdf(
        context: Context,
        quotation: JSONObject,
        shareAfter: Boolean = false
    ): Result<File> = withContext(Dispatchers.IO) {
        try {
            val number = quotation.optString("quotationNumber").ifBlank { quotation.optString("id").take(8) }
            val file = File(exportsDir(context), "Quotation_$number.pdf")
            val doc = PdfDocument()
            val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
            var page = doc.startPage(pageInfo)
            var canvas = page.canvas

            val titlePaint = Paint().apply {
                color = Color.BLACK
                textSize = 18f
                isFakeBoldText = true
            }
            val subPaint = Paint().apply {
                color = Color.rgb(102, 98, 88)
                textSize = 10f
            }
            val headerPaint = Paint().apply {
                color = Color.rgb(255, 119, 0)
                textSize = 11f
                isFakeBoldText = true
            }
            val bodyPaint = Paint().apply {
                color = Color.rgb(34, 34, 34)
                textSize = 10f
            }
            val boldPaint = Paint().apply {
                color = Color.BLACK
                textSize = 10.5f
                isFakeBoldText = true
            }
            val linePaint = Paint().apply {
                color = Color.rgb(229, 223, 211)
                strokeWidth = 1f
            }

            var y = 44f
            canvas.drawText("D'FURN MODULAR SYSTEMS", 36f, y, titlePaint)
            y += 16f
            canvas.drawText("QUOTATION  ·  ${ErpUiUtils.sanitizeText(number)}", 36f, y, headerPaint)
            y += 14f
            canvas.drawLine(36f, y, 559f, y, linePaint)
            y += 18f

            val clientObj = quotation.optJSONObject("client")
            val clientName = clientObj?.optString("name")?.takeIf { it.isNotBlank() }
                ?: quotation.optString("clientName").ifBlank { "Valued Client" }
            val status = quotation.optString("status").ifBlank { "DRAFT" }
            val created = ErpUiUtils.formatDateIst(quotation.optString("createdAt"))

            canvas.drawText("Client: ${ErpUiUtils.sanitizeText(clientName)}", 36f, y, boldPaint)
            canvas.drawText("Status: $status", 380f, y, boldPaint)
            y += 14f
            canvas.drawText("Date: $created", 36f, y, subPaint)
            y += 18f

            // Line items table header
            canvas.drawText("Product / Specification", 36f, y, boldPaint)
            canvas.drawText("Size (L x B x H mm)", 280f, y, boldPaint)
            canvas.drawText("Qty", 425f, y, boldPaint)
            canvas.drawText("Amount", 495f, y, boldPaint)
            y += 8f
            canvas.drawLine(36f, y, 559f, y, linePaint)
            y += 16f

            val items = quotation.optJSONArray("items") ?: JSONArray()
            for (i in 0 until items.length()) {
                if (y > 740f) {
                    doc.finishPage(page)
                    page = doc.startPage(pageInfo)
                    canvas = page.canvas
                    y = 44f
                }
                val item = items.optJSONObject(i) ?: continue
                val prodObj = item.optJSONObject("product")
                val name = (prodObj?.optString("name")?.takeIf { it.isNotBlank() }
                    ?: item.optString("customName").takeIf { it.isNotBlank() }
                    ?: item.optString("productName").ifBlank { "Item ${i + 1}" })
                    .take(38)
                val l = item.optDouble("length", 0.0).toInt()
                val b = item.optDouble("width", item.optDouble("breadth", 0.0)).toInt()
                val h = item.optDouble("height", 0.0).toInt()
                val dims = if (l > 0 || b > 0 || h > 0) "$l x $b x $h" else "-"
                val qty = item.optInt("quantity", 1)
                val total = item.optDouble("totalPrice", item.optDouble("unitPrice", 0.0) * qty)

                canvas.drawText(ErpUiUtils.sanitizeText(name), 36f, y, bodyPaint)
                canvas.drawText(dims, 280f, y, bodyPaint)
                canvas.drawText("$qty", 430f, y, bodyPaint)
                canvas.drawText(ErpUiUtils.formatInr(total), 495f, y, bodyPaint)
                y += 16f
            }

            y += 8f
            canvas.drawLine(36f, y, 559f, y, linePaint)
            y += 18f

            val subtotal = quotation.optDouble("subtotal", 0.0)
            val tax = quotation.optDouble("taxAmount", 0.0)
            val totalAmt = quotation.optDouble("totalAmount", 0.0)
            canvas.drawText("Subtotal: ${ErpUiUtils.formatInr(subtotal)}", 380f, y, bodyPaint)
            y += 14f
            canvas.drawText("GST: ${ErpUiUtils.formatInr(tax)}", 380f, y, bodyPaint)
            y += 16f
            canvas.drawText("Grand Total: ${ErpUiUtils.formatInr(totalAmt)}", 380f, y, boldPaint)
            y += 22f

            val notes = quotation.optString("notes").takeIf { it.isNotBlank() && it != "null" }
            if (notes != null && y < 780f) {
                canvas.drawText("Notes: ${ErpUiUtils.sanitizeText(notes).take(90)}", 36f, y, subPaint)
            }

            doc.finishPage(page)
            file.outputStream().use { doc.writeTo(it) }
            doc.close()

            withContext(Dispatchers.Main) {
                if (shareAfter) {
                    ErpUiUtils.shareFile(context, file, "application/pdf", "Share Quotation $number")
                } else {
                    ErpUiUtils.openPdfFile(context, file)
                }
            }
            Result.success(file)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun generateEnquiryPdf(
        context: Context,
        enquiry: JSONObject,
        shareAfter: Boolean = false
    ): Result<File> = withContext(Dispatchers.IO) {
        try {
            val number = enquiry.optString("enquiryNumber").ifBlank { enquiry.optString("id").take(8) }
            val file = File(exportsDir(context), "Enquiry_$number.pdf")
            val doc = PdfDocument()
            val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create()
            val page = doc.startPage(pageInfo)
            val canvas = page.canvas

            val titlePaint = Paint().apply {
                color = Color.BLACK
                textSize = 18f
                isFakeBoldText = true
            }
            val headerPaint = Paint().apply {
                color = Color.rgb(255, 119, 0)
                textSize = 11f
                isFakeBoldText = true
            }
            val boldPaint = Paint().apply {
                color = Color.BLACK
                textSize = 10.5f
                isFakeBoldText = true
            }
            val bodyPaint = Paint().apply {
                color = Color.rgb(45, 45, 45)
                textSize = 10f
            }
            val linePaint = Paint().apply {
                color = Color.rgb(229, 223, 211)
                strokeWidth = 1f
            }

            var y = 44f
            canvas.drawText("D'FURN MODULAR SYSTEMS", 36f, y, titlePaint)
            y += 16f
            canvas.drawText("PROJECT ENQUIRY BRIEF  ·  $number", 36f, y, headerPaint)
            y += 12f
            canvas.drawLine(36f, y, 559f, y, linePaint)
            y += 20f

            val clientObj = enquiry.optJSONObject("client")
            val clientName = clientObj?.optString("name")?.takeIf { it.isNotBlank() }
                ?: enquiry.optString("clientName").ifBlank { "Client" }
            val title = enquiry.optString("title").ifBlank { "Enquiry" }
            val status = enquiry.optString("status").ifBlank { "OPEN" }

            canvas.drawText("Project: ${ErpUiUtils.sanitizeText(title)}", 36f, y, boldPaint)
            y += 16f
            canvas.drawText("Client: ${ErpUiUtils.sanitizeText(clientName)}", 36f, y, bodyPaint)
            canvas.drawText("Stage: $status", 380f, y, boldPaint)
            y += 16f
            canvas.drawText("Phone: ${clientObj?.optString("phone").orEmpty()}", 36f, y, bodyPaint)
            canvas.drawText("Updated: ${ErpUiUtils.formatDateIst(enquiry.optString("updatedAt"))}", 300f, y, bodyPaint)
            y += 16f
            canvas.drawLine(36f, y, 559f, y, linePaint)
            y += 18f

            val desc = enquiry.optString("description").takeIf { it.isNotBlank() && it != "null" }.orEmpty()
            if (desc.isNotBlank()) {
                canvas.drawText("Scope & Requirements:", 36f, y, boldPaint)
                y += 14f
                ErpUiUtils.sanitizeText(desc).chunked(86).take(12).forEach { chunk ->
                    canvas.drawText(chunk, 36f, y, bodyPaint)
                    y += 13f
                }
                y += 10f
            }

            val reqProducts = enquiry.optJSONArray("requestedProducts") ?: JSONArray()
            if (reqProducts.length() > 0) {
                canvas.drawText("Requested Items (${reqProducts.length()}):", 36f, y, boldPaint)
                y += 14f
                for (i in 0 until reqProducts.length()) {
                    if (y > 780f) break
                    val p = reqProducts.optJSONObject(i) ?: continue
                    val pName = p.optString("name").ifBlank { p.optString("productName").ifBlank { "Item ${i + 1}" } }
                    val qty = p.optInt("quantity", 1)
                    canvas.drawText("• ${ErpUiUtils.sanitizeText(pName)} (Qty: $qty)", 42f, y, bodyPaint)
                    y += 14f
                }
            }

            doc.finishPage(page)
            file.outputStream().use { doc.writeTo(it) }
            doc.close()

            withContext(Dispatchers.Main) {
                if (shareAfter) {
                    ErpUiUtils.shareFile(context, file, "application/pdf", "Share Enquiry $number")
                } else {
                    ErpUiUtils.openPdfFile(context, file)
                }
            }
            Result.success(file)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
