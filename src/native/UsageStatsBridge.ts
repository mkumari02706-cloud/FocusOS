import { NativeModules, Platform } from 'react-native';
import type { NativeAppUsageEntry } from '@/types/models';

interface UsageStatsNativeInterface {
  hasUsagePermission(): Promise<boolean>;
  openUsageAccessSettings(): Promise<boolean>;
  getDailyUsageStats(includeIcons: boolean): Promise<NativeAppUsageEntry[]>;
  getUsageRange(startTimeMs: number, endTimeMs: number, includeIcons: boolean): Promise<NativeAppUsageEntry[]>;
  getInstalledApps(includeIcons: boolean): Promise<NativeAppUsageEntry[]>;
}

const NativeUsageStats: UsageStatsNativeInterface | undefined =
  Platform.OS === 'android' ? NativeModules.UsageStatsModule : undefined;

export const UsageStatsBridge = {
  isAvailable: Boolean(NativeUsageStats),

  async hasUsagePermission(): Promise<boolean> {
    if (!NativeUsageStats) return false;
    return NativeUsageStats.hasUsagePermission();
  },

  async openUsageAccessSettings(): Promise<boolean> {
    if (!NativeUsageStats) return false;
    return NativeUsageStats.openUsageAccessSettings();
  },

  async getDailyUsageStats(includeIcons: boolean = true): Promise<NativeAppUsageEntry[]> {
    if (!NativeUsageStats) return [];
    return NativeUsageStats.getDailyUsageStats(includeIcons);
  },

  async getUsageRange(
    startTimeMs: number,
    endTimeMs: number,
    includeIcons: boolean = false
  ): Promise<NativeAppUsageEntry[]> {
    if (!NativeUsageStats) return [];
    return NativeUsageStats.getUsageRange(startTimeMs, endTimeMs, includeIcons);
  },

  async getInstalledApps(includeIcons: boolean = false): Promise<NativeAppUsageEntry[]> {
    if (!NativeUsageStats) return [];
    return NativeUsageStats.getInstalledApps(includeIcons);
  },
};
