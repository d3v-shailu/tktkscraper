package com.veltrix.app

import android.app.ActivityManager
import android.os.Build
import android.os.StatFs
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val channelName = "veltrix/device"

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "memoryInfo" -> result.success(memoryInfo())
                    else -> result.notImplemented()
                }
            }
    }

    /** Real device RAM + Android's own low-RAM flag, used to pick the
     *  performance tier (blur, image cache size, decode resolution). */
    private fun memoryInfo(): Map<String, Any> {
        val activityManager = getSystemService(ACTIVITY_SERVICE) as ActivityManager
        val totalMem: Long = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN) {
            activityManager.run {
                val info = ActivityManager.MemoryInfo()
                getMemoryInfo(info)
                info.totalMem
            }
        } else {
            0L
        }
        val memoryClass: Int = activityManager.memoryClass
        val isLowRam: Boolean = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            activityManager.isLowRamDevice
        } else {
            false
        }
        var freeBytes = 0L
        var totalBytes = 0L
        try {
            val stats = StatFs(filesDir.path)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR2) {
                freeBytes = stats.availableBytes
                totalBytes = stats.totalBytes
            }
        } catch (_: Exception) {
            // Storage stats unavailable — the Dart side simply skips the check.
        }
        return mapOf(
            "totalMem" to totalMem,
            "memoryClass" to memoryClass,
            "isLowRamDevice" to isLowRam,
            "freeBytes" to freeBytes,
            "totalBytes" to totalBytes,
        )
    }
}
