package com.focusos.studyapp.core

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/**
 * Single source of truth shared between React Native bridge modules,
 * StudyTimerService (ForegroundService), and AppBlockerService (AccessibilityService).
 * Uses commit() for critical timer/blocker transitions so process kills never drop state.
 */
object FocusPreferences {
    private const val PREFS_NAME = "focusos_native_prefs"

    // Timer keys
    private const val KEY_STATUS = "timer_status"
    private const val KEY_SESSION_ID = "timer_session_id"
    private const val KEY_CATEGORY = "timer_category"
    private const val KEY_SUBJECT_LABEL = "timer_subject_label"
    private const val KEY_SESSION_START_WALL = "timer_session_start_wall"
    private const val KEY_SEGMENT_START = "timer_segment_start"
    private const val KEY_ACCUMULATED = "timer_accumulated"
    private const val KEY_COMPLETED_SESSIONS = "completed_sessions_queue"

    // Blocker keys
    private const val KEY_BLOCK_YT_SHORTS = "block_yt_shorts"
    private const val KEY_BLOCK_IG_REELS = "block_ig_reels"
    private const val KEY_STRICT_DURING_TIMER = "strict_during_timer"
    private const val KEY_SCHEDULE_ENABLED = "schedule_enabled"
    private const val KEY_SCHEDULE_START_MIN = "schedule_start_min"
    private const val KEY_SCHEDULE_END_MIN = "schedule_end_min"
    private const val KEY_BLOCKED_PACKAGES = "blocked_packages"
    private const val KEY_SHORTS_BLOCK_COUNT = "shorts_blocked_today_count"
    private const val KEY_SHORTS_BLOCK_DAY = "shorts_blocked_day_key"

    private fun prefs(context: Context): SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun saveTimerState(context: Context, state: TimerState) {
        prefs(context).edit()
            .putString(KEY_STATUS, state.status.name)
            .putString(KEY_SESSION_ID, state.sessionId)
            .putString(KEY_CATEGORY, state.category.label)
            .putString(KEY_SUBJECT_LABEL, state.subjectLabel)
            .putLong(KEY_SESSION_START_WALL, state.sessionStartWallMillis)
            .putLong(KEY_SEGMENT_START, state.segmentStartMillis)
            .putLong(KEY_ACCUMULATED, state.accumulatedMillis)
            .commit()
    }

    fun getTimerState(context: Context): TimerState {
        val p = prefs(context)
        val status = runCatching {
            TimerStatus.valueOf(p.getString(KEY_STATUS, TimerStatus.IDLE.name) ?: TimerStatus.IDLE.name)
        }.getOrDefault(TimerStatus.IDLE)

        return TimerState(
            status = status,
            sessionId = p.getString(KEY_SESSION_ID, "") ?: "",
            category = StudyCategory.fromLabel(p.getString(KEY_CATEGORY, StudyCategory.GATE.label)),
            subjectLabel = p.getString(KEY_SUBJECT_LABEL, "") ?: "",
            sessionStartWallMillis = p.getLong(KEY_SESSION_START_WALL, 0L),
            segmentStartMillis = p.getLong(KEY_SEGMENT_START, 0L),
            accumulatedMillis = p.getLong(KEY_ACCUMULATED, 0L)
        )
    }

    fun enqueueCompletedSession(
        context: Context,
        sessionId: String,
        category: String,
        subjectLabel: String,
        startedAtMillis: Long,
        endedAtMillis: Long,
        durationMillis: Long
    ) {
        if (durationMillis < 1000L) return // Ignore accidental <1s taps
        val p = prefs(context)
        val existing = runCatching {
            JSONArray(p.getString(KEY_COMPLETED_SESSIONS, "[]") ?: "[]")
        }.getOrDefault(JSONArray())

        val item = JSONObject().apply {
            put("id", sessionId)
            put("category", category)
            put("subjectLabel", subjectLabel)
            put("startedAt", startedAtMillis)
            put("endedAt", endedAtMillis)
            put("durationMs", durationMillis)
        }
        existing.put(item)
        p.edit().putString(KEY_COMPLETED_SESSIONS, existing.toString()).commit()
    }

