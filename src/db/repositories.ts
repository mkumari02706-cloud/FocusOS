import { getDatabase } from '@/db/database';
import type {
  AppCategory,
  CompletedStudySession,
  DsaProblemLog,
  GateSubject,
  GateTopic,
  MockTestLog,
  ProblemDifficulty,
  RevisionQueueItem,
  StudyCategory,
  WeeklySubjectBucket,
} from '@/types/models';
import { getRecentDayLabels, toDayKey } from '@/utils/format';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/* -------------------------------------------------------------------------- */
/* Study Sessions                                                             */
/* -------------------------------------------------------------------------- */

export async function insertStudySessions(sessions: CompletedStudySession[]): Promise<void> {
  if (sessions.length === 0) return;
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (const s of sessions) {
      await db.runAsync(
        `INSERT OR IGNORE INTO study_sessions
         (id, category, subject_label, started_at, ended_at, duration_ms, day_key)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        s.id,
        s.category,
        s.subjectLabel,
        Math.round(s.startedAt),
        Math.round(s.endedAt),
        Math.round(s.durationMs),
        toDayKey(s.startedAt)
      );
    }
  });
}

export async function getTodayStudyTotalMs(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(duration_ms) as total FROM study_sessions WHERE day_key = ?',
    toDayKey()
  );
  return row?.total ?? 0;
}

export async function getWeeklySubjectBuckets(): Promise<WeeklySubjectBucket[]> {
  const db = await getDatabase();
  const days = getRecentDayLabels(7);
  const firstDayKey = days[0].dayKey;

  const rows = await db.getAllAsync<{
    day_key: string;
    category: StudyCategory;
    total_ms: number;
  }>(
    `SELECT day_key, category, SUM(duration_ms) as total_ms
     FROM study_sessions
     WHERE day_key >= ?
     GROUP BY day_key, category`,
    firstDayKey
  );

  const map = new Map<string, WeeklySubjectBucket>();
  for (const d of days) {
    map.set(d.dayKey, {
      dayKey: d.dayKey,
      dayLabel: d.dayLabel,
      gateMs: 0,
      dsaMs: 0,
      cseMs: 0,
      totalMs: 0,
    });
  }

  for (const row of rows) {
    const bucket = map.get(row.day_key);
    if (!bucket) continue;
    if (row.category === 'GATE') bucket.gateMs += row.total_ms;
    else if (row.category === 'DSA/Coding') bucket.dsaMs += row.total_ms;
    else bucket.cseMs += row.total_ms;
    bucket.totalMs += row.total_ms;
  }

  return Array.from(map.values());
}

/* -------------------------------------------------------------------------- */
/* App Categorization                                                         */
/* -------------------------------------------------------------------------- */

export async function getSavedAppCategories(): Promise<Record<string, AppCategory>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ package_name: string; category: AppCategory }>(
    'SELECT package_name, category FROM app_categories'
  );
  const out: Record<string, AppCategory> = {};
  for (const r of rows) {
    out[r.package_name] = r.category;
  }
  return out;
}

export async function setAppCategory(
  packageName: string,
  appName: string,
  category: AppCategory
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO app_categories (package_name, app_name, category, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(package_name) DO UPDATE SET
       app_name = excluded.app_name,
       category = excluded.category,
       updated_at = excluded.updated_at`,
    packageName,
    appName,
    category,
    Date.now()
  );
}

/* -------------------------------------------------------------------------- */
/* GATE CS Subjects & Topic Checklists                                        */
/* -------------------------------------------------------------------------- */

export async function getGateSubjectsWithTopics(): Promise<GateSubject[]> {
  const db = await getDatabase();
  const subjects = await db.getAllAsync<{
    id: string;
    code: string;
    name: string;
    weightage_marks: number;
    color: string;
  }>('SELECT id, code, name, weightage_marks, color FROM gate_subjects ORDER BY sort_order ASC');

  const topics = await db.getAllAsync<{
    id: string;
    subject_id: string;
    parent_group: string;
    title: string;
    is_completed: number;
    confidence: number;
    last_revised_at: number | null;
  }>(
    `SELECT id, subject_id, parent_group, title, is_completed, confidence, last_revised_at
     FROM gate_topics
     ORDER BY sort_order ASC`
  );

  const topicsBySubject = new Map<string, GateTopic[]>();
  for (const t of topics) {
    const list = topicsBySubject.get(t.subject_id) ?? [];
    list.push({
      id: t.id,
      subjectId: t.subject_id,
      parentGroup: t.parent_group,
      title: t.title,
      isCompleted: t.is_completed === 1,
      confidence: t.confidence,
      lastRevisedAt: t.last_revised_at,
    });
    topicsBySubject.set(t.subject_id, list);
  }

  return subjects.map((s) => {
    const subTopics = topicsBySubject.get(s.id) ?? [];
    const totalTopics = subTopics.length;
    const completedTopics = subTopics.filter((t) => t.isCompleted).length;
    return {
      id: s.id,
      code: s.code,
      name: s.name,
      weightageMarks: s.weightage_marks,
      color: s.color,
      totalTopics,
      completedTopics,
      completionPct: totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0,
      topics: subTopics,
    };
  });
}

export async function toggleGateTopic(topicId: string, completed: boolean): Promise<void> {
  const db = await getDatabase();
  const now = completed ? Date.now() : null;
  await db.runAsync(
    `UPDATE gate_topics
     SET is_completed = ?,
         last_revised_at = COALESCE(?, last_revised_at)
     WHERE id = ?`,
    completed ? 1 : 0,
    now,
    topicId
  );
}

export async function updateTopicConfidence(topicId: string, confidence: number): Promise<void> {
  const db = await getDatabase();
  const clamped = Math.max(1, Math.min(5, Math.round(confidence)));
  await db.runAsync(
    'UPDATE gate_topics SET confidence = ?, last_revised_at = ? WHERE id = ?',
    clamped,
    Date.now(),
    topicId
  );
}

export async function markTopicRevised(topicId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE gate_topics
     SET last_revised_at = ?,
         confidence = MIN(5, confidence + 1)
     WHERE id = ?`,
    Date.now(),
    topicId
  );
}

/* -------------------------------------------------------------------------- */
/* Coding & DSA Tracker                                                       */
/* -------------------------------------------------------------------------- */

export async function addDsaProblem(entry: {
  title: string;
  topic: string;
  difficulty: ProblemDifficulty;
  platform: string;
  timeSpentMin: number;
}): Promise<DsaProblemLog> {
  const db = await getDatabase();
  const now = Date.now();
  const id = `dsa_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const dayKey = toDayKey(now);

  await db.runAsync(
    `INSERT INTO dsa_problems (id, title, topic, difficulty, platform, time_spent_min, solved_at, day_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    entry.title.trim(),
    entry.topic.trim(),
    entry.difficulty,
    entry.platform.trim(),
    entry.timeSpentMin,
    now,
    dayKey
  );

  return {
    id,
    title: entry.title.trim(),
    topic: entry.topic.trim(),
    difficulty: entry.difficulty,
    platform: entry.platform.trim(),
    timeSpentMin: entry.timeSpentMin,
    solvedAt: now,
    dayKey,
  };
}

export async function getRecentDsaProblems(limit: number = 30): Promise<DsaProblemLog[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    title: string;
    topic: string;
    difficulty: ProblemDifficulty;
    platform: string;
    time_spent_min: number;
    solved_at: number;
    day_key: string;
  }>(
    `SELECT id, title, topic, difficulty, platform, time_spent_min, solved_at, day_key
     FROM dsa_problems
     ORDER BY solved_at DESC
     LIMIT ?`,
    limit
  );

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    topic: r.topic,
    difficulty: r.difficulty,
    platform: r.platform,
    timeSpentMin: r.time_spent_min,
    solvedAt: r.solved_at,
    dayKey: r.day_key,
  }));
}

export async function getDsaStreakDays(): Promise<number> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ day_key: string }>(
    'SELECT DISTINCT day_key FROM dsa_problems ORDER BY day_key DESC LIMIT 365'
  );
  if (rows.length === 0) return 0;

  const solvedSet = new Set(rows.map((r) => r.day_key));
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  // If nothing solved today yet, allow streak anchored to yesterday
  if (!solvedSet.has(toDayKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (solvedSet.has(toDayKey(cursor.getTime()))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/* -------------------------------------------------------------------------- */
/* Mock Tests & Auto-Surfaced Revision Queue                                  */
/* -------------------------------------------------------------------------- */

export async function addMockTest(entry: {
  title: string;
  subjectScope: string;
  score: number;
  maxScore: number;
  attempted: number;
  correct: number;
  weakTopics: string[];
}): Promise<MockTestLog> {
  const db = await getDatabase();
  const now = Date.now();
  const id = `mock_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const accuracyPct =
    entry.attempted > 0 ? Math.round((entry.correct / entry.attempted) * 1000) / 10 : 0;

  await db.runAsync(
    `INSERT INTO mock_tests
     (id, title, subject_scope, score, max_score, attempted, correct, accuracy_pct, weak_topics_json, taken_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    entry.title.trim(),
    entry.subjectScope.trim(),
    entry.score,
    entry.maxScore,
    entry.attempted,
    entry.correct,
    accuracyPct,
    JSON.stringify(entry.weakTopics),
    now
  );

  return {
    id,
    title: entry.title.trim(),
    subjectScope: entry.subjectScope.trim(),
    score: entry.score,
    maxScore: entry.maxScore,
    attempted: entry.attempted,
    correct: entry.correct,
    accuracyPct,
    weakTopics: entry.weakTopics,
    takenAt: now,
  };
}

export async function getMockTests(limit: number = 20): Promise<MockTestLog[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    title: string;
    subject_scope: string;
    score: number;
    max_score: number;
    attempted: number;
    correct: number;
    accuracy_pct: number;
    weak_topics_json: string;
    taken_at: number;
  }>('SELECT * FROM mock_tests ORDER BY taken_at DESC LIMIT ?', limit);

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    subjectScope: r.subject_scope,
    score: r.score,
    maxScore: r.max_score,
    attempted: r.attempted,
    correct: r.correct,
    accuracyPct: r.accuracy_pct,
    weakTopics: safeParseStringArray(r.weak_topics_json),
    takenAt: r.taken_at,
  }));
}

/**
 * Auto-surfaces topics that need revision based on:
 * 1. Low-confidence completed GATE topics (confidence <= 2)
 * 2. Overdue completed GATE topics (not revised in 7+ days)
 * 3. Weak topics flagged inside recent mock tests
 */
export async function getRevisionQueue(): Promise<RevisionQueueItem[]> {
  const db = await getDatabase();
  const now = Date.now();
  const overdueThreshold = now - SEVEN_DAYS_MS;

  const weakTopics = await db.getAllAsync<{
    id: string;
    subject_name: string;
    title: string;
    confidence: number;
    last_revised_at: number | null;
  }>(
    `SELECT t.id, s.name as subject_name, t.title, t.confidence, t.last_revised_at
     FROM gate_topics t
     JOIN gate_subjects s ON s.id = t.subject_id
     WHERE t.is_completed = 1 AND (t.confidence <= 2 OR t.last_revised_at IS NULL OR t.last_revised_at < ?)
     ORDER BY t.confidence ASC, COALESCE(t.last_revised_at, 0) ASC
     LIMIT 12`,
    overdueThreshold
  );

  const items: RevisionQueueItem[] = weakTopics.map((row) => {
    const isWeak = row.confidence <= 2;
    return {
      id: row.id,
      source: 'GATE',
      subjectName: row.subject_name,
      topicTitle: row.title,
      reason: isWeak
        ? `Low confidence (${row.confidence}/5)`
        : 'Overdue (7+ days since revision)',
      priority: isWeak ? 'High' : 'Medium',
      lastRevisedAt: row.last_revised_at,
      confidence: row.confidence,
    };
  });

  const mocks = await getMockTests(5);
  mocks.forEach((mock) => {
    mock.weakTopics.forEach((topic, idx) => {
      if (!topic.trim()) return;
      items.push({
        id: `${mock.id}_weak_${idx}`,
        source: 'MOCK',
        subjectName: mock.title,
        topicTitle: topic.trim(),
        reason: `Flagged in mock (${mock.accuracyPct}% accuracy)`,
        priority: 'High',
        lastRevisedAt: mock.takenAt,
        confidence: 1,
      });
    });
  });

  return items;
}

/* -------------------------------------------------------------------------- */
/* Settings                                                                   */
/* -------------------------------------------------------------------------- */

export async function getDailyGoalMinutes(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM user_settings WHERE key = ?',
    'daily_goal_minutes'
  );
  const parsed = row ? Number(row.value) : NaN;
  return Number.isFinite(parsed) && parsed >= 30 ? parsed : 360; // Default 6h/day
}

export async function setDailyGoalMinutes(minutes: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO user_settings (key, value) VALUES ('daily_goal_minutes', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    String(Math.round(minutes))
  );
}

function safeParseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
