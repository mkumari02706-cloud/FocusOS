import React from 'react';
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Eye, Lock } from 'lucide-react-native';
import { AppBreakdownBar } from '@/components/AppBreakdownBar';
import { useFocus } from '@/context/FocusContext';
import { UsageStatsBridge } from '@/native';
import { appCategoryColorMap, colors } from '@/theme/colors';
import type { AppCategory, CategorizedAppUsage } from '@/types/models';
import { formatDurationShort } from '@/utils/format';

const APP_CATEGORIES: AppCategory[] = ['Productive', 'Neutral', 'Distraction'];

export const UsageTrackerScreen: React.FC = () => {
  const {
    usageApps,
    focusScorePct,
    productiveMs,
    neutralMs,
    distractionMs,
    permissions,
    categorizeApp,
    refreshAll,
  } = useFocus();

  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll();
    setRefreshing(false);
  };

  if (!permissions.usageAccess) {
    return (
      <View style={styles.onboardingContainer}>
        <View style={styles.iconCircle}>
          <Lock size={30} color={colors.primary} />
        </View>
        <Text style={styles.onboardingTitle}>Enable App Usage Tracking</Text>
        <Text style={styles.onboardingBody}>
          FocusOS uses Android’s UsageStatsManager to measure how long you spend in each app and compute your daily Focus Score. All usage data stays 100% offline on your phone.
        </Text>

        <View style={styles.stepsCard}>
          <Text style={styles.stepText}>1. Tap “Open Usage Access Settings” below.</Text>
          <Text style={styles.stepText}>2. Find FocusOS in the system app list.</Text>
          <Text style={styles.stepText}>3. Toggle “Permit usage access” ON and return.</Text>
        </View>

        <Pressable
          style={styles.ctaButton}
          onPress={() => UsageStatsBridge.openUsageAccessSettings()}>
          <Eye size={18} color="#04130D" />
          <Text style={styles.ctaText}>Open Usage Access Settings</Text>
        </Pressable>

        <Pressable style={styles.secondaryBtn} onPress={onRefresh}>
          <Text style={styles.secondaryBtnText}>I’ve Enabled It — Refresh</Text>
        </Pressable>
      </View>
    );
  }

  const renderApp = ({ item }: { item: CategorizedAppUsage }) => (
    <View style={styles.appCard}>
      <View style={styles.appRow}>
        {item.iconBase64 ? (
          <Image
            source={{ uri: `data:image/png;base64,${item.iconBase64}` }}
            style={styles.appIcon}
          />
        ) : (
          <View style={[styles.appIcon, styles.iconFallback]}>
            <Text style={styles.iconFallbackText}>{item.appName.slice(0, 1).toUpperCase()}</Text>
          </View>
        )}

        <View style={styles.appMeta}>
          <Text style={styles.appName} numberOfLines={1}>
            {item.appName}
          </Text>
          <Text style={styles.packageName} numberOfLines={1}>
            {item.packageName}
          </Text>
        </View>

        <Text style={styles.duration}>{formatDurationShort(item.totalDurationMs)}</Text>
      </View>

      <View style={styles.pillRow}>
        {APP_CATEGORIES.map((cat) => {
          const active = item.category === cat;
          const tint = appCategoryColorMap[cat];
          return (
            <Pressable
              key={cat}
              onPress={() => categorizeApp(item.packageName, item.appName, cat)}
              style={[
                styles.catPill,
                active && { backgroundColor: `${tint}22`, borderColor: tint },
              ]}>
              <Text style={[styles.catPillText, active && { color: tint, fontWeight: '700' }]}>
                {cat}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.listContent}
      data={usageApps}
      keyExtractor={(item) => item.packageName}
      renderItem={renderApp}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>App Usage</Text>
          <Text style={styles.subtitle}>Tap a tag to recalculate your daily Focus Score</Text>
          <AppBreakdownBar
            focusScorePct={focusScorePct}
            productiveMs={productiveMs}
            neutralMs={neutralMs}
            distractionMs={distractionMs}
          />
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.emptyText}>No foreground app sessions recorded yet today.</Text>
      }
    />
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  listContent: {
    padding: 16,
    gap: 10,
    paddingBottom: 28,
  },
  header: {
    gap: 10,
    marginBottom: 8,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: 4,
  },
  appCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 10,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  appIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
  },
  iconFallback: {
    backgroundColor: colors.surfaceHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconFallbackText: {
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 15,
  },
  appMeta: {
    flex: 1,
  },
  appName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  packageName: {
    color: colors.textMuted,
    fontSize: 11,
  },
  duration: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  catPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
  },
  catPillText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  emptyText: {
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 40,
    fontSize: 13,
  },
  onboardingContainer: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primaryDim,
    borderColor: colors.primary,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  onboardingTitle: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  onboardingBody: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  stepsCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
    marginVertical: 4,
  },
  stepText: {
    color: colors.textPrimary,
    fontSize: 13,
  },
  ctaButton: {
    width: '100%',
    height: 50,
    backgroundColor: colors.primary,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: {
    color: '#04130D',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    paddingVertical: 10,
  },
  secondaryBtnText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
});
