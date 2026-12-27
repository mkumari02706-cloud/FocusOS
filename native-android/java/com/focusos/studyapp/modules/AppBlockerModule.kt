package com.focusos.studyapp.modules

import android.Manifest
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.focusos.studyapp.core.BlockingConfig
import com.focusos.studyapp.core.FocusPreferences
import com.focusos.studyapp.services.AppBlockerService

class AppBlockerModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    init {
        AppBlockerService.eventListener = { eventType, count ->
            if (reactContext.hasActiveReactInstance()) {
                val payload = Arguments.createMap().apply {
                    putString("type", eventType)
                    putInt("blockedCountToday", count)
                }
                runCatching {
                    reactContext
                        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit(EVENT_BLOCKER_ACTION, payload)
                }
            }
        }
    }

    override fun getName(): String = "AppBlockerModule"

    @ReactMethod
    fun isAccessibilityEnabled(promise: Promise) {
        if (AppBlockerService.isConnected) {
            promise.resolve(true)
            return
        }
        val expectedComponent = ComponentName(reactContext, AppBlockerService::class.java).flattenToString()
        val enabledServices = Settings.Secure.getString(
            reactContext.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: ""
        promise.resolve(enabledServices.split(":").any { it.equals(expectedComponent, ignoreCase = true) })
    }

    @ReactMethod
    fun openAccessibilitySettings(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("OPEN_ACCESSIBILITY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun hasOverlayPermission(promise: Promise) {
        promise.resolve(Settings.canDrawOverlays(reactContext))
    }

    @ReactMethod
    fun openOverlaySettings(promise: Promise) {
        try {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:${reactContext.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("OPEN_OVERLAY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun hasNotificationPermission(promise: Promise) {
        val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                reactContext,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            NotificationManagerCompat.from(reactContext).areNotificationsEnabled()
        }
        promise.resolve(granted)
    }

    @ReactMethod
    fun openNotificationSettings(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                putExtra(Settings.EXTRA_APP_PACKAGE, reactContext.packageName)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("OPEN_NOTIFICATION_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun isIgnoringBatteryOptimizations(promise: Promise) {
        val pm = reactContext.getSystemService(PowerManager::class.java)
        promise.resolve(pm?.isIgnoringBatteryOptimizations(reactContext.packageName) ?: false)
    }

    @ReactMethod
    fun openBatteryOptimizationSettings(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:${reactContext.packageName}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("OPEN_BATTERY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getBlockingConfig(promise: Promise) {
        val config = FocusPreferences.getBlockingConfig(reactContext)
        promise.resolve(configToMap(config))
    }

    @ReactMethod
    fun updateBlockingConfig(updates: ReadableMap, promise: Promise) {
        try {
            val current = FocusPreferences.getBlockingConfig(reactContext)
            val updatedPackages = if (updates.hasKey("blockedPackages")) {
                readStringSet(updates.getArray("blockedPackages"))
            } else {
                current.blockedPackages
            }

            val next = current.copy(
                blockYoutubeShorts = if (updates.hasKey("blockYoutubeShorts")) {
                    updates.getBoolean("blockYoutubeShorts")
                } else current.blockYoutubeShorts,
                blockInstagramReels = if (updates.hasKey("blockInstagramReels")) {
                    updates.getBoolean("blockInstagramReels")
                } else current.blockInstagramReels,
                strictAppBlockDuringTimer = if (updates.hasKey("strictAppBlockDuringTimer")) {
                    updates.getBoolean("strictAppBlockDuringTimer")
                } else current.strictAppBlockDuringTimer,
                scheduleEnabled = if (updates.hasKey("scheduleEnabled")) {
                    updates.getBoolean("scheduleEnabled")
                } else current.scheduleEnabled,
                scheduleStartMinutes = if (updates.hasKey("scheduleStartMinutes")) {
                    updates.getInt("scheduleStartMinutes")
                } else current.scheduleStartMinutes,
                scheduleEndMinutes = if (updates.hasKey("scheduleEndMinutes")) {
                    updates.getInt("scheduleEndMinutes")
                } else current.scheduleEndMinutes,
                blockedPackages = updatedPackages
            )
            FocusPreferences.saveBlockingConfig(reactContext, next)
            promise.resolve(configToMap(next))
        } catch (e: Exception) {
            promise.reject("UPDATE_BLOCK_CONFIG_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun setBlockedPackages(packages: ReadableArray, promise: Promise) {
        try {
            val current = FocusPreferences.getBlockingConfig(reactContext)
            val next = current.copy(blockedPackages = readStringSet(packages))
            FocusPreferences.saveBlockingConfig(reactContext, next)
            promise.resolve(configToMap(next))
        } catch (e: Exception) {
            promise.reject("SET_BLOCKED_PACKAGES_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for NativeEventEmitter compatibility
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for NativeEventEmitter compatibility
    }

    private fun readStringSet(array: ReadableArray?): Set<String> {
        if (array == null) return emptySet()
        val set = mutableSetOf<String>()
        for (i in 0 until array.size()) {
            array.getString(i)?.takeIf { it.isNotBlank() }?.let { set.add(it) }
        }
        return set
    }

    private fun configToMap(config: BlockingConfig) = Arguments.createMap().apply {
        putBoolean("blockYoutubeShorts", config.blockYoutubeShorts)
        putBoolean("blockInstagramReels", config.blockInstagramReels)
        putBoolean("strictAppBlockDuringTimer", config.strictAppBlockDuringTimer)
        putBoolean("scheduleEnabled", config.scheduleEnabled)
        putInt("scheduleStartMinutes", config.scheduleStartMinutes)
        putInt("scheduleEndMinutes", config.scheduleEndMinutes)
        putInt("blockedShortsToday", FocusPreferences.getBlockedShortCountToday(reactContext))
        putArray("blockedPackages", Arguments.createArray().apply {
            config.blockedPackages.sorted().forEach { pushString(it) }
        })
    }

    override fun invalidate() {
        AppBlockerService.eventListener = null
        super.invalidate()
    }

    companion object {
        const val EVENT_BLOCKER_ACTION = "onBlockerAction"
    }
}
