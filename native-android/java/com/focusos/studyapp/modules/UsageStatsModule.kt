package com.focusos.studyapp.modules

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.focusos.studyapp.services.AppUsageEntry
import com.focusos.studyapp.services.UsageStatsHelper
import java.util.concurrent.Executors

class UsageStatsModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "UsageStatsModule"

    @ReactMethod
    fun hasUsagePermission(promise: Promise) {
        promise.resolve(UsageStatsHelper.hasUsageAccessPermission(reactContext))
    }

    @ReactMethod
    fun openUsageAccessSettings(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
                data = Uri.parse("package:${reactContext.packageName}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (intent.resolveActivity(reactContext.packageManager) != null) {
                reactContext.startActivity(intent)
            } else {
                reactContext.startActivity(
                    Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("OPEN_USAGE_SETTINGS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getDailyUsageStats(includeIcons: Boolean, promise: Promise) {
        if (!UsageStatsHelper.hasUsageAccessPermission(reactContext)) {
            promise.reject("USAGE_PERMISSION_DENIED", "PACKAGE_USAGE_STATS permission is not granted.")
            return
        }
        executor.execute {
            try {
                val start = UsageStatsHelper.startOfTodayMillis()
                val end = System.currentTimeMillis()
                val entries = UsageStatsHelper.getUsageForRange(reactContext, start, end, includeIcons)
                promise.resolve(toWritableArray(entries))
            } catch (e: Exception) {
                promise.reject("DAILY_USAGE_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun getUsageRange(startTimeMs: Double, endTimeMs: Double, includeIcons: Boolean, promise: Promise) {
        if (!UsageStatsHelper.hasUsageAccessPermission(reactContext)) {
            promise.reject("USAGE_PERMISSION_DENIED", "PACKAGE_USAGE_STATS permission is not granted.")
            return
        }
        executor.execute {
            try {
                val entries = UsageStatsHelper.getUsageForRange(
                    reactContext,
                    startTimeMs.toLong(),
                    endTimeMs.toLong(),
                    includeIcons
                )
                promise.resolve(toWritableArray(entries))
            } catch (e: Exception) {
                promise.reject("USAGE_RANGE_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun getInstalledApps(includeIcons: Boolean, promise: Promise) {
        executor.execute {
            try {
                val apps = UsageStatsHelper.getLaunchableInstalledApps(reactContext, includeIcons)
                promise.resolve(toWritableArray(apps))
            } catch (e: Exception) {
                promise.reject("INSTALLED_APPS_ERROR", e.message, e)
            }
        }
    }

    private fun toWritableArray(entries: List<AppUsageEntry>) = Arguments.createArray().apply {
        entries.forEach { entry ->
            pushMap(Arguments.createMap().apply {
                putString("packageName", entry.packageName)
                putString("appName", entry.appName)
                putDouble("totalDurationMs", entry.totalDurationMs.toDouble())
                putDouble("lastTimeUsedMs", entry.lastTimeUsedMs.toDouble())
                putString("iconBase64", entry.iconBase64)
                putString("defaultCategory", entry.defaultCategory)
            })
        }
    }

    override fun invalidate() {
        executor.shutdown()
        super.invalidate()
    }
}
