import { NativeEventEmitter, NativeModules, Platform, type EmitterSubscription } from 'react-native';
import type { CompletedStudySession, NativeTimerState, StudyCategory } from '@/types/models';

interface StudyTimerNativeInterface {
  startTimer(category: string, subjectLabel: string): Promise<boolean>;
  pauseTimer(): Promise<boolean>;
  resumeTimer(): Promise<boolean>;
  stopTimer(): Promise<boolean>;
  switchCategory(category: string | null, subjectLabel: string | null): Promise<boolean>;
  getTimerState(): Promise<NativeTimerState>;
  drainCompletedSessions(): Promise<CompletedStudySession[]>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

const NativeStudyTimer: StudyTimerNativeInterface | undefined =
  Platform.OS === 'android' ? NativeModules.StudyTimerModule : undefined;

const emitter = NativeStudyTimer ? new NativeEventEmitter(NativeStudyTimer) : null;

export const EVENT_TIMER_STATE_CHANGED = 'onTimerStateChanged';

const EMPTY_TIMER_STATE: NativeTimerState = {
  status: 'IDLE',
  sessionId: '',
  category: 'GATE',
  subjectLabel: 'Operating Systems',
  sessionStartWallMillis: 0,
  segmentStartMillis: 0,
  accumulatedMillis: 0,
  elapsedMillis: 0,
};

/**
 * Pure helper to compute exact elapsed time in JS using the native timestamps.
 * Avoids drift even when the app returns from background or screen lock.
 */
export function computeLiveElapsedMs(state: NativeTimerState, nowMs: number = Date.now()): number {
  if (state.status === 'IDLE') return 0;
  if (state.status === 'PAUSED') return Math.max(0, state.accumulatedMillis);
  return Math.max(0, state.accumulatedMillis + Math.max(0, nowMs - state.segmentStartMillis));
}

export const StudyTimerBridge = {
  isAvailable: Boolean(NativeStudyTimer),

  async startTimer(category: StudyCategory, subjectLabel: string): Promise<boolean> {
    if (!NativeStudyTimer) return false;
    return NativeStudyTimer.startTimer(category, subjectLabel);
  },

  async pauseTimer(): Promise<boolean> {
    if (!NativeStudyTimer) return false;
    return NativeStudyTimer.pauseTimer();
  },

  async resumeTimer(): Promise<boolean> {
    if (!NativeStudyTimer) return false;
    return NativeStudyTimer.resumeTimer();
  },

  async stopTimer(): Promise<boolean> {
    if (!NativeStudyTimer) return false;
    return NativeStudyTimer.stopTimer();
  },

  async switchCategory(category: StudyCategory | null, subjectLabel: string | null): Promise<boolean> {
    if (!NativeStudyTimer) return false;
    return NativeStudyTimer.switchCategory(category, subjectLabel);
  },

  async getTimerState(): Promise<NativeTimerState> {
    if (!NativeStudyTimer) return EMPTY_TIMER_STATE;
    return NativeStudyTimer.getTimerState();
  },

  async drainCompletedSessions(): Promise<CompletedStudySession[]> {
    if (!NativeStudyTimer) return [];
    return NativeStudyTimer.drainCompletedSessions();
  },

  subscribe(listener: (state: NativeTimerState) => void): EmitterSubscription | null {
    if (!emitter) return null;
    return emitter.addListener(EVENT_TIMER_STATE_CHANGED, listener);
  },
};
