package com.focusos.studyapp.modules

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.focusos.studyapp.core.FocusPreferences
import com.focusos.studyapp.core.TimerState
import com.focusos.studyapp.services.StudyTimerService
import org.json.JSONArray

class StudyTimerModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    init {
        StudyTimerService.stateListener = { state ->
            emitTimerState(state)
        }
    }

    override fun getName(): String = "StudyTimerModule"

    @ReactMethod
    fun startTimer(category: String, subjectLabel: String, promise: Promise) {
        try {
            StudyTimerService.start(reactContext, category, subjectLabel)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("START_TIMER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun pauseTimer(promise: Promise) {
        try {
            StudyTimerService.pause(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("PAUSE_TIMER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun resumeTimer(promise: Promise) {
        try {
            StudyTimerService.resume(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("RESUME_TIMER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun stopTimer(promise: Promise) {
        try {
            StudyTimerService.stop(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("STOP_TIMER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun switchCategory(category: String?, subjectLabel: String?, promise: Promise) {
        try {
            StudyTimerService.switchCategory(reactContext, category, subjectLabel)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SWITCH_CATEGORY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getTimerState(promise: Promise) {
        try {
            val state = FocusPreferences.getTimerState(reactContext)
            promise.resolve(toWritableMap(state))
        } catch (e: Exception) {
            promise.reject("GET_TIMER_STATE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun drainCompletedSessions(promise: Promise) {
        try {
            val raw = FocusPreferences.getCompletedSessionsJson(reactContext)
            val json = JSONArray(raw)
            val result = Arguments.createArray()
            for (i in 0 until json.length()) {
                val obj = json.getJSONObject(i)
                val map = Arguments.createMap().apply {
                    putString("id", obj.optString("id"))
                    putString("category", obj.optString("category"))
                    putString("subjectLabel", obj.optString("subjectLabel"))
                    putDouble("startedAt", obj.optDouble("startedAt"))
                    putDouble("endedAt", obj.optDouble("endedAt"))
                    putDouble("durationMs", obj.optDouble("durationMs"))
                }
                result.pushMap(map)
            }
            FocusPreferences.clearCompletedSessions(reactContext)
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("DRAIN_SESSIONS_ERROR", e.message, e)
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

    private fun emitTimerState(state: TimerState) {
        if (!reactContext.hasActiveReactInstance()) return
        runCatching {
            reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(EVENT_TIMER_STATE_CHANGED, toWritableMap(state))
        }
    }

    private fun toWritableMap(state: TimerState): WritableMap {
        val now = System.currentTimeMillis()
        return Arguments.createMap().apply {
            putString("status", state.status.name)
            putString("sessionId", state.sessionId)
            putString("category", state.category.label)
            putString("subjectLabel", state.subjectLabel)
            putDouble("sessionStartWallMillis", state.sessionStartWallMillis.toDouble())
            putDouble("segmentStartMillis", state.segmentStartMillis.toDouble())
            putDouble("accumulatedMillis", state.accumulatedMillis.toDouble())
            putDouble("elapsedMillis", state.elapsedMillis(now).toDouble())
        }
    }

    override fun invalidate() {
        StudyTimerService.stateListener = null
        super.invalidate()
    }

    companion object {
        const val EVENT_TIMER_STATE_CHANGED = "onTimerStateChanged"
    }
}
