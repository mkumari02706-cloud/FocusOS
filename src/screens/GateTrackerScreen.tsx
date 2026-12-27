import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, ChevronDown, ChevronRight, Circle } from 'lucide-react-native';
import {
  getGateSubjectsWithTopics,
  toggleGateTopic,
  updateTopicConfidence,
} from '@/db/repositories';
import { colors } from '@/theme/colors';
import type { GateSubject, GateTopic } from '@/types/models';

export const GateTrackerScreen: React.FC = () => {
  const [subjects, setSubjects] = useState<GateSubject[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>('os');

  const loadSubjects = useCallback(async () => {
    const data = await getGateSubjectsWithTopics();
    setSubjects(data);
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  const totalTopics = subjects.reduce((sum, s) => sum + s.totalTopics, 0);
  const doneTopics = subjects.reduce((sum, s) => sum + s.completedTopics, 0);
  const overallPct = totalTopics > 0 ? Math.round((doneTopics / totalTopics) * 100) : 0;

  const handleToggleTopic = async (topic: GateTopic) => {
    await toggleGateTopic(topic.id, !topic.isCompleted);
    await loadSubjects();
  };

  const handleCycleConfidence = async (topic: GateTopic) => {
    const next = topic.confidence >= 5 ? 1 : topic.confidence + 1;
    await updateTopicConfidence(topic.id, next);
    await loadSubjects();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>GATE CS Syllabus</Text>
      <Text style={styles.subtitle}>11 Official Subjects • General Aptitude + 10 Core CS</Text>

      <View style={styles.overallCard}>
        <View style={styles.overallRow}>
          <Text style={styles.overallLabel}>Overall Completion</Text>
          <Text style={styles.overallPct}>{overallPct}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${overallPct}%` }]} />
        </View>
        <Text style={styles.overallMeta}>
          {doneTopics} / {totalTopics} topics completed
        </Text>
      </View>

      {subjects.map((subject) => {
        const isOpen = expandedId === subject.id;
        const grouped = groupTopics(subject.topics);

        return (
          <View key={subject.id} style={styles.subjectCard}>
            <Pressable
              style={styles.subjectHeader}
              onPress={() => setExpandedId(isOpen ? null : subject.id)}>
              <View style={[styles.codeBadge, { backgroundColor: `${subject.color}22`, borderColor: subject.color }]}>
                <Text style={[styles.codeText, { color: subject.color }]}>{subject.code}</Text>
              </View>

              <View style={styles.subjectInfo}>
                <Text style={styles.subjectName}>{subject.name}</Text>
                <Text style={styles.subjectMeta}>
                  ~{subject.weightageMarks} marks • {subject.completedTopics}/{subject.totalTopics} topics
                </Text>
                <View style={styles.miniTrack}>
                  <View
                    style={[
                      styles.miniFill,
                      { width: `${subject.completionPct}%`, backgroundColor: subject.color },
                    ]}
                  />
                </View>
              </View>

              <Text style={styles.pctText}>{subject.completionPct}%</Text>
              {isOpen ? (
                <ChevronDown size={18} color={colors.textSecondary} />
              ) : (
                <ChevronRight size={18} color={colors.textSecondary} />
              )}
            </Pressable>

            {isOpen && (
              <View style={styles.topicList}>
                {Object.entries(grouped).map(([groupTitle, groupItems]) => (
                  <View key={groupTitle} style={styles.groupBlock}>
                    <Text style={styles.groupTitle}>{groupTitle}</Text>
                    {groupItems.map((topic) => (
                      <View key={topic.id} style={styles.topicRow}>
                        <Pressable
                          style={styles.topicToggle}
                          onPress={() => handleToggleTopic(topic)}>
                          {topic.isCompleted ? (
                            <CheckCircle2 size={18} color={subject.color} />
                          ) : (
                            <Circle size={18} color={colors.textMuted} />
                          )}
                          <Text
                            style={[
                              styles.topicTitle,
                              topic.isCompleted && styles.topicDone,
                            ]}>
                            {topic.title}
                          </Text>
                        </Pressable>

                        <Pressable
                          style={[
                            styles.confPill,
                            topic.confidence <= 2 && styles.confWeak,
                          ]}
                          onPress={() => handleCycleConfidence(topic)}>
                          <Text
                            style={[
                              styles.confText,
                              topic.confidence <= 2 && { color: colors.warning },
                            ]}>
                            {topic.confidence}/5
                          </Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
};

function groupTopics(topics: GateTopic[]): Record<string, GateTopic[]> {
  return topics.reduce<Record<string, GateTopic[]>>((acc, t) => {
    (acc[t.parentGroup] ??= []).push(t);
    return acc;
  }, {});
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12, paddingBottom: 30 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 12, marginTop: -6 },
  overallCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
  },
  overallRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  overallLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  overallPct: { color: colors.primary, fontSize: 20, fontWeight: '800' },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.surfaceHighlight,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 999 },
  overallMeta: { color: colors.textMuted, fontSize: 11 },
  subjectCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  subjectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  codeBadge: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeText: { fontSize: 12, fontWeight: '800' },
  subjectInfo: { flex: 1, gap: 4 },
  subjectName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  subjectMeta: { color: colors.textMuted, fontSize: 11 },
  miniTrack: {
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.surfaceHighlight,
    overflow: 'hidden',
    marginTop: 2,
  },
  miniFill: { height: '100%', borderRadius: 999 },
  pctText: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  topicList: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    padding: 14,
    gap: 14,
    backgroundColor: colors.surfaceElevated,
  },
  groupBlock: { gap: 8 },
  groupTitle: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 4,
  },
  topicToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  topicTitle: { flex: 1, color: colors.textPrimary, fontSize: 13 },
  topicDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  confPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: colors.border,
  },
  confWeak: {
    backgroundColor: colors.warningDim,
    borderColor: colors.warning,
  },
  confText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
});
