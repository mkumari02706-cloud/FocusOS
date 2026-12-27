import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '@/theme/colors';
import { formatDurationShort } from '@/utils/format';

interface Props {
  completedMs: number;
  goalMinutes: number;
  size?: number;
}

export const FocusGoalRing: React.FC<Props> = ({ completedMs, goalMinutes, size = 128 }) => {
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const goalMs = Math.max(1, goalMinutes * 60_000);
  const ratio = Math.min(1, completedMs / goalMs);
  const dashOffset = circumference * (1 - ratio);
  const pct = Math.round(ratio * 100);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.surfaceHighlight}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ratio >= 1 ? colors.dsa : colors.primary}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          fill="none"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.center}>
        <Text style={styles.pct}>{pct}%</Text>
        <Text style={styles.sub}>{formatDurationShort(completedMs)}</Text>
        <Text style={styles.goal}>of {formatDurationShort(goalMs)}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
  },
  pct: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  sub: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  goal: {
    color: colors.textMuted,
    fontSize: 10,
  },
});
