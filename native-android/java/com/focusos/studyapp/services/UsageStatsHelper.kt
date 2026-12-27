package com.focusos.studyapp.services

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.os.Process
import android.util.Base64
import java.io.ByteArrayOutputStream
import java.util.Calendar

data class AppUsageEntry(
    val packageName: String,
    val appName: String,
    val totalDurationMs: Long,
    val lastTimeUsedMs: Long,
    val iconBase64: String?,
    val defaultCategory: String
)

object UsageStatsHelper {

    private val DISTRACTION_PACKAGES = setOf(
        "com.instagram.android",
        "com.zhiliaoapp.musically",
        "com.ss.android.ugc.trill",
        "com.snapchat.android",
        "com.facebook.katana",
        "com.facebook.orca",
        "com.twitter.android",
        "com.reddit.frontpage",
        "com.netflix.mediaclient",
        "com.amazon.avod.thirdpartyclient",
        "in.startv.hotstar",
        "com.pubg.imobile",
        "com.dts.freefireth",
        "com.supercell.clashofclans",
        "com.supercell.brawlstars",
        "com.mojang.minecraftpe",
        "com.activision.callofduty.shooter",
        "com.whatsapp"
    )

    private val PRODUCTIVE_PACKAGES = setOf(
        "com.focusos.studyapp",
        "com.notion.id",
        "md.obsidian",
        "com.google.android.apps.docs",
        "com.google.android.apps.docs.editors.docs",
        "com.google.android.apps.nbu.files",
        "com.adobe.reader",
        "com.ichi2.anki",
        "com.google.android.keep",
        "org.khanacademy.android",
        "com.coursera.android",
        "com.linkedin.android.learning",
        "com.github.android",
        "com.termux"
    )

    private val DISTRACTION_KEYWORDS = listOf(
        "game", "gaming", "reels", "tiktok", "shorts", "ludo", "candy", "clash",
        "pubg", "bgmi", "freefire", "netflix", "hotstar", "meme", "snapchat"
    )

    fun hasUsageAccessPermission(context: Context): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun startOfTodayMillis(): Long {
        return Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }.timeInMillis
    }

    /**
     * Uses UsageEvents (ACTIVITY_RESUMED -> ACTIVITY_PAUSED/STOPPED) for exact
     * foreground duration within [startTimeMs, endTimeMs], avoiding Android's
     * INTERVAL_DAILY multi-day bucket overlap inaccuracy.
     */
    fun getUsageForRange(
        context: Context,
        startTimeMs: Long,
        endTimeMs: Long,
        includeIcons: Boolean = true
    ): List<AppUsageEntry> {
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val pm = context.packageManager

        val durations = mutableMapOf<String, Long>()
        val lastUsed = mutableMapOf<String, Long>()
        val activeStarts = mutableMapOf<String, Long>()

        val events = usm.queryEvents(startTimeMs, endTimeMs)
        val event = UsageEvents.Event()
        var sawEvents = false

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            sawEvents = true
            val pkg = event.packageName ?: continue
            val ts = event.timeStamp

            when (event.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED -> {
                    activeStarts[pkg] = ts
                    lastUsed[pkg] = maxOf(lastUsed[pkg] ?: 0L, ts)
                }

                UsageEvents.Event.ACTIVITY_PAUSED,
                UsageEvents.Event.ACTIVITY_STOPPED -> {
                    val started = activeStarts.remove(pkg)
                    if (started != null && ts > started) {
                        durations[pkg] = (durations[pkg] ?: 0L) + (ts - started)
                    }
                    lastUsed[pkg] = maxOf(lastUsed[pkg] ?: 0L, ts)
                }
            }
        }

        // Close still-foreground apps at endTimeMs
        activeStarts.forEach { (pkg, started) ->
            if (endTimeMs > started) {
                durations[pkg] = (durations[pkg] ?: 0L) + (endTimeMs - started)
            }
        }

        // Fallback for OEM devices that strip UsageEvents
        if (!sawEvents || durations.isEmpty()) {
            val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startTimeMs, endTimeMs)
            stats?.forEach { stat ->
                if (stat.totalTimeInForeground > 0L) {
                    durations[stat.packageName] =
                        (durations[stat.packageName] ?: 0L) + stat.totalTimeInForeground
                    lastUsed[stat.packageName] =
                        maxOf(lastUsed[stat.packageName] ?: 0L, stat.lastTimeUsed)
                }
            }
        }

        return durations.entries
            .filter { it.value >= 10_000L } // Ignore <10s transient launches
            .mapNotNull { (pkg, totalMs) ->
                val appInfo = runCatching { pm.getApplicationInfo(pkg, 0) }.getOrNull()
                    ?: return@mapNotNull null
                val appName = pm.getApplicationLabel(appInfo).toString()
                val icon = if (includeIcons) {
                    runCatching { drawableToBase64(pm.getApplicationIcon(appInfo)) }.getOrNull()
                } else null

                AppUsageEntry(
                    packageName = pkg,
                    appName = appName,
                    totalDurationMs = totalMs,
                    lastTimeUsedMs = lastUsed[pkg] ?: 0L,
                    iconBase64 = icon,
                    defaultCategory = classifyDefaultCategory(pkg, appName, appInfo)
                )
            }
            .sortedByDescending { it.totalDurationMs }
    }

    fun getLaunchableInstalledApps(context: Context, includeIcons: Boolean = false): List<AppUsageEntry> {
        val pm = context.packageManager
        val launcherIntent = android.content.Intent(android.content.Intent.ACTION_MAIN).apply {
            addCategory(android.content.Intent.CATEGORY_LAUNCHER)
        }
        val resolved = pm.queryIntentActivities(launcherIntent, 0)
        val seen = mutableSetOf<String>()

        return resolved.mapNotNull { info ->
            val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
            if (pkg == context.packageName || !seen.add(pkg)) return@mapNotNull null
            val appInfo = info.activityInfo.applicationInfo
            val name = info.loadLabel(pm).toString()
            val icon = if (includeIcons) {
                runCatching { drawableToBase64(info.loadIcon(pm)) }.getOrNull()
            } else null

            AppUsageEntry(
                packageName = pkg,
                appName = name,
                totalDurationMs = 0L,
                lastTimeUsedMs = 0L,
                iconBase64 = icon,
                defaultCategory = classifyDefaultCategory(pkg, name, appInfo)
            )
        }.sortedBy { it.appName.lowercase() }
    }

    private fun classifyDefaultCategory(
        pkg: String,
        appName: String,
        appInfo: ApplicationInfo
    ): String {
        if (PRODUCTIVE_PACKAGES.contains(pkg)) return "Productive"
        if (DISTRACTION_PACKAGES.contains(pkg)) return "Distraction"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            when (appInfo.category) {
                ApplicationInfo.CATEGORY_GAME,
                ApplicationInfo.CATEGORY_SOCIAL -> return "Distraction"
                ApplicationInfo.CATEGORY_PRODUCTIVITY -> return "Productive"
            }
        }
        val lower = "${pkg.lowercase()} ${appName.lowercase()}"
        if (DISTRACTION_KEYWORDS.any { lower.contains(it) }) return "Distraction"
        return "Neutral"
    }

    private fun drawableToBase64(drawable: Drawable): String {
        val size = 64
        val bitmap = if (drawable is BitmapDrawable && drawable.bitmap != null) {
            Bitmap.createScaledBitmap(drawable.bitmap, size, size, true)
        } else {
            val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bmp)
            drawable.setBounds(0, 0, canvas.width, canvas.height)
            drawable.draw(canvas)
            bmp
        }
        val out = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 80, out)
        return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    }
}
