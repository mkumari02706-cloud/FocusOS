import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ShieldAlert, ShieldCheck, Zap } from 'lucide-react-native';
import { ActiveStopwatchCard } from '@/components/ActiveStopwatchCard';
import { AppBreakdownBar } from '@/components/AppBreakdownBar';
import { FocusGoalRing } from '@/components/FocusGoalRing';
import { WeeklySubjectChart } from '@/components/WeeklySubjectChart';
import { useFocus } from '@/context/FocusContext';
import { AppBlockerBridge, UsageStatsBridge } from '@/native';
import { colors } from '@/theme/colors';
import { formatDurationShort } from '@/utils/format';

export const DashboardScreen: React.FC = () => {
  const {
    todayTotalStudyMs,
    dailyGoalMinutes,
    weeklyBuckets,
    focusScorePct,
    productiveMs,
    neutralMs,
    distractionMs,
    blockingConfig,
    permissions,
    refreshAll,
  } = useFocus();

  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll();
    setRefreshing(false);
  };

  const protectionReady = permissions.accessibility && permissions.usageAccess;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>FocusOS</Text>
          <Text style={styles.subtitle}>GATE CS • DSA • Deep Focus</Text>
        </View>
        <View style={[styles.shieldPill, protectionReady ? styles.shieldOn : styles.shieldOff]}>
          {protectionReady ? (
            <ShieldCheck size={14} color={colors.primary} />
          ) : (
            <ShieldAlert size={14} color={colors.warning} />
          )}
          <Text style={[styles.shieldText, { color: protectionReady ? colors.primary : colors.warning }]}>
            {protectionReady ? 'Protected' : 'Setup Needed'}
          </Text>
        </View>
      </View>

      {(!permissions.accessibility || !permissions.usageAccess) && (
        <View style={styles.alertCard}>
          <Text style={styles.alertTitle}>Enable native Android services</Text>
          <Text style={styles.alertBody}>
            Grant Usage Access and Accessibility so FocusOS can track screen time and auto-block Shorts, Reels, and distracting apps.
          </Text>
          <View style={styles.alertActions}>
            {!permissions.usageAccess && (
              <Pressable
                style={styles.alertBtn}
                onPress={() => UsageStatsBridge.openUsageAccessSettings()}>
                <Text style={styles.alertBtnText}>Usage Access</Text>
              </Pressable>
            )}
            {!permissions.accessibility && (
              <Pressable
                style={styles.alertBtn}
                onPress={() => AppBlockerBridge.openAccessibilitySettings()}>
                <Text style={styles.alertBtnText}>Accessibility</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}

      <ActiveStopwatchCard />

      <View style={styles.summaryRow}>
        <View style={styles.ringCard}>
          <Text style={styles.cardLabel}>Daily Study Goal</Text>
          <FocusGoalRing completedMs={todayTotalStudyMs} goalMinutes={dailyGoalMinutes} size={118} />
        </View>

        <View style={styles.statsColumn}>
          <View style={styles.miniStat}>
            <Text style={styles.miniLabel}>Focus Score</Text>
            <Text style={[styles.miniValue, { color: colors.primary }]}>{focusScorePct}%</Text>
            <Text style={styles.miniHint}>Productive / Total Active</Text>
          </View>

          <View style={styles.miniStat}>
            <View style={styles.miniHeaderRow}>
              <Zap size={13} color={colors.warning} />
              <Text style={styles.miniLabel}>Shorts Blocked</Text>
            </View>
            <Text style={styles.miniValue}>{blockingConfig.blockedShortsToday}</Text>
            <Text style={styles.miniHint}>
              Total screen {formatDurationShort(productiveMs + neutralMs + distractionMs)}
            </Text>
          </View>
        </View>
      </View>

      <AppBreakdownBar
        focusScorePct={focusScorePct}
        productiveMs={productiveMs}
        neutralMs={neutralMs}
        distractionMs={distractionMs}
      />

      <WeeklySubjectChart buckets={weeklyBuckets} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  brand: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  shieldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  shieldOn: {
    backgroundColor: colors.primaryDim,
    borderColor: colors.primary,
  },
  shieldOff: {
    backgroundColor: colors.warningDim,
    borderColor: colors.warning,
  },
  shieldText: {
    fontSize: 11,
    fontWeight: '700',
  },
  alertCard: {
    backgroundColor: colors.warningDim,
    borderColor: colors.warning,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  alertTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  alertBody: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  alertActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  alertBtn: {
    backgroundColor: colors.warning,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  alertBtnText: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  ringCard: {
    flex: 1.05,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  statsColumn: {
    flex: 1,
    gap: 12,
  },
  miniStat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    justifyContent: 'center',
  },
  miniHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  miniLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  miniValue: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    marginTop: 4,
  },
  miniHint: {
    color: colors.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
});
