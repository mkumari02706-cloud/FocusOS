import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, Flame, Plus, RotateCcw } from 'lucide-react-native';
import {
  addDsaProblem,
  addMockTest,
  getDsaStreakDays,
  getMockTests,
  getRecentDsaProblems,
  getRevisionQueue,
  markTopicRevised,
} from '@/db/repositories';
import { colors } from '@/theme/colors';
import type {
  DsaProblemLog,
  MockTestLog,
  ProblemDifficulty,
  RevisionQueueItem,
} from '@/types/models';

const DIFFICULTIES: ProblemDifficulty[] = ['Easy', 'Medium', 'Hard'];

export const DsaAndMocksScreen: React.FC = () => {
  const [problems, setProblems] = useState<DsaProblemLog[]>([]);
  const [streak, setStreak] = useState(0);
  const [mocks, setMocks] = useState<MockTestLog[]>([]);
  const [queue, setQueue] = useState<RevisionQueueItem[]>([]);

  // DSA form
  const [probTitle, setProbTitle] = useState('');
  const [probTopic, setProbTopic] = useState('Graphs');
  const [probPlatform, setProbPlatform] = useState('LeetCode');
  const [probTime, setProbTime] = useState('25');
  const [difficulty, setDifficulty] = useState<ProblemDifficulty>('Medium');

  // Mock form
  const [mockTitle, setMockTitle] = useState('');
  const [mockScore, setMockScore] = useState('');
  const [mockMax, setMockMax] = useState('100');
  const [mockAttempted, setMockAttempted] = useState('');
  const [mockCorrect, setMockCorrect] = useState('');
  const [mockWeak, setMockWeak] = useState('');

  const loadAll = useCallback(async () => {
    const [p, s, m, q] = await Promise.all([
      getRecentDsaProblems(15),
      getDsaStreakDays(),
      getMockTests(10),
      getRevisionQueue(),
    ]);
    setProblems(p);
    setStreak(s);
    setMocks(m);
    setQueue(q);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleLogProblem = async () => {
    if (!probTitle.trim()) {
      Alert.alert('Missing title', 'Enter the problem name before logging.');
      return;
    }
    await addDsaProblem({
      title: probTitle,
      topic: probTopic || 'General',
      difficulty,
      platform: probPlatform || 'LeetCode',
      timeSpentMin: Math.max(1, Number(probTime) || 20),
    });
    setProbTitle('');
    await loadAll();
  };

  const handleLogMock = async () => {
    if (!mockTitle.trim()) {
      Alert.alert('Missing title', 'Enter the mock test name.');
      return;
    }
    await addMockTest({
      title: mockTitle,
      subjectScope: 'GATE CS',
      score: Number(mockScore) || 0,
      maxScore: Math.max(1, Number(mockMax) || 100),
      attempted: Math.max(0, Number(mockAttempted) || 0),
      correct: Math.max(0, Number(mockCorrect) || 0),
      weakTopics: mockWeak
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    });
    setMockTitle('');
    setMockScore('');
    setMockAttempted('');
    setMockCorrect('');
    setMockWeak('');
    await loadAll();
  };

  const handleMarkRevised = async (item: RevisionQueueItem) => {
    if (item.source === 'GATE') {
      await markTopicRevised(item.id);
      await loadAll();
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>DSA & Mock Tests</Text>
          <Text style={styles.subtitle}>Daily problem log, accuracy & revision queue</Text>
        </View>
        <View style={styles.streakBadge}>
          <Flame size={15} color={colors.warning} />
          <Text style={styles.streakText}>{streak}d streak</Text>
        </View>
      </View>

      {/* Auto-Surfaced Revision Queue */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <RotateCcw size={16} color={colors.warning} />
          <Text style={styles.cardTitle}>Revision Queue ({queue.length})</Text>
        </View>
        {queue.length === 0 ? (
          <Text style={styles.emptyText}>
            No weak or overdue topics right now. Complete GATE topics or flag weak areas in mocks.
          </Text>
        ) : (
          queue.slice(0, 6).map((item) => (
            <View key={item.id} style={styles.queueRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.queueTopic}>{item.topicTitle}</Text>
                <Text style={styles.queueReason}>
                  {item.subjectName} • {item.reason}
                </Text>
              </View>
              {item.source === 'GATE' && (
                <Pressable style={styles.reviseBtn} onPress={() => handleMarkRevised(item)}>
                  <Check size={14} color={colors.primary} />
                  <Text style={styles.reviseBtnText}>Revised</Text>
                </Pressable>
              )}
            </View>
          ))
        )}
      </View>

      {/* Log DSA Problem */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Log Coding / DSA Problem</Text>
        <TextInput
          style={styles.input}
          value={probTitle}
          onChangeText={setProbTitle}
          placeholder="Problem name (e.g. Course Schedule II)"
          placeholderTextColor={colors.textMuted}
        />
        <View style={styles.rowInputs}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={probTopic}
            onChangeText={setProbTopic}
            placeholder="Topic"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={probPlatform}
            onChangeText={setProbPlatform}
            placeholder="Platform"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={[styles.input, { width: 68 }]}
            value={probTime}
            onChangeText={setProbTime}
            keyboardType="numeric"
            placeholder="Min"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.diffRow}>
          {DIFFICULTIES.map((d) => {
            const active = difficulty === d;
            const tint =
              d === 'Easy' ? colors.primary : d === 'Medium' ? colors.warning : colors.distraction;
            return (
              <Pressable
                key={d}
                onPress={() => setDifficulty(d)}
                style={[styles.diffPill, active && { backgroundColor: `${tint}22`, borderColor: tint }]}>
                <Text style={[styles.diffText, active && { color: tint }]}>{d}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable style={styles.primaryBtn} onPress={handleLogProblem}>
          <Plus size={16} color="#04130D" />
          <Text style={styles.primaryBtnText}>Log Solved Problem</Text>
        </Pressable>

        {problems.slice(0, 5).map((p) => (
          <View key={p.id} style={styles.logRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.logTitle}>{p.title}</Text>
              <Text style={styles.logMeta}>
                {p.topic} • {p.platform} • {p.timeSpentMin}m
              </Text>
            </View>
            <Text
              style={[
                styles.logBadge,
                {
                  color:
                    p.difficulty === 'Easy'
                      ? colors.primary
                      : p.difficulty === 'Medium'
                      ? colors.warning
                      : colors.distraction,
                },
              ]}>
              {p.difficulty}
            </Text>
          </View>
        ))}
      </View>

      {/* Log Mock Test */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Log GATE Mock Test</Text>
        <TextInput
          style={styles.input}
          value={mockTitle}
          onChangeText={setMockTitle}
          placeholder="Mock name (e.g. Full Length Test #4)"
          placeholderTextColor={colors.textMuted}
        />
        <View style={styles.rowInputs}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={mockScore}
            onChangeText={setMockScore}
            keyboardType="decimal-pad"
            placeholder="Score"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={mockMax}
            onChangeText={setMockMax}
            keyboardType="numeric"
            placeholder="Max"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={mockAttempted}
            onChangeText={setMockAttempted}
            keyboardType="numeric"
            placeholder="Attempted"
            placeholderTextColor={colors.textMuted}
          />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={mockCorrect}
            onChangeText={setMockCorrect}
            keyboardType="numeric"
            placeholder="Correct"
            placeholderTextColor={colors.textMuted}
          />
        </View>
        <TextInput
          style={styles.input}
          value={mockWeak}
          onChangeText={setMockWeak}
          placeholder="Weak topics (comma separated, e.g. B+ Trees, Pipelining)"
          placeholderTextColor={colors.textMuted}
        />
        <Pressable style={[styles.primaryBtn, { backgroundColor: colors.dsa }]} onPress={handleLogMock}>
          <Plus size={16} color="#04130D" />
          <Text style={styles.primaryBtnText}>Save Mock Score</Text>
        </Pressable>

        {mocks.slice(0, 4).map((m) => (
          <View key={m.id} style={styles.logRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.logTitle}>{m.title}</Text>
              <Text style={styles.logMeta}>
                {m.score}/{m.maxScore} marks • Accuracy {m.accuracyPct}%
              </Text>
            </View>
            <Text style={[styles.logBadge, { color: colors.dsa }]}>{m.accuracyPct}%</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14, paddingBottom: 30 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.warningDim,
    borderColor: colors.warning,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  streakText: { color: colors.warning, fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  emptyText: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 12,
    padding: 10,
  },
  queueTopic: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  queueReason: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  reviseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.primaryDim,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  reviseBtnText: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  rowInputs: { flexDirection: 'row', gap: 8 },
  diffRow: { flexDirection: 'row', gap: 8 },
  diffPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
  },
  diffText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  primaryBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: { color: '#04130D', fontSize: 13, fontWeight: '700' },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 10,
  },
  logTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  logMeta: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  logBadge: { fontSize: 12, fontWeight: '700' },
});
