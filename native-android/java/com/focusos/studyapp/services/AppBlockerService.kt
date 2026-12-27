package com.focusos.studyapp.services

import android.accessibilityservice.AccessibilityService
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.PixelFormat
import android.os.Handler
import android.os.Looper
import android.provider.Telephony
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.inputmethod.InputMethodManager
import android.widget.TextView
import com.focusos.studyapp.MainActivity
import com.focusos.studyapp.R
import com.focusos.studyapp.core.BlockingConfig
import com.focusos.studyapp.core.FocusPreferences
import com.focusos.studyapp.core.TimerState
import com.focusos.studyapp.core.TimerStatus

/**
 * AccessibilityService providing two system-level protections:
 * 1. Short-form Video Blocker: Detects YouTube Shorts & Instagram Reels player containers
 *    and immediately triggers GLOBAL_ACTION_BACK + displays a brief non-intrusive pill banner,
 *    while leaving normal YouTube long-form videos untouched.
 * 2. Full-App Blocker: When a study timer is RUNNING (with Strict App Block enabled) or during
 *    a scheduled Strict Focus window, overlays distracting apps with a full-screen FocusOS screen
 *    showing the active subject and live elapsed timer.
 */
class AppBlockerService : AccessibilityService() {

    private lateinit var windowManager: WindowManager
    private val mainHandler = Handler(Looper.getMainLooper())

    private var blockOverlayView: View? = null
    private var shortToastView: View? = null
    private var activeBlockedPackage: String? = null

    private var lastShortDismissMillis = 0L
    private var lastContentScanMillis = 0L

    private var cachedExemptPackages: Set<String> = emptySet()
    private var lastExemptCacheMillis = 0L

    private val overlayTicker = object : Runnable {
        override fun run() {
            val view = blockOverlayView ?: return
            val state = FocusPreferences.getTimerState(this@AppBlockerService)
            view.findViewById<TextView>(R.id.tv_elapsed_timer)?.text =
                if (state.status == TimerStatus.IDLE) "STRICT MODE" else state.formatElapsed()
            view.findViewById<TextView>(R.id.tv_category_pill)?.text =
                if (state.status == TimerStatus.IDLE) {
                    "SCHEDULED STRICT FOCUS"
                } else {
                    "${state.category.label.uppercase()} • FOCUS ACTIVE"
                }
            view.findViewById<TextView>(R.id.tv_subject_label)?.text =
                if (state.status == TimerStatus.IDLE) {
                    "Scheduled study window in progress"
                } else {
                    state.subjectLabel.ifBlank { state.category.label }
                }
            mainHandler.postDelayed(this, 1000L)
        }
    }

    private val dismissToastRunnable = Runnable {
        removeShortToast()
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        isConnected = true
        refreshExemptPackages()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val pkgName = event.packageName?.toString() ?: return
        val eventType = event.eventType

        val config = FocusPreferences.getBlockingConfig(this)
        val timerState = FocusPreferences.getTimerState(this)

        // Never block ourselves, system UI, settings, launchers, dialer, or keyboards
        if (isExemptPackage(pkgName)) {
            if (eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
                hideBlockOverlay()
            }
            return
        }

        // 1. Check Full-App Blocker first when a window changes foreground
        val shouldStrictBlock =
            (config.strictAppBlockDuringTimer && timerState.status == TimerStatus.RUNNING) ||
                FocusPreferences.isWithinSchedule(config)

        if (shouldStrictBlock && config.blockedPackages.contains(pkgName)) {
            showBlockOverlay(pkgName, timerState)
            return
        } else if (eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            hideBlockOverlay()
        }

        // 2. Short-Form Video Feed Blocker (YouTube Shorts & Instagram Reels)
        val now = System.currentTimeMillis()
        // Throttle frequent content/scroll events to keep CPU usage negligible
        if (eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED &&
            now - lastContentScanMillis < CONTENT_SCAN_THROTTLE_MS
        ) {
            return
        }
        lastContentScanMillis = now

        if (now - lastShortDismissMillis < SHORT_DISMISS_COOLDOWN_MS) {
            return
        }

        when {
            config.blockYoutubeShorts && pkgName == YOUTUBE_PACKAGE -> {
                val root = rootInActiveWindow ?: return
                if (isYouTubeShortsActive(root)) {
                    dismissShortFeed("YouTube Shorts blocked — stay focused on your goal.")
                }
            }

            config.blockInstagramReels && pkgName == INSTAGRAM_PACKAGE -> {
                val root = rootInActiveWindow ?: return
                if (isInstagramReelsActive(root)) {
                    dismissShortFeed("Instagram Reels blocked — back to deep work.")
                }
            }
        }
    }

