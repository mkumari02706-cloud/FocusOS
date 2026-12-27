import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme/colors';
import { formatDurationShort } from '@/utils/format';

interface Props {
  focusScorePct: number;
  productiveMs: number;
  neutralMs: number;
  distractionMs: number;
}

export const AppBreakdownBar: React.FC<Props> = ({
  focusScorePct,
  productiveMs,
  neutralMs,
  distractionMs,
}) => {
  const total = productiveMs + neutralMs + distractionMs;
  const prodPct = total > 0 ? (productiveMs / total) * 100 : 0;
  const neutPct = total > 0 ? (neutralMs / total) * 100 : 0;
  const distPct = total > 0 ? (distractionMs / total) * 100 : 0;

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.title}>Today’s App Balance</Text>
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreText}>Focus {focusScorePct}%</Text>
        </View>
      </View>

      <View style={styles.track}>
        {total === 0 ? (
          <View style={[styles.segment, { flex: 1, backgroundColor: colors.surfaceHighlight }]} />
        ) : (
          <>
            {prodPct > 0 && (
              <View style={[styles.segment, { flex: prodPct, backgroundColor: colors.productive }]} />
            )}
            {neutPct > 0 && (
              <View style={[styles.segment, { flex: neutPct, backgroundColor: colors.neutral }]} />
            )}
            {distPct > 0 && (
              <View style={[styles.segment, { flex: distPct, backgroundColor: colors.distraction }]} />
            )}
          </>
        )}
      </View>

      <View style={styles.metrics}>
        <Metric label="Productive" value={formatDurationShort(productiveMs)} color={colors.productive} />
        <Metric label="Neutral" value={formatDurationShort(neutralMs)} color={colors.neutral} />
        <Metric label="Distraction" value={formatDurationShort(distractionMs)} color={colors.distraction} />
      </View>
    </View>
  );
};

const Metric: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <View style={styles.metricItem}>
    <View style={styles.metricLabelRow}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
    <Text style={styles.metricValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  scoreBadge: {
    backgroundColor: colors.primaryDim,
    borderColor: colors.primary,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  scoreText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  track: {
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: colors.surfaceHighlight,
  },
  segment: {
    height: '100%',
  },
  metrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  metricItem: {
    gap: 2,
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  metricLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  metricValue: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
