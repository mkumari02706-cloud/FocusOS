import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '@/theme/colors';
import type { WeeklySubjectBucket } from '@/types/models';

interface Props {
  buckets: WeeklySubjectBucket[];
}

export const WeeklySubjectChart: React.FC<Props> = ({ buckets }) => {
  const width = 320;
  const height = 150;
  const chartBottom = 124;
  const maxBarHeight = 104;
  const barWidth = 24;
  const gap = (width - barWidth * 7) / 8;

  const maxTotal = Math.max(
    60 * 60_000, // minimum 1h scale
    ...buckets.map((b) => b.totalMs)
  );

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Weekly Subject Breakdown</Text>
        <View style={styles.legend}>
          <LegendDot color={colors.primary} label="GATE" />
          <LegendDot color={colors.dsa} label="DSA" />
          <LegendDot color={colors.cse} label="CSE" />
        </View>
      </View>

      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {buckets.map((bucket, idx) => {
          const x = gap + idx * (barWidth + gap);
          const gateH = (bucket.gateMs / maxTotal) * maxBarHeight;
          const dsaH = (bucket.dsaMs / maxTotal) * maxBarHeight;
          const cseH = (bucket.cseMs / maxTotal) * maxBarHeight;

          const gateY = chartBottom - gateH;
          const dsaY = gateY - dsaH;
          const cseY = dsaY - cseH;

          return (
            <React.Fragment key={bucket.dayKey}>
              <Rect
                x={x}
                y={chartBottom - maxBarHeight}
                width={barWidth}
                height={maxBarHeight}
                rx={6}
                fill={colors.surfaceHighlight}
              />
              {gateH > 0 && (
                <Rect x={x} y={gateY} width={barWidth} height={gateH} rx={4} fill={colors.primary} />
              )}
              {dsaH > 0 && (
                <Rect x={x} y={dsaY} width={barWidth} height={dsaH} rx={4} fill={colors.dsa} />
              )}
              {cseH > 0 && (
                <Rect x={x} y={cseY} width={barWidth} height={cseH} rx={4} fill={colors.cse} />
              )}
              <SvgText
                x={x + barWidth / 2}
                y={142}
                fill={colors.textMuted}
                fontSize={10}
                textAnchor="middle">
                {bucket.dayLabel}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
};

const LegendDot: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <View style={styles.legendItem}>
    <View style={[styles.dot, { backgroundColor: color }]} />
    <Text style={styles.legendLabel}>{label}</Text>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  legend: {
    flexDirection: 'row',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendLabel: {
    color: colors.textSecondary,
    fontSize: 11,
  },
});
