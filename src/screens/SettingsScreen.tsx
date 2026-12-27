import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  CircleAlert,
  Search,
  ShieldBan,
  Square,
  X,
} from 'lucide-react-native';
import { useFocus } from '@/context/FocusContext';
import { AppBlockerBridge, UsageStatsBridge } from '@/native';
import { colors } from '@/theme/colors';
import type { NativeAppUsageEntry } from '@/types/models';
import { formatMinutesToClock } from '@/utils/format';

const GOAL_OPTIONS = [180, 240, 300, 360, 480, 600];

type AppFilter = 'all' | 'selected' | 'distractions';

export const SettingsScreen: React.FC = () => {
  const {
    blockingConfig,
    permissions,
    dailyGoalMinutes,
    updateBlocking,
    setBlockedPackages,
    updateDailyGoal,
  } = useFocus();

  const [pickerVisible, setPickerVisible] = useState(false);
  const [installedApps, setInstalledApps] = useState<NativeAppUsageEntry[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingApps, setSavingApps] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<AppFilter>('all');
  const [draftSelected, setDraftSelected] = useState<Set<string>>(new Set());

  const loadInstalledApps = useCallback(async () => {
    setLoadingApps(true);
    setLoadError(null);
    try {
      const apps = await UsageStatsBridge.getInstalledApps(true);
      setInstalledApps(apps);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load installed apps on this device.'
      );
    } finally {
      setLoadingApps(false);
    }
  }, []);

  const openAppPicker = useCallback(() => {
    setDraftSelected(new Set(blockingConfig.blockedPackages));
    setSearchQuery('');
    setFilterMode('all');
    setPickerVisible(true);
    loadInstalledApps();
  }, [blockingConfig.blockedPackages, loadInstalledApps]);

  const togglePackage = useCallback((packageName: string) => {
    setDraftSelected((prev) => {
      const next = new Set(prev);
      if (next.has(packageName)) {
        next.delete(packageName);
      } else {
        next.add(packageName);
      }
      return next;
    });
  }, []);

  const selectSuggestedDistractions = useCallback(() => {
    setDraftSelected((prev) => {
      const next = new Set(prev);
      for (const app of installedApps) {
        if (app.defaultCategory === 'Distraction') {
          next.add(app.packageName);
        }
      }
      return next;
    });
  }, [installedApps]);

  const clearSelection = useCallback(() => {
    setDraftSelected(new Set());
  }, []);

  const handleSaveBlockedApps = useCallback(async () => {
    setSavingApps(true);
    try {
      await setBlockedPackages(Array.from(draftSelected));
      setPickerVisible(false);
    } catch (err) {
      Alert.alert(
        'Save failed',
        err instanceof Error ? err.message : 'Could not update blocked apps.'
      );
    } finally {
      setSavingApps(false);
    }
  }, [draftSelected, setBlockedPackages]);

  const filteredApps = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return installedApps
      .filter((app) => {
        if (filterMode === 'selected' && !draftSelected.has(app.packageName)) return false;
        if (filterMode === 'distractions' && app.defaultCategory !== 'Distraction') return false;
        if (!query) return true;
        return (
          app.appName.toLowerCase().includes(query) ||
          app.packageName.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const aSelected = draftSelected.has(a.packageName) ? 0 : 1;
        const bSelected = draftSelected.has(b.packageName) ? 0 : 1;
        if (aSelected !== bSelected) return aSelected - bSelected;
        return a.appName.localeCompare(b.appName);
      });
  }, [installedApps, searchQuery, filterMode, draftSelected]);

  const shiftSchedule = (field: 'scheduleStartMinutes' | 'scheduleEndMinutes', delta: number) => {
    const next = (blockingConfig[field] + delta + 1440) % 1440;
    updateBlocking({ [field]: next });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Blocker & Settings</Text>
      <Text style={styles.subtitle}>System-level protection powered by AccessibilityService</Text>

      {/* Required Core Toggles */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Blocking Rules</Text>

        <ToggleRow
          title="Block YouTube Shorts"
          subtitle="Immediately closes Shorts player while allowing long-form lectures"
          value={blockingConfig.blockYoutubeShorts}
          onValueChange={(v) => updateBlocking({ blockYoutubeShorts: v })}
        />

        <ToggleRow
          title="Block Instagram Reels"
          subtitle="Detects Reels viewer containers and triggers back navigation"
          value={blockingConfig.blockInstagramReels}
          onValueChange={(v) => updateBlocking({ blockInstagramReels: v })}
        />

        <ToggleRow
          title="Strict App Block During Timer"
          subtitle="Overlays blocked apps with your live study timer while running"
          value={blockingConfig.strictAppBlockDuringTimer}
          onValueChange={(v) => updateBlocking({ strictAppBlockDuringTimer: v })}
        />

        <View style={styles.divider} />

        <Pressable style={styles.pickerTrigger} onPress={openAppPicker}>
          <View style={styles.pickerIconWrap}>
            <ShieldBan size={18} color={colors.distraction} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleTitle}>Blocked Apps List</Text>
            <Text style={styles.toggleSub}>
              Choose which installed apps are blocked during focus sessions
            </Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{blockingConfig.blockedPackages.length}</Text>
          </View>
          <ChevronRight size={16} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* Scheduled Strict Focus */}
      <View style={styles.card}>
        <ToggleRow
          title="Scheduled Strict Focus Hours"
          subtitle="Block distracting apps automatically during this daily window"
          value={blockingConfig.scheduleEnabled}
          onValueChange={(v) => updateBlocking({ scheduleEnabled: v })}
        />

        <View style={styles.scheduleRow}>
          <TimeStepper
            label="Start"
            value={formatMinutesToClock(blockingConfig.scheduleStartMinutes)}
            onMinus={() => shiftSchedule('scheduleStartMinutes', -30)}
            onPlus={() => shiftSchedule('scheduleStartMinutes', 30)}
          />
          <TimeStepper
            label="End"
            value={formatMinutesToClock(blockingConfig.scheduleEndMinutes)}
            onMinus={() => shiftSchedule('scheduleEndMinutes', -30)}
            onPlus={() => shiftSchedule('scheduleEndMinutes', 30)}
          />
        </View>
      </View>

      {/* Daily Study Goal */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Daily Study Goal</Text>
        <View style={styles.goalRow}>
          {GOAL_OPTIONS.map((min) => {
            const active = dailyGoalMinutes === min;
            return (
              <Pressable
                key={min}
                onPress={() => updateDailyGoal(min)}
                style={[styles.goalChip, active && styles.goalChipActive]}>
                <Text style={[styles.goalText, active && { color: colors.primary }]}>
                  {min / 60}h
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Native Android Permissions Checklist */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Android Permissions</Text>

        <PermissionRow
          label="Accessibility Service"
          desc="Required for Shorts, Reels & app blocking"
          granted={permissions.accessibility}
          onPress={() => AppBlockerBridge.openAccessibilitySettings()}
        />

        <PermissionRow
          label="Usage Access"
          desc="Required for daily app usage & Focus Score"
          granted={permissions.usageAccess}
          onPress={() => UsageStatsBridge.openUsageAccessSettings()}
        />

        <PermissionRow
          label="Notifications"
          desc="Shows persistent stopwatch controls"
          granted={permissions.notifications}
          onPress={() => AppBlockerBridge.openNotificationSettings()}
        />

        <PermissionRow
          label="Unrestricted Battery"
          desc="Prevents OEMs from killing the timer service"
          granted={permissions.batteryUnrestricted}
          onPress={() => AppBlockerBridge.openBatteryOptimizationSettings()}
        />
      </View>

      <Text style={styles.footerNote}>
        Blocked packages active: {blockingConfig.blockedPackages.length} • Shorts blocked today:{' '}
        {blockingConfig.blockedShortsToday}
      </Text>

      <Modal
        visible={pickerVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPickerVisible(false)}>
        <SafeAreaView style={styles.modalContainer} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>Select Blocked Apps</Text>
              <Text style={styles.modalSubtitle}>
                {draftSelected.size} {draftSelected.size === 1 ? 'app' : 'apps'} selected for
                blocking
              </Text>
            </View>
            <Pressable
              style={styles.closeBtn}
              onPress={() => setPickerVisible(false)}
              hitSlop={10}>
              <X size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.searchWrap}>
            <Search size={16} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search app name or package..."
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <X size={16} color={colors.textMuted} />
              </Pressable>
            )}
          </View>

          <View style={styles.filterRow}>
            {(['all', 'selected', 'distractions'] as AppFilter[]).map((mode) => {
              const active = filterMode === mode;
              const label =
                mode === 'all'
                  ? `All (${installedApps.length})`
                  : mode === 'selected'
                  ? `Selected (${draftSelected.size})`
                  : 'Distractions';
              return (
                <Pressable
                  key={mode}
                  onPress={() => setFilterMode(mode)}
                  style={[styles.filterChip, active && styles.filterChipActive]}>
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.quickActionRow}>
            <Pressable onPress={selectSuggestedDistractions} hitSlop={6}>
              <Text style={styles.quickActionText}>Select Distractions</Text>
            </Pressable>
            <Pressable onPress={clearSelection} hitSlop={6}>
              <Text style={[styles.quickActionText, { color: colors.distraction }]}>
                Clear All
              </Text>
            </Pressable>
          </View>

          {loadingApps ? (
            <View style={styles.centerState}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.stateText}>Loading installed apps...</Text>
            </View>
          ) : loadError ? (
            <View style={styles.centerState}>
              <CircleAlert size={28} color={colors.warning} />
              <Text style={styles.stateText}>{loadError}</Text>
              <Pressable style={styles.retryBtn} onPress={loadInstalledApps}>
                <Text style={styles.retryBtnText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              data={filteredApps}
              keyExtractor={(item) => item.packageName}
              contentContainerStyle={styles.appListContent}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const isChecked = draftSelected.has(item.packageName);
                const isDistraction = item.defaultCategory === 'Distraction';
                return (
                  <Pressable
                    style={[styles.appRow, isChecked && styles.appRowSelected]}
                    onPress={() => togglePackage(item.packageName)}>
                    {item.iconBase64 ? (
                      <Image
                        source={{ uri: `data:image/png;base64,${item.iconBase64}` }}
                        style={styles.appIcon}
                      />
                    ) : (
                      <View style={[styles.appIcon, styles.appIconFallback]}>
                        <Text style={styles.appIconLetter}>
                          {item.appName.slice(0, 1).toUpperCase()}
                        </Text>
                      </View>
                    )}

                    <View style={styles.appMeta}>
                      <View style={styles.appNameRow}>
                        <Text style={styles.appName} numberOfLines={1}>
                          {item.appName}
                        </Text>
                        {isDistraction && (
                          <View style={styles.distractionTag}>
                            <Text style={styles.distractionTagText}>Distraction</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.appPkg} numberOfLines={1}>
                        {item.packageName}
                      </Text>
                    </View>

                    {isChecked ? (
                      <CheckSquare size={22} color={colors.primary} />
                    ) : (
                      <Square size={22} color={colors.textMuted} />
                    )}
                  </Pressable>
                );
              }}
              ListEmptyComponent={
                <View style={styles.centerState}>
                  <Text style={styles.stateText}>
                    {UsageStatsBridge.isAvailable
                      ? 'No installed apps match your current filter.'
                      : 'Installed apps require running on an Android device (Expo Dev Client).'}
                  </Text>
                </View>
              }
            />
          )}

          <View style={styles.modalFooter}>
            <Pressable
              style={styles.cancelBtn}
              onPress={() => setPickerVisible(false)}
              disabled={savingApps}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.saveBtn, savingApps && { opacity: 0.65 }]}
              onPress={handleSaveBlockedApps}
              disabled={savingApps}>
              {savingApps ? (
                <ActivityIndicator size="small" color="#04130D" />
              ) : (
                <Text style={styles.saveBtnText}>Save ({draftSelected.size})</Text>
              )}
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </ScrollView>
  );
};