    /**
     * Carefully detects active YouTube Shorts playback while explicitly allowing
     * standard long-form YouTube videos (e.g., GATE lectures, DSA tutorials).
     */
    private fun isYouTubeShortsActive(root: AccessibilityNodeInfo): Boolean {
        // Guard: If the standard long-form video player is visibly open, never trigger.
        for (watchId in YOUTUBE_LONG_FORM_IDS) {
            val nodes = root.findAccessibilityNodeInfosByViewId(watchId)
            if (!nodes.isNullOrEmpty() && nodes.any { it.isVisibleToUser }) {
                return false
            }
        }

        // Primary check: Known full-screen Shorts player container IDs
        for (shortsId in YOUTUBE_SHORTS_VIEW_IDS) {
            val nodes = root.findAccessibilityNodeInfosByViewId(shortsId)
            if (!nodes.isNullOrEmpty() && nodes.any { it.isVisibleToUser }) {
                return true
            }
        }

        // Secondary guarded heuristic: Only matches when inside the full-screen Shorts UI
        // (requires BOTH "Remix" action button AND "Shorts" sound/subscribe cue simultaneously).
        val hasRemixButton = root.findAccessibilityNodeInfosByText("Remix")
            ?.any { it.isVisibleToUser && it.isClickable } == true
        val hasShortsLike = root.findAccessibilityNodeInfosByText("Dislike this video")
            ?.any { it.isVisibleToUser } == true
        val hasUseSound = root.findAccessibilityNodeInfosByText("Use this sound")
            ?.any { it.isVisibleToUser } == true

        return hasRemixButton && (hasShortsLike || hasUseSound)
    }

    /**
     * Detects active Instagram Reels viewer containers (targets `clips_viewer_*`,
     * avoiding false positives on regular home feed posts or the bottom tab icon).
     */
    private fun isInstagramReelsActive(root: AccessibilityNodeInfo): Boolean {
        for (reelId in INSTAGRAM_REELS_VIEW_IDS) {
            val nodes = root.findAccessibilityNodeInfosByViewId(reelId)
            if (!nodes.isNullOrEmpty() && nodes.any { it.isVisibleToUser }) {
                return true
            }
        }
        return false
    }

    private fun dismissShortFeed(message: String) {
        lastShortDismissMillis = System.currentTimeMillis()
        performGlobalAction(GLOBAL_ACTION_BACK)
        val count = FocusPreferences.incrementBlockedShortCount(this)
        eventListener?.invoke("SHORT_BLOCKED", count)
        showShortToast(message)
    }

