package com.focusos.studyapp.services

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import com.focusos.studyapp.MainActivity
import com.focusos.studyapp.R
import com.focusos.studyapp.core.FocusPreferences
import com.focusos.studyapp.core.StudyCategory
import com.focusos.studyapp.core.TimerState
import com.focusos.studyapp.core.TimerStatus
import java.util.UUID

/**
 * Always-on foreground stopwatch service (START_STICKY).
 *
 * Reliability guarantees:
 * 1. Persists `segmentStartMillis` + `accumulatedMillis` in SharedPreferences via commit().
 * 2. Computes elapsed time dynamically: accumulatedMillis + (now - segmentStartMillis).
 *    Therefore, Doze mode, screen locks, or JS thread suspension never cause timer drift.
 * 3. Uses Android's native Notification Chronometer while RUNNING so the status bar ticks
 *    with zero background polling overhead.
 * 4. Persists completed sessions into a durable queue when stopped from the notification shade
 *    so the React Native SQLite database ingests them on next resume/launch.
 */
class StudyTimerService : Service() {

    override fun onCreate() {
        super.onCreate()
        ensureNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // When Android restarts a START_STICKY service after process death, intent is null.
        if (intent == null || intent.action == ACTION_RESTORE) {
            val saved = FocusPreferences.getTimerState(this)
            if (saved.status == TimerStatus.RUNNING || saved.status == TimerStatus.PAUSED) {
                promoteToForeground(buildNotification(saved))
                notifyListener(saved)
            } else {
                stopSelf()
            }
            return START_STICKY
        }

        val now = System.currentTimeMillis()
        when (intent.action) {
            ACTION_START -> {
                val category = StudyCategory.fromLabel(intent.getStringExtra(EXTRA_CATEGORY))
                val subjectLabel = intent.getStringExtra(EXTRA_SUBJECT_LABEL).orEmpty()
                    .ifBlank { category.label }
                val existing = FocusPreferences.getTimerState(this)
                val newState = if (existing.status == TimerStatus.PAUSED && existing.sessionId.isNotBlank()) {
                    // Resume existing paused session with updated subject if requested
                    existing.copy(
                        status = TimerStatus.RUNNING,
                        category = category,
                        subjectLabel = subjectLabel,
                        segmentStartMillis = now
                    )
                } else {
                    TimerState(
                        status = TimerStatus.RUNNING,
                        sessionId = UUID.randomUUID().toString(),
                        category = category,
                        subjectLabel = subjectLabel,
                        sessionStartWallMillis = now,
                        segmentStartMillis = now,
                        accumulatedMillis = 0L
                    )
                }
                FocusPreferences.saveTimerState(this, newState)
                promoteToForeground(buildNotification(newState))
                notifyListener(newState)
            }

            ACTION_PAUSE -> {
                val current = FocusPreferences.getTimerState(this)
                if (current.status == TimerStatus.RUNNING) {
                    val paused = current.copy(
                        status = TimerStatus.PAUSED,
                        accumulatedMillis = current.elapsedMillis(now),
                        segmentStartMillis = 0L
                    )
                    FocusPreferences.saveTimerState(this, paused)
                    promoteToForeground(buildNotification(paused))
                    notifyListener(paused)
                }
            }

            ACTION_RESUME -> {
                val current = FocusPreferences.getTimerState(this)
                if (current.status == TimerStatus.PAUSED) {
                    val resumed = current.copy(
                        status = TimerStatus.RUNNING,
                        segmentStartMillis = now
                    )
                    FocusPreferences.saveTimerState(this, resumed)
                    promoteToForeground(buildNotification(resumed))
                    notifyListener(resumed)
                }
            }

            ACTION_SWITCH_CATEGORY -> {
                val current = FocusPreferences.getTimerState(this)
                if (current.status != TimerStatus.IDLE) {
                    val explicitRaw = intent.getStringExtra(EXTRA_CATEGORY)
                    val nextCategory = if (!explicitRaw.isNullOrBlank()) {
                        StudyCategory.fromLabel(explicitRaw)
                    } else {
                        current.category.next()
                    }
                    val nextSubject = intent.getStringExtra(EXTRA_SUBJECT_LABEL)
                        ?.takeIf { it.isNotBlank() }
                        ?: nextCategory.label

                    val updated = current.copy(
                        category = nextCategory,
                        subjectLabel = nextSubject
                    )
                    FocusPreferences.saveTimerState(this, updated)
                    promoteToForeground(buildNotification(updated))
                    notifyListener(updated)
                }
            }

            ACTION_STOP -> {
                val current = FocusPreferences.getTimerState(this)
                if (current.status != TimerStatus.IDLE) {
                    val finalElapsed = current.elapsedMillis(now)
                    FocusPreferences.enqueueCompletedSession(
                        context = this,
                        sessionId = current.sessionId.ifBlank { UUID.randomUUID().toString() },
                        category = current.category.label,
                        subjectLabel = current.subjectLabel.ifBlank { current.category.label },
                        startedAtMillis = if (current.sessionStartWallMillis > 0L) {
                            current.sessionStartWallMillis
                        } else {
                            now - finalElapsed
                        },
                        endedAtMillis = now,
                        durationMillis = finalElapsed
                    )
                }
                val idle = TimerState(status = TimerStatus.IDLE)
                FocusPreferences.saveTimerState(this, idle)
                notifyListener(idle)
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }
        }

        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun promoteToForeground(notification: Notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun buildNotification(state: TimerState): Notification {
        val nowWall = System.currentTimeMillis()
        val elapsed = state.elapsedMillis(nowWall)
        val isRunning = state.status == TimerStatus.RUNNING

        val openAppIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val openAppPending = PendingIntent.getActivity(
            this,
            REQ_OPEN_APP,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val pauseResumeIntent = Intent(this, StudyTimerService::class.java).apply {
            action = if (isRunning) ACTION_PAUSE else ACTION_RESUME
        }
        val pauseResumePending = PendingIntent.getService(
            this,
            REQ_PAUSE_RESUME,
            pauseResumeIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = Intent(this, StudyTimerService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPending = PendingIntent.getService(
            this,
            REQ_STOP,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val switchIntent = Intent(this, StudyTimerService::class.java).apply {
            action = ACTION_SWITCH_CATEGORY
        }
        val switchPending = PendingIntent.getService(
            this,
            REQ_SWITCH,
            switchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val title = if (isRunning) {
            "${state.category.label} • ${state.subjectLabel}"
        } else {
            "Paused • ${state.category.label}"
        }

        val contentText = if (isRunning) {
            "Deep focus active — tap to return to FocusOS"
        } else {
            "Elapsed ${state.formatElapsed(nowWall)} • ${state.subjectLabel}"
        }

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(title)
            .setContentText(contentText)
            .setContentIntent(openAppPending)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .addAction(
                if (isRunning) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play,
                if (isRunning) "Pause" else "Resume",
                pauseResumePending
            )
            .addAction(
                android.R.drawable.ic_menu_close_clear_cancel,
                "Stop",
                stopPending
            )
            .addAction(
                android.R.drawable.ic_menu_rotate,
                "Switch",
                switchPending
            )

        if (isRunning) {
            // Native chronometer updates smoothly in the shade using elapsedRealtime base
            val wallBase = nowWall - elapsed
            builder
                .setShowWhen(true)
                .setUsesChronometer(true)
                .setWhen(wallBase)
        } else {
            builder
                .setShowWhen(false)
                .setUsesChronometer(false)
        }

        return builder.build()
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (manager.getNotificationChannel(CHANNEL_ID) == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    getString(R.string.timer_channel_name),
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = getString(R.string.timer_channel_description)
                    setShowBadge(false)
                    enableVibration(false)
                    setSound(null, null)
                    lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    private fun notifyListener(state: TimerState) {
        stateListener?.invoke(state)
    }

    companion object {
        const val CHANNEL_ID = "focusos_study_timer_channel"
        const val NOTIFICATION_ID = 4101

        const val ACTION_START = "com.focusos.studyapp.action.START_TIMER"
        const val ACTION_PAUSE = "com.focusos.studyapp.action.PAUSE_TIMER"
        const val ACTION_RESUME = "com.focusos.studyapp.action.RESUME_TIMER"
        const val ACTION_STOP = "com.focusos.studyapp.action.STOP_TIMER"
        const val ACTION_SWITCH_CATEGORY = "com.focusos.studyapp.action.SWITCH_CATEGORY"
        const val ACTION_RESTORE = "com.focusos.studyapp.action.RESTORE_TIMER"

        const val EXTRA_CATEGORY = "extra_category"
        const val EXTRA_SUBJECT_LABEL = "extra_subject_label"

        private const val REQ_OPEN_APP = 100
        private const val REQ_PAUSE_RESUME = 101
        private const val REQ_STOP = 102
        private const val REQ_SWITCH = 103

        @Volatile
        var stateListener: ((TimerState) -> Unit)? = null

        private fun dispatch(context: Context, intent: Intent) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun start(context: Context, category: String, subjectLabel: String) {
            val intent = Intent(context, StudyTimerService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_CATEGORY, category)
                putExtra(EXTRA_SUBJECT_LABEL, subjectLabel)
            }
            dispatch(context, intent)
        }

        fun pause(context: Context) {
            dispatch(context, Intent(context, StudyTimerService::class.java).apply {
                action = ACTION_PAUSE
            })
        }

        fun resume(context: Context) {
            dispatch(context, Intent(context, StudyTimerService::class.java).apply {
                action = ACTION_RESUME
            })
        }

        fun stop(context: Context) {
            dispatch(context, Intent(context, StudyTimerService::class.java).apply {
                action = ACTION_STOP
            })
        }

        fun switchCategory(context: Context, category: String? = null, subjectLabel: String? = null) {
            val intent = Intent(context, StudyTimerService::class.java).apply {
                action = ACTION_SWITCH_CATEGORY
                if (!category.isNullOrBlank()) putExtra(EXTRA_CATEGORY, category)
                if (!subjectLabel.isNullOrBlank()) putExtra(EXTRA_SUBJECT_LABEL, subjectLabel)
            }
            dispatch(context, intent)
        }

        fun restoreService(context: Context) {
            dispatch(context, Intent(context, StudyTimerService::class.java).apply {
                action = ACTION_RESTORE
            })
        }

        @Suppress("unused")
        fun monotonicNow(): Long = SystemClock.elapsedRealtime()
    }
}
