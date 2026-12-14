package com.dfurn.telephony

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import java.io.File
import java.io.FileOutputStream

object ImageCompressor {
    private const val MAX_DIM_PX = 1600
    private const val JPEG_QUALITY = 80

    fun compressForUpload(context: Context, sourceFile: File): File {
        if (!sourceFile.exists() || sourceFile.length() < 64 * 1024L) return sourceFile
        return try {
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeFile(sourceFile.absolutePath, bounds)
            val w = bounds.outWidth
            val h = bounds.outHeight
            if (w <= 0 || h <= 0) return sourceFile

            var sampleSize = 1
            while (w / sampleSize > MAX_DIM_PX * 2 || h / sampleSize > MAX_DIM_PX * 2) {
                sampleSize *= 2
            }

            val opts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
            val decoded = BitmapFactory.decodeFile(sourceFile.absolutePath, opts) ?: return sourceFile
            val rotated = applyExifRotation(decoded, sourceFile)

            val scale = minOf(MAX_DIM_PX.toFloat() / rotated.width, MAX_DIM_PX.toFloat() / rotated.height, 1f)
            val target = if (scale < 1f) {
                Bitmap.createScaledBitmap(
                    rotated,
                    (rotated.width * scale).toInt().coerceAtLeast(1),
                    (rotated.height * scale).toInt().coerceAtLeast(1),
                    true
                ).also {
                    if (it !== rotated) rotated.recycle()
                }
            } else {
                rotated
            }

            val outFile = File(context.cacheDir, "cmp_${System.currentTimeMillis()}.jpg")
            FileOutputStream(outFile).use { fos ->
                target.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, fos)
            }
            target.recycle()
            if (outFile.exists() && outFile.length() > 1024L) outFile else sourceFile
        } catch (_: Exception) {
            sourceFile
        }
    }

    private fun applyExifRotation(bitmap: Bitmap, file: File): Bitmap {
        return try {
            val exif = ExifInterface(file.absolutePath)
            val orient = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
            val degrees = when (orient) {
                ExifInterface.ORIENTATION_ROTATE_90 -> 90f
                ExifInterface.ORIENTATION_ROTATE_180 -> 180f
                ExifInterface.ORIENTATION_ROTATE_270 -> 270f
                else -> 0f
            }
            if (degrees == 0f) return bitmap
            val matrix = Matrix().apply { postRotate(degrees) }
            Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true).also {
                if (it !== bitmap) bitmap.recycle()
            }
        } catch (_: Exception) {
            bitmap
        }
    }
}