    @SuppressLint("InflateParams")
    private fun showBlockOverlay(pkgName: String, timerState: TimerState) {
        mainHandler.post {
            if (blockOverlayView != null && activeBlockedPackage == pkgName) return@post
            hideBlockOverlayImmediate()

            val appName = resolveAppLabel(pkgName)
            val inflater = LayoutInflater.from(this)
            val view = inflater.inflate(R.layout.overlay_app_blocked, null)

            view.findViewById<TextView>(R.id.tv_blocked_title)?.text = "$appName is Blocked"
            view.findViewById<TextView>(R.id.tv_blocked_subtitle)?.text =
                if (timerState.status == TimerStatus.RUNNING) {
                    "Your study stopwatch is running. Finish strong."
                } else {
                    "Strict Focus schedule is active right now."
                }

            view.findViewById<View>(R.id.btn_return_focus)?.setOnClickListener {
                hideBlockOverlayImmediate()
                val launch = Intent(this, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                }
                startActivity(launch)
            }

            view.findViewById<View>(R.id.btn_go_home)?.setOnClickListener {
                hideBlockOverlayImmediate()
                performGlobalAction(GLOBAL_ACTION_HOME)
            }

            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
                PixelFormat.TRANSLUCENT
            )

            runCatching {
                windowManager.addView(view, params)
                blockOverlayView = view
                activeBlockedPackage = pkgName
                mainHandler.post(overlayTicker)
            }
        }
    }

    private fun hideBlockOverlay() {
        if (blockOverlayView == null) return
        mainHandler.post { hideBlockOverlayImmediate() }
    }

    private fun hideBlockOverlayImmediate() {
        mainHandler.removeCallbacks(overlayTicker)
        blockOverlayView?.let { view ->
            runCatching { windowManager.removeView(view) }
        }
        blockOverlayView = null
        activeBlockedPackage = null
    }

    @SuppressLint("InflateParams")
    private fun showShortToast(message: String) {
        mainHandler.post {
            removeShortToast()
            val inflater = LayoutInflater.from(this)
            val view = inflater.inflate(R.layout.overlay_short_blocked, null)
            view.findViewById<TextView>(R.id.tv_short_blocked_msg)?.text = message

            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
                y = 140
            }

            runCatching {
                windowManager.addView(view, params)
                shortToastView = view
                mainHandler.postDelayed(dismissToastRunnable, TOAST_DURATION_MS)
            }
        }
    }

    private fun removeShortToast() {
        mainHandler.removeCallbacks(dismissToastRunnable)
        shortToastView?.let { view ->
            runCatching { windowManager.removeView(view) }
        }
        shortToastView = null
    }

    private fun isExemptPackage(pkgName: String): Boolean {
        val now = System.currentTimeMillis()
        if (cachedExemptPackages.isEmpty() || now - lastExemptCacheMillis > EXEMPT_CACHE_TTL_MS) {
            refreshExemptPackages()
        }
        return cachedExemptPackages.contains(pkgName)
    }

    private fun refreshExemptPackages() {
        val exempt = mutableSetOf(
            packageName,
            "com.android.systemui",
            "com.android.settings",
            "com.google.android.packageinstaller",
            "com.android.permissioncontroller",
            "android"
        )

        // Default SMS / dialer
        runCatching {
            Telephony.Sms.getDefaultSmsPackage(this)?.let { exempt.add(it) }
        }
        val dialIntent = Intent(Intent.ACTION_DIAL)
        packageManager.resolveActivity(dialIntent, PackageManager.MATCH_DEFAULT_ONLY)
            ?.activityInfo?.packageName?.let { exempt.add(it) }

        // Home launchers
        val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        packageManager.queryIntentActivities(homeIntent, PackageManager.MATCH_DEFAULT_ONLY)
            .forEach { info -> info.activityInfo?.packageName?.let { exempt.add(it) } }

        // Keyboards / IMEs
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        imm?.enabledInputMethodList?.forEach { exempt.add(it.packageName) }

        cachedExemptPackages = exempt
        lastExemptCacheMillis = System.currentTimeMillis()
    }

    private fun resolveAppLabel(pkgName: String): String {
        return runCatching {
            val info = packageManager.getApplicationInfo(pkgName, 0)
            packageManager.getApplicationLabel(info).toString()
        }.getOrDefault(pkgName.substringAfterLast('.').replaceFirstChar { it.uppercase() })
    }

    override fun onInterrupt() {
        hideBlockOverlayImmediate()
        removeShortToast()
    }

    override fun onDestroy() {
        isConnected = false
        hideBlockOverlayImmediate()
        removeShortToast()
        super.onDestroy()
    }

    companion object {
        const val YOUTUBE_PACKAGE = "com.google.android.youtube"
        const val INSTAGRAM_PACKAGE = "com.instagram.android"

        private const val SHORT_DISMISS_COOLDOWN_MS = 1200L
        private const val CONTENT_SCAN_THROTTLE_MS = 280L
        private const val TOAST_DURATION_MS = 2200L
        private const val EXEMPT_CACHE_TTL_MS = 60_000L

        private val YOUTUBE_SHORTS_VIEW_IDS = listOf(
            "com.google.android.youtube:id/reel_recycler",
            "com.google.android.youtube:id/reel_player_page_container",
            "com.google.android.youtube:id/reel_watch_fragment_root",
            "com.google.android.youtube:id/shorts_container",
            "com.google.android.youtube:id/reel_player_overlay_root",
            "com.google.android.youtube:id/reel_player_underlay"
        )

        private val YOUTUBE_LONG_FORM_IDS = listOf(
            "com.google.android.youtube:id/watch_player",
            "com.google.android.youtube:id/player_fragment_container",
            "com.google.android.youtube:id/watch_while_time_bar_view"
        )

        private val INSTAGRAM_REELS_VIEW_IDS = listOf(
            "com.instagram.android:id/clips_viewer_view_pager",
            "com.instagram.android:id/clips_viewer_root_container",
            "com.instagram.android:id/clips_video_container",
            "com.instagram.android:id/clips_viewer_media_info"
        )

        @Volatile
        var isConnected: Boolean = false

        @Volatile
        var eventListener: ((eventType: String, count: Int) -> Unit)? = null
    }
}
