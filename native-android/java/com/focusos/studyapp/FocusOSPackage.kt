package com.focusos.studyapp

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
import com.focusos.studyapp.modules.AppBlockerModule
import com.focusos.studyapp.modules.StudyTimerModule
import com.focusos.studyapp.modules.UsageStatsModule

class FocusOSPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(
            StudyTimerModule(reactContext),
            UsageStatsModule(reactContext),
            AppBlockerModule(reactContext)
        )

    override fun createViewManagers(
        reactContext: ReactApplicationContext
    ): List<ViewManager<*, *>> = emptyList()
}
