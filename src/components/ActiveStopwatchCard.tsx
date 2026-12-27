import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Pause, Play, Square } from 'lucide-react-native';
import { useFocus } from '@/context/FocusContext';
import { categoryColorMap, colors } from '@/theme/colors';
import type { StudyCategory } from '@/types/models';
import { formatDurationHms } from '@/utils/format';

const CATEGORIES: StudyCategory[] = ['GATE', 'DSA/Coding', 'CSE Subject'];

const DEFAULT_SUBJECTS: Record<StudyCategory, string> = {
  GATE: 'Operating Systems',
  'DSA/Coding': 'Graphs & DP',
  'CSE Subject': 'Computer Networks',
};

export const ActiveStopwatchCard: React.FC = () => {
  const { timerState, liveElapsedMs, startTimer, pauseTimer, resumeTimer, stopTimer, switchTimerCategory } =
    useFocus();

  const [selectedCategory, setSelectedCategory] = useState<StudyCategory>(timerState.category);
  const [subjectInput, setSubjectInput] = useState(
    timerState.subjectLabel || DEFAULT_SUBJECTS.GATE
  );

  const isRunning = timerState.status === 'RUNNING';
  const isPaused = timerState.status === 'PAUSED';
  const isIdle = timerState.status === 'IDLE';
  const activeCat = isIdle ? selectedCategory : timerState.category;
  const accent = categoryColorMap[activeCat];

  const handleCategoryPress = async (cat: StudyCategory) => {
    setSelectedCategory(cat);
    const nextSubject =
      subjectInput.trim() && subjectInput !== DEFAULT_SUBJECTS[selectedCategory]
        ? subjectInput.trim()
        : DEFAULT_SUBJECTS[cat];
    setSubjectInput(nextSubject);
    if (!isIdle) {
      await switchTimerCategory(cat, nextSubject);
    }
  };

  const handlePrimaryAction = async () => {
    if (isIdle) {
      await startTimer(selectedCategory, subjectInput.trim() || DEFAULT_SUBJECTS[selectedCategory]);
    } else if (isRunning) {
      await pauseTimer();
    } else {
      await resumeTimer();
    }
  };

  return (
    <View style={[styles.card, { borderColor: isRunning ? accent : colors.border }]}>
      <View style={styles.topRow}>
        <View style={[styles.statusPill, { backgroundColor: `${accent}22`, borderColor: accent }]}>
          <View style={[styles.liveDot, { backgroundColor: isRunning ? accent : colors.textMuted }]} />
          <Text style={[styles.statusText, { color: accent }]}>
            {isRunning ? 'STOPWATCH RUNNING' : isPaused ? 'PAUSED' : 'READY TO FOCUS'}
          </Text>
        </View>
        <Text style={styles.tagHint}>Foreground Service</Text>
      </View>

      <Text style={styles.clock}>{formatDurationHms(liveElapsedMs)}</Text>

      <View style={styles.categoryRow}>
        {CATEGORIES.map((cat) => {
          const active = activeCat === cat;
          const catColor = categoryColorMap[cat];
          return (
            <Pressable
              key={cat}
              onPress={() => handleCategoryPress(cat)}
              style={[
                styles.catChip,
                active && { backgroundColor: `${catColor}22`, borderColor: catColor },
              ]}>
              <Text style={[styles.catLabel, active && { color: catColor }]}>{cat}</Text>
            </Pressable>
          );
        })}
      </View>

      <TextInput
        value={isIdle ? subjectInput : timerState.subjectLabel}
        onChangeText={setSubjectInput}
        editable={isIdle}
        placeholder="Subject or topic (e.g. Paging, Graphs)"
        placeholderTextColor={colors.textMuted}
        style={styles.input}
      />

      <View style={styles.actions}>
        <Pressable
          onPress={handlePrimaryAction}
          style={[styles.primaryBtn, { backgroundColor: accent }]}>
          {isRunning ? (
            <Pause size={18} color="#04130D" />
          ) : (
            <Play size={18} color="#04130D" fill="#04130D" />
          )}
          <Text style={styles.primaryBtnText}>
            {isRunning ? 'Pause' : isPaused ? 'Resume' : 'Start Session'}
          </Text>
        </Pressable>

        {!isIdle && (
          <Pressable onPress={stopTimer} style={styles.stopBtn}>
            <Square size={16} color={colors.distraction} fill={colors.distraction} />
            <Text style={styles.stopBtnText}>Stop</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  tagHint: {
    color: colors.textMuted,
    fontSize: 11,
  },
  clock: {
    color: colors.textPrimary,
    fontSize: 44,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1.5,
    textAlign: 'center',
    marginVertical: 16,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  catChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  catLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginBottom: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    height: 46,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#04130D',
    fontSize: 14,
    fontWeight: '700',
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.distractionDim,
    borderWidth: 1,
    borderColor: colors.distraction,
  },
  stopBtnText: {
    color: colors.distraction,
    fontSize: 14,
    fontWeight: '700',
  },
});
