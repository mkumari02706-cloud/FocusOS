# FocusOS

All-in-one Android personal productivity & study OS built with **React Native (TypeScript, Expo Dev Client)** and **native Kotlin Android modules**.

## Highlights
- **Always-Running Study Stopwatch (`StudyTimerService.kt`)**: `START_STICKY` foreground service (Android 14+ `specialUse` compliant), dynamic elapsed time (`accumulatedMillis + (now - segmentStartMillis)`), notification chronometer, and Pause / Resume / Stop / Switch action buttons.
- **Shorts, Reels & App Blocker (`AppBlockerService.kt`)**: `AccessibilityService` using `TYPE_ACCESSIBILITY_OVERLAY` to close YouTube Shorts & Instagram Reels without blocking normal YouTube long-form videos, plus full-app blocking with a live elapsed timer overlay during active sessions or scheduled Strict Focus hours.
- **System-Wide App Usage Tracker (`UsageStatsHelper.kt` + `UsageStatsModule.kt`)**: Accurate `UsageEvents`-based foreground duration aggregation with `Productive` / `Neutral` / `Distraction` categorization and daily Focus Score.
- **GATE CS, Coding & CSE Tracker**: Offline-first SQLite database seeded with all 11 official GATE CS subjects, hierarchical topic checklists, confidence ratings, DSA problem log with streak tracking, Mock Test accuracy log, and auto-surfaced Revision Queue.

## Running on Android (Expo Dev Client / EAS CNG)
FocusOS uses **Continuous Native Generation (CNG)** via [withFocusOSNative.js](plugins/withFocusOSNative.js) — all custom Kotlin services, modules, overlay layouts, and `accessibility_service_config.xml` live in `native-android/` and are injected automatically during `expo prebuild` and EAS cloud builds.

```bash
cd FocusOS
npm install

# Option 1: Cloud build (no local Android SDK required)
npx eas-cli init
npx eas-cli build --profile development --platform android

# Option 2: Local build (requires JDK 17 + Android SDK)
npx expo run:android
```

> Note: Native Android services (`AccessibilityService`, `UsageStatsManager`, `ForegroundService`) require a physical Android device or emulator with a Dev Client build — they do not run inside Expo Go.

## Project Structure
```text
FocusOS/
├── App.tsx, app.json, eas.json, index.js, package.json, tsconfig.json, babel.config.js
├── plugins/
│   └── withFocusOSNative.js   # Expo Config Plugin (copies files, patches Manifest/colors/strings/MainApplication)
├── native-android/
│   ├── res/
│   │   ├── drawable/          # Dark-mode native overlay shapes
│   │   ├── layout/            # Full-screen block overlay & Shorts toast pill
│   │   └── xml/
│   │       └── accessibility_service_config.xml
│   └── java/com/focusos/studyapp/
│       ├── FocusOSPackage.kt
│       ├── core/              # TimerState, FocusPreferences, StudySessionReceiver
│       ├── services/          # StudyTimerService, AppBlockerService, UsageStatsHelper
│       └── modules/           # StudyTimerModule, UsageStatsModule, AppBlockerModule
└── src/
    ├── components/            # ActiveStopwatchCard, FocusGoalRing, AppBreakdownBar, WeeklySubjectChart
    ├── context/               # FocusContext.tsx (syncs native timer/blocker/usage + SQLite)
    ├── data/                  # gateSyllabusSeed.ts (11 GATE CS subjects)
    ├── db/                    # database.ts & repositories.ts (expo-sqlite WAL)
    ├── native/                # Typed NativeModules bridges
    ├── screens/               # Dashboard, Usage, GATE, DSA & Mocks, Settings
    ├── theme/                 # Dark-mode color tokens
    ├── types/                 # Shared TypeScript interfaces
    └── utils/                 # Formatting & date helpers
```
