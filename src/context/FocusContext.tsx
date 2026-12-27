import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import {
  AppBlockerBridge,
  StudyTimerBridge,
  UsageStatsBridge,
  computeLiveElapsedMs,
} from '@/native';
import {
  getDailyGoalMinutes,
  getSavedAppCategories,
  getTodayStudyTotalMs,
  getWeeklySubjectBuckets,
  insertStudySessions,
  setAppCategory as saveAppCategoryDb,
  setDailyGoalMinutes as saveDailyGoalDb,
} from '@/db/repositories';
import type {
  AppCategory,
  BlockingConfig,
  CategorizedAppUsage,
  NativeTimerState,
  StudyCategory,
  WeeklySubjectBucket,
} from '@/types/models';

export interface PermissionStatus {
  usageAccess: boolean;
  accessibility: boolean;
  notifications: boolean;
  batteryUnrestricted: boolean;
}

interface FocusContextValue {
  timerState: NativeTimerState;
  liveElapsedMs: number;
  todayCompletedMs: number;
  todayTotalStudyMs: number;
  dailyGoalMinutes: number;
  weeklyBuckets: WeeklySubjectBucket[];
  usageApps: CategorizedAppUsage[];
  focusScorePct: number;
  productiveMs: number;
  neutralMs: number;
  distractionMs: number;
  blockingConfig: BlockingConfig;
  permissions: PermissionStatus;
  startTimer: (category: StudyCategory, subjectLabel: string) => Promise<void>;
  pauseTimer: () => Promise<void>;
  resumeTimer: () => Promise<void>;
  stopTimer: () => Promise<void>;
  switchTimerCategory: (category: StudyCategory, subjectLabel: string) => Promise<void>;
  categorizeApp: (packageName: string, appName: string, category: AppCategory) => Promise<void>;
  updateBlocking: (updates: Partial<Omit<BlockingConfig, 'blockedShortsToday'>>) => Promise<void>;
  setBlockedPackages: (packages: string[]) => Promise<void>;
  updateDailyGoal: (minutes: number) => Promise<void>;
  refreshAll: () => Promise<void>;
}

const DEFAULT_TIMER: NativeTimerState = {
  status: 'IDLE',
  sessionId: '',
  category: 'GATE',
  subjectLabel: 'Operating Systems',
  sessionStartWallMillis: 0,
  segmentStartMillis: 0,
  accumulatedMillis: 0,
  elapsedMillis: 0,
};

const DEFAULT_BLOCKING: BlockingConfig = {
  blockYoutubeShorts: true,
  blockInstagramReels: true,
  strictAppBlockDuringTimer: true,
  scheduleEnabled: false,
  scheduleStartMinutes: 22 * 60,
  scheduleEndMinutes: 6 * 60,
  blockedShortsToday: 0,
  blockedPackages: [],
};

const FocusContext = createContext<FocusContextValue | null>(null);

