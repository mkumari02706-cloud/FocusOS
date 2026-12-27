import { NativeEventEmitter, NativeModules, Platform, type EmitterSubscription } from 'react-native';
import type { BlockingConfig } from '@/types/models';

export interface BlockerActionEvent {
  type: 'SHORT_BLOCKED';
  blockedCountToday: number;
}

interface AppBlockerNativeInterface {
  isAccessibilityEnabled(): Promise<boolean>;
  openAccessibilitySettings(): Promise<boolean>;
  hasOverlayPermission(): Promise<boolean>;
  openOverlaySettings(): Promise<boolean>;
  hasNotificationPermission(): Promise<boolean>;
  openNotificationSettings(): Promise<boolean>;
  isIgnoringBatteryOptimizations(): Promise<boolean>;
  openBatteryOptimizationSettings(): Promise<boolean>;
  getBlockingConfig(): Promise<BlockingConfig>;
  updateBlockingConfig(updates: Partial<Omit<BlockingConfig, 'blockedShortsToday'>>): Promise<BlockingConfig>;
  setBlockedPackages(packages: string[]): Promise<BlockingConfig>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

const NativeAppBlocker: AppBlockerNativeInterface | undefined =
  Platform.OS === 'android' ? NativeModules.AppBlockerModule : undefined;

const emitter = NativeAppBlocker ? new NativeEventEmitter(NativeAppBlocker) : null;

export const EVENT_BLOCKER_ACTION = 'onBlockerAction';

const DEFAULT_BLOCKING_CONFIG: BlockingConfig = {
  blockYoutubeShorts: true,
  blockInstagramReels: true,
  strictAppBlockDuringTimer: true,
  scheduleEnabled: false,
  scheduleStartMinutes: 22 * 60,
  scheduleEndMinutes: 6 * 60,
  blockedShortsToday: 0,
  blockedPackages: [
    'com.instagram.android',
    'com.zhiliaoapp.musically',
    'com.snapchat.android',
    'com.reddit.frontpage',
    'com.twitter.android',
    'com.pubg.imobile',
    'com.netflix.mediaclient',
  ],
};

export const AppBlockerBridge = {
  isAvailable: Boolean(NativeAppBlocker),

  async isAccessibilityEnabled(): Promise<boolean> {
    if (!NativeAppBlocker) return false;
    return NativeAppBlocker.isAccessibilityEnabled();
  },

  async openAccessibilitySettings(): Promise<boolean> {
    if (!NativeAppBlocker) return false;
    return NativeAppBlocker.openAccessibilitySettings();
  },

  async hasOverlayPermission(): Promise<boolean> {
    if (!NativeAppBlocker) return false;
    return NativeAppBlocker.hasOverlayPermission();
  },

  async openOverlaySettings(): Promise<boolean> {
    if (!NativeAppBlocker) return false;
    return NativeAppBlocker.openOverlaySettings();
  },

  async hasNotificationPermission(): Promise<boolean> {
    if (!NativeAppBlocker) return false;
    return NativeAppBlocker.hasNotificationPermission();
  },

  async openNotificationSettings(): Promise<boolean> {
    if (!NativeAppBlocker) return false;
    return NativeAppBlocker.openNotificationSettings();
  },

  async isIgnoringBatteryOptimizations(): Promise<boolean> {
    if (!NativeAppBlocker) return false;
    return NativeAppBlocker.isIgnoringBatteryOptimizations();
  },

  async openBatteryOptimizationSettings(): Promise<boolean> {
    if (!NativeAppBlocker) return false;
    return NativeAppBlocker.openBatteryOptimizationSettings();
  },

  async getBlockingConfig(): Promise<BlockingConfig> {
    if (!NativeAppBlocker) return DEFAULT_BLOCKING_CONFIG;
    return NativeAppBlocker.getBlockingConfig();
  },

  async updateBlockingConfig(
    updates: Partial<Omit<BlockingConfig, 'blockedShortsToday'>>
  ): Promise<BlockingConfig> {
    if (!NativeAppBlocker) {
      return { ...DEFAULT_BLOCKING_CONFIG, ...updates };
    }
    return NativeAppBlocker.updateBlockingConfig(updates);
  },

  async setBlockedPackages(packages: string[]): Promise<BlockingConfig> {
    if (!NativeAppBlocker) {
      return { ...DEFAULT_BLOCKING_CONFIG, blockedPackages: packages };
    }
    return NativeAppBlocker.setBlockedPackages(packages);
  },

  subscribe(listener: (event: BlockerActionEvent) => void): EmitterSubscription | null {
    if (!emitter) return null;
    return emitter.addListener(EVENT_BLOCKER_ACTION, listener);
  },
};
