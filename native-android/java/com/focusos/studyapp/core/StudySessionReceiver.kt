package com.focusos.studyapp.core

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.focusos.studyapp.services.StudyTimerService

/**
 * Restores the active ForegroundService notification if the device reboots
 * or the app updates while a study stopwatch session is in progress.
 */
class StudySessionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            val state = FocusPreferences.getTimerState(context)
            if (state.status == TimerStatus.RUNNING || state.status == TimerStatus.PAUSED) {
                StudyTimerService.restoreService(context)
            }
        }
    }
}