const ToggleRow: React.FC<{
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (val: boolean) => void;
}> = ({ title, subtitle, value, onValueChange }) => (
  <View style={styles.toggleRow}>
    <View style={{ flex: 1, paddingRight: 12 }}>
      <Text style={styles.toggleTitle}>{title}</Text>
      <Text style={styles.toggleSub}>{subtitle}</Text>
    </View>
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: colors.surfaceHighlight, true: colors.primary }}
      thumbColor={colors.textPrimary}
    />
  </View>
);

const TimeStepper: React.FC<{
  label: string;
  value: string;
  onMinus: () => void;
  onPlus: () => void;
}> = ({ label, value, onMinus, onPlus }) => (
  <View style={styles.stepper}>
    <Text style={styles.stepperLabel}>{label}</Text>
    <View style={styles.stepperControls}>
      <Pressable style={styles.stepBtn} onPress={onMinus}>
        <Text style={styles.stepBtnText}>-</Text>
      </Pressable>
      <Text style={styles.stepValue}>{value}</Text>
      <Pressable style={styles.stepBtn} onPress={onPlus}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  </View>
);

const PermissionRow: React.FC<{
  label: string;
  desc: string;
  granted: boolean;
  onPress: () => void;
}> = ({ label, desc, granted, onPress }) => (
  <Pressable style={styles.permRow} onPress={onPress}>
    {granted ? (
      <CheckCircle2 size={18} color={colors.primary} />
    ) : (
      <CircleAlert size={18} color={colors.warning} />
    )}
    <View style={{ flex: 1 }}>
      <Text style={styles.permTitle}>{label}</Text>
      <Text style={styles.permDesc}>{desc}</Text>
    </View>
    <ChevronRight size={16} color={colors.textMuted} />
  </Pressable>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 12, marginTop: -8 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  toggleSub: { color: colors.textMuted, fontSize: 11, marginTop: 2, lineHeight: 16 },
  scheduleRow: { flexDirection: 'row', gap: 10 },
  stepper: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 6,
  },
  stepperLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.surfaceHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  stepValue: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  goalRow: { flexDirection: 'row', gap: 8 },
  goalChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
  },
  goalChipActive: { backgroundColor: colors.primaryDim, borderColor: colors.primary },
  goalText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  permTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  permDesc: { color: colors.textMuted, fontSize: 11 },
  footerNote: { color: colors.textMuted, fontSize: 11, textAlign: 'center', marginTop: 4 },
  divider: { height: 1, backgroundColor: colors.borderSubtle },
  pickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  pickerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.distractionDim,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    backgroundColor: colors.surfaceHighlight,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  countBadgeText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  modalContainer: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  modalTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginTop: 10,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primaryDim,
    borderColor: colors.primary,
  },
  filterText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  filterTextActive: {
    color: colors.primary,
  },
  quickActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  quickActionText: {
    color: colors.dsa,
    fontSize: 12,
    fontWeight: '600',
  },
  appListContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 8,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  appRowSelected: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
  },
  appIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
  },
  appIconFallback: {
    backgroundColor: colors.surfaceHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appIconLetter: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  appMeta: {
    flex: 1,
    gap: 2,
  },
  appNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
  distractionTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
    backgroundColor: colors.distractionDim,
  },
  distractionTagText: {
    color: colors.distraction,
    fontSize: 10,
    fontWeight: '700',
  },
  appPkg: {
    color: colors.textMuted,
    fontSize: 11,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
  },
  stateText: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  retryBtnText: {
    color: '#04130D',
    fontSize: 13,
    fontWeight: '700',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.surface,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1.6,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#04130D',
    fontSize: 14,
    fontWeight: '700',
  },
});