export const FocusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [timerState, setTimerState] = useState<NativeTimerState>(DEFAULT_TIMER);
  const [liveElapsedMs, setLiveElapsedMs] = useState(0);
  const [todayCompletedMs, setTodayCompletedMs] = useState(0);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(360);
  const [weeklyBuckets, setWeeklyBuckets] = useState<WeeklySubjectBucket[]>([]);
  const [usageApps, setUsageApps] = useState<CategorizedAppUsage[]>([]);
  const [blockingConfig, setBlockingConfig] = useState<BlockingConfig>(DEFAULT_BLOCKING);
  const [permissions, setPermissions] = useState<PermissionStatus>({
    usageAccess: false,
    accessibility: false,
    notifications: false,
    batteryUnrestricted: false,
  });

  const syncCompletedSessions = useCallback(async () => {
    const drained = await StudyTimerBridge.drainCompletedSessions();
    if (drained.length > 0) {
      await insertStudySessions(drained);
    }
    const [todayMs, weekly] = await Promise.all([
      getTodayStudyTotalMs(),
      getWeeklySubjectBuckets(),
    ]);
    setTodayCompletedMs(todayMs);
    setWeeklyBuckets(weekly);
  }, []);

  const refreshUsageAndPermissions = useCallback(async () => {
    const [usageAccess, accessibility, notifications, batteryUnrestricted, config] =
      await Promise.all([
        UsageStatsBridge.hasUsagePermission(),
        AppBlockerBridge.isAccessibilityEnabled(),
        AppBlockerBridge.hasNotificationPermission(),
        AppBlockerBridge.isIgnoringBatteryOptimizations(),
        AppBlockerBridge.getBlockingConfig(),
      ]);

    setPermissions({ usageAccess, accessibility, notifications, batteryUnrestricted });
    setBlockingConfig(config);

    if (usageAccess) {
      const [rawUsage, overrides] = await Promise.all([
        UsageStatsBridge.getDailyUsageStats(true),
        getSavedAppCategories(),
      ]);
      const merged: CategorizedAppUsage[] = rawUsage.map((app) => ({
        ...app,
        category: overrides[app.packageName] ?? app.defaultCategory,
      }));
      setUsageApps(merged);
    } else {
      setUsageApps([]);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    const [nativeState, goal] = await Promise.all([
      StudyTimerBridge.getTimerState(),
      getDailyGoalMinutes(),
    ]);
    setTimerState(nativeState);
    setLiveElapsedMs(computeLiveElapsedMs(nativeState));
    setDailyGoalMinutes(goal);
    await Promise.all([syncCompletedSessions(), refreshUsageAndPermissions()]);
  }, [syncCompletedSessions, refreshUsageAndPermissions]);

  // Initial hydration + native event listeners
  useEffect(() => {
    refreshAll();

    const timerSub = StudyTimerBridge.subscribe((next) => {
      setTimerState(next);
      setLiveElapsedMs(computeLiveElapsedMs(next));
      if (next.status === 'IDLE') {
        syncCompletedSessions();
      }
    });

    const blockerSub = AppBlockerBridge.subscribe((event) => {
      if (event.type === 'SHORT_BLOCKED') {
        setBlockingConfig((prev) => ({ ...prev, blockedShortsToday: event.blockedCountToday }));
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        refreshAll();
      }
    });

    return () => {
      timerSub?.remove();
      blockerSub?.remove();
      appStateSub.remove();
    };
  }, [refreshAll, syncCompletedSessions]);

  // UI-only 1s clock deriving exact elapsed time from native timestamps
  useEffect(() => {
    setLiveElapsedMs(computeLiveElapsedMs(timerState));
    if (timerState.status !== 'RUNNING') return;

    const interval = setInterval(() => {
      setLiveElapsedMs(computeLiveElapsedMs(timerState));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerState]);

  const startTimer = useCallback(async (category: StudyCategory, subjectLabel: string) => {
    await StudyTimerBridge.startTimer(category, subjectLabel);
    const next = await StudyTimerBridge.getTimerState();
    setTimerState(next);
    setLiveElapsedMs(computeLiveElapsedMs(next));
  }, []);

  const pauseTimer = useCallback(async () => {
    await StudyTimerBridge.pauseTimer();
    const next = await StudyTimerBridge.getTimerState();
    setTimerState(next);
    setLiveElapsedMs(computeLiveElapsedMs(next));
  }, []);

  const resumeTimer = useCallback(async () => {
    await StudyTimerBridge.resumeTimer();
    const next = await StudyTimerBridge.getTimerState();
    setTimerState(next);
    setLiveElapsedMs(computeLiveElapsedMs(next));
  }, []);

  const stopTimer = useCallback(async () => {
    await StudyTimerBridge.stopTimer();
    const next = await StudyTimerBridge.getTimerState();
    setTimerState(next);
    setLiveElapsedMs(0);
    await syncCompletedSessions();
  }, [syncCompletedSessions]);

  const switchTimerCategory = useCallback(async (category: StudyCategory, subjectLabel: string) => {
    await StudyTimerBridge.switchCategory(category, subjectLabel);
    const next = await StudyTimerBridge.getTimerState();
    setTimerState(next);
  }, []);

  const categorizeApp = useCallback(
    async (packageName: string, appName: string, category: AppCategory) => {
      await saveAppCategoryDb(packageName, appName, category);
      setUsageApps((prev) =>
        prev.map((app) => (app.packageName === packageName ? { ...app, category } : app))
      );
    },
    []
  );

  const updateBlocking = useCallback(
    async (updates: Partial<Omit<BlockingConfig, 'blockedShortsToday'>>) => {
      const next = await AppBlockerBridge.updateBlockingConfig(updates);
      setBlockingConfig(next);
    },
    []
  );

  const setBlockedPackages = useCallback(async (packages: string[]) => {
    const next = await AppBlockerBridge.setBlockedPackages(packages);
    setBlockingConfig(next);
  }, []);

  const updateDailyGoal = useCallback(async (minutes: number) => {
    await saveDailyGoalDb(minutes);
    setDailyGoalMinutes(minutes);
  }, []);

  const productiveMs = usageApps
    .filter((a) => a.category === 'Productive')
    .reduce((acc, a) => acc + a.totalDurationMs, 0);
  const neutralMs = usageApps
    .filter((a) => a.category === 'Neutral')
    .reduce((acc, a) => acc + a.totalDurationMs, 0);
  const distractionMs = usageApps
    .filter((a) => a.category === 'Distraction')
    .reduce((acc, a) => acc + a.totalDurationMs, 0);
  const totalActiveAppMs = productiveMs + neutralMs + distractionMs;
  const focusScorePct =
    totalActiveAppMs > 0 ? Math.round((productiveMs / totalActiveAppMs) * 100) : 0;

  const todayTotalStudyMs = todayCompletedMs + liveElapsedMs;

  return (
    <FocusContext.Provider
      value={{
        timerState,
        liveElapsedMs,
        todayCompletedMs,
        todayTotalStudyMs,
        dailyGoalMinutes,
        weeklyBuckets,
        usageApps,
        focusScorePct,
        productiveMs,
        neutralMs,
        distractionMs,
        blockingConfig,
        permissions,
        startTimer,
        pauseTimer,
        resumeTimer,
        stopTimer,
        switchTimerCategory,
        categorizeApp,
        updateBlocking,
        setBlockedPackages,
        updateDailyGoal,
        refreshAll,
      }}>
      {children}
    </FocusContext.Provider>
  );
};

export function useFocus(): FocusContextValue {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocus must be used within FocusProvider');
  return ctx;
}