    fun getCompletedSessionsJson(context: Context): String {
        return prefs(context).getString(KEY_COMPLETED_SESSIONS, "[]") ?: "[]"
    }

    fun clearCompletedSessions(context: Context) {
        prefs(context).edit().putString(KEY_COMPLETED_SESSIONS, "[]").commit()
    }

    fun saveBlockingConfig(context: Context, config: BlockingConfig) {
        prefs(context).edit()
            .putBoolean(KEY_BLOCK_YT_SHORTS, config.blockYoutubeShorts)
            .putBoolean(KEY_BLOCK_IG_REELS, config.blockInstagramReels)
            .putBoolean(KEY_STRICT_DURING_TIMER, config.strictAppBlockDuringTimer)
            .putBoolean(KEY_SCHEDULE_ENABLED, config.scheduleEnabled)
            .putInt(KEY_SCHEDULE_START_MIN, config.scheduleStartMinutes)
            .putInt(KEY_SCHEDULE_END_MIN, config.scheduleEndMinutes)
            .putStringSet(KEY_BLOCKED_PACKAGES, HashSet(config.blockedPackages))
            .commit()
    }

    fun getBlockingConfig(context: Context): BlockingConfig {
        val p = prefs(context)
        val hasPackages = p.contains(KEY_BLOCKED_PACKAGES)
        val savedPackages = if (hasPackages) {
            p.getStringSet(KEY_BLOCKED_PACKAGES, emptySet())?.toSet() ?: emptySet()
        } else {
            BlockingConfig.DEFAULT_BLOCKED_PACKAGES
        }

        return BlockingConfig(
            blockYoutubeShorts = p.getBoolean(KEY_BLOCK_YT_SHORTS, true),
            blockInstagramReels = p.getBoolean(KEY_BLOCK_IG_REELS, true),
            strictAppBlockDuringTimer = p.getBoolean(KEY_STRICT_DURING_TIMER, true),
            scheduleEnabled = p.getBoolean(KEY_SCHEDULE_ENABLED, false),
            scheduleStartMinutes = p.getInt(KEY_SCHEDULE_START_MIN, 22 * 60),
            scheduleEndMinutes = p.getInt(KEY_SCHEDULE_END_MIN, 6 * 60),
            blockedPackages = savedPackages
        )
    }

    fun isWithinSchedule(config: BlockingConfig, now: Calendar = Calendar.getInstance()): Boolean {
        if (!config.scheduleEnabled) return false
        val currentMinutes = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE)
        val start = config.scheduleStartMinutes
        val end = config.scheduleEndMinutes
        return if (start <= end) {
            currentMinutes in start until end
        } else {
            // Overnight schedule (e.g., 22:00 -> 06:00)
            currentMinutes >= start || currentMinutes < end
        }
    }

    fun incrementBlockedShortCount(context: Context): Int {
        val p = prefs(context)
        val dayKey = todayDayKey()
        val storedDay = p.getString(KEY_SHORTS_BLOCK_DAY, "")
        val current = if (storedDay == dayKey) p.getInt(KEY_SHORTS_BLOCK_COUNT, 0) else 0
        val updated = current + 1
        p.edit()
            .putString(KEY_SHORTS_BLOCK_DAY, dayKey)
            .putInt(KEY_SHORTS_BLOCK_COUNT, updated)
            .apply()
        return updated
    }

    fun getBlockedShortCountToday(context: Context): Int {
        val p = prefs(context)
        return if (p.getString(KEY_SHORTS_BLOCK_DAY, "") == todayDayKey()) {
            p.getInt(KEY_SHORTS_BLOCK_COUNT, 0)
        } else {
            0
        }
    }

    private fun todayDayKey(): String {
        val c = Calendar.getInstance()
        return "${c.get(Calendar.YEAR)}-${c.get(Calendar.MONTH) + 1}-${c.get(Calendar.DAY_OF_MONTH)}"
    }
}
