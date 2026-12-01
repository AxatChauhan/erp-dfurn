package com.dfurn.telephony

import android.content.Context
import android.graphics.Bitmap
import android.widget.ImageView
import coil.ImageLoader
import coil.disk.DiskCache
import coil.memory.MemoryCache
import coil.request.CachePolicy
import coil.request.ImageRequest
import coil.size.Precision
import coil.transform.RoundedCornersTransformation
import java.io.File

/**
 * Shared low-bandwidth, disk-cached Coil ImageLoader for product thumbnails.
 * Converts heavy Supabase Storage original photos (up to ~2.6 MB PNG/JPG) into
 * tiny ~5 KB thumbnails via Supabase Image Transformation and caches them permanently on disk.
 */
object ProductImageLoader {

    @Volatile
    private var instance: ImageLoader? = null

    fun get(context: Context): ImageLoader {
        instance?.let { return it }
        synchronized(this) {
            instance?.let { return it }
            val appCtx = context.applicationContext
            val created = ImageLoader.Builder(appCtx)
                .memoryCache {
                    MemoryCache.Builder(appCtx)
                        .maxSizePercent(0.20)
                        .build()
                }
                .diskCache {
                    DiskCache.Builder()
                        .directory(File(appCtx.cacheDir, "dfurn_product_thumbs"))
                        .maxSizeBytes(80L * 1024L * 1024L) // 80 MB persistent thumb cache
                        .build()
                }
                .respectCacheHeaders(false)
                .crossfade(false)
                .build()
            instance = created
            return created
        }
    }

    /**
     * Rewrites full-resolution Supabase Storage object URLs to lightweight 160px thumbnails (~5 KB).
     */
    fun toFastThumbUrl(rawUrl: String?): String? {
        if (rawUrl.isNullOrBlank()) return null
        val trimmed = rawUrl.trim()
        return if (trimmed.contains("/storage/v1/object/public/")) {
            val baseTransform = trimmed.replace(
                "/storage/v1/object/public/",
                "/storage/v1/render/image/public/"
            )
            val sep = if (baseTransform.contains("?")) "&" else "?"
            "${baseTransform}${sep}width=160&height=160&quality=65&resize=contain"
        } else {
            trimmed
        }
    }

    fun loadThumb(imageView: ImageView, rawUrl: String?, cornerRadiusPx: Float = 14f) {
        val fastUrl = toFastThumbUrl(rawUrl)
        if (fastUrl.isNullOrBlank()) {
            imageView.setImageResource(android.R.drawable.ic_menu_gallery)
            return
        }

        val req = ImageRequest.Builder(imageView.context)
            .data(fastUrl)
            .target(imageView)
            .size(160, 160)
            .precision(Precision.INEXACT)
            .bitmapConfig(Bitmap.Config.RGB_565)
            .memoryCachePolicy(CachePolicy.ENABLED)
            .diskCachePolicy(CachePolicy.ENABLED)
            .placeholder(android.R.drawable.ic_menu_gallery)
            .error(android.R.drawable.ic_menu_gallery)
            .transformations(RoundedCornersTransformation(cornerRadiusPx))
            .build()

        get(imageView.context).enqueue(req)
    }

    fun prefetchCatalog(context: Context, categories: List<DfurnProductCategory>, maxItems: Int = 30) {
        val loader = get(context)
        var count = 0
        for (cat in categories) {
            for (item in cat.products) {
                val url = toFastThumbUrl(item.imageUrl) ?: continue
                val req = ImageRequest.Builder(context.applicationContext)
                    .data(url)
                    .size(160, 160)
                    .precision(Precision.INEXACT)
                    .bitmapConfig(Bitmap.Config.RGB_565)
                    .diskCachePolicy(CachePolicy.ENABLED)
                    .memoryCachePolicy(CachePolicy.ENABLED)
                    .build()
                loader.enqueue(req)
                count++
                if (count >= maxItems) return
            }
        }
    }
}
