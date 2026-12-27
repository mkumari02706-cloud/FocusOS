package com.focusos.studyapp.core

enum class TimerStatus {
    IDLE,
    RUNNING,
    PAUSED
}

enum class StudyCategory(val label: String) {
    GATE("GATE"),
    DSA("DSA/Coding"),
    CSE("CSE Subject");

    fun next(): StudyCategory {
        val values = entries
        return values[(ordinal + 1) % values.size]
    }

    companion object {
        fun fromLabel(raw: String?): StudyCategory {
            return entries.firstOrNull {
                it.label.equals(raw, ignoreCase = true) || it.name.equals(raw, ignoreCase = true)
            } ?: GATE
        }
    }
}

data class TimerState(
    val status: TimerStatus = TimerStatus.IDLE,
    val sessionId: String = "",
    val category: StudyCategory = StudyCategory.GATE,
    val subjectLabel: String = "",
    val sessionStartWallMillis: Long = 0L,
    val segmentStartMillis: Long = 0L,
    val accumulatedMillis: Long = 0L
) {
    /**
     * Dynamically computes exact elapsed time without relying on JS thread ticks.
     * Survives screen locks, Doze mode, and app swipes.
     */
    fun elapsedMillis(nowMillis: Long = System.currentTimeMillis()): Long {
        return when (status) {
            TimerStatus.IDLE -> 0L
            TimerStatus.PAUSED -> accumulatedMillis.coerceAtLeast(0L)
            TimerStatus.RUNNING -> {
                val delta = (nowMillis - segmentStartMillis).coerceAtLeast(0L)
                (accumulatedMillis + delta).coerceAtLeast(0L)
            }
        }
    }

    fun formatElapsed(nowMillis: Long = System.currentTimeMillis()): String {
        val totalSeconds = elapsedMillis(nowMillis) / 1000L
        val hours = totalSeconds / 3600L
        val minutes = (totalSeconds % 3600L) / 60L
        val seconds = totalSeconds % 60L
        return String.format("%02d:%02d:%02d", hours, minutes, seconds)
    }
}

data class BlockingConfig(
    val blockYoutubeShorts: Boolean = true,
    val blockInstagramReels: Boolean = true,
    val strictAppBlockDuringTimer: Boolean = true,
    val scheduleEnabled: Boolean = false,
    val scheduleStartMinutes: Int = 22 * 60, // 22:00
    val scheduleEndMinutes: Int = 6 * 60,    // 06:00
    val blockedPackages: Set<String> = DEFAULT_BLOCKED_PACKAGES
) {
    companion object {
        val DEFAULT_BLOCKED_PACKAGES: Set<String> = setOf(
            "com.instagram.android",
            "com.zhiliaoapp.musically",
            "com.ss.android.ugc.trill",
            "com.snapchat.android",
            "com.facebook.katana",
            "com.twitter.android",
            "com.reddit.frontpage",
            "com.pubg.imobile",
            "com.dts.freefireth",
            "com.supercell.clashofclans",
            "com.netflix.mediaclient"
        )
    }
}
