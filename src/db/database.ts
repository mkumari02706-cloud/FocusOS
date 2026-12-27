import * as SQLite from 'expo-sqlite';
import { GATE_CS_SYLLABUS } from '@/data/gateSyllabusSeed';

const DB_NAME = 'focusos_local.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openAndMigrate();
  }
  return dbPromise;
}

async function openAndMigrate(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS study_sessions (
      id TEXT PRIMARY KEY NOT NULL,
      category TEXT NOT NULL,
      subject_label TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      day_key TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_study_sessions_day ON study_sessions(day_key);

    CREATE TABLE IF NOT EXISTS app_categories (
      package_name TEXT PRIMARY KEY NOT NULL,
      app_name TEXT NOT NULL,
      category TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gate_subjects (
      id TEXT PRIMARY KEY NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      weightage_marks INTEGER NOT NULL,
      color TEXT NOT NULL,
      sort_order INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gate_topics (
      id TEXT PRIMARY KEY NOT NULL,
      subject_id TEXT NOT NULL,
      parent_group TEXT NOT NULL,
      title TEXT NOT NULL,
      is_completed INTEGER NOT NULL DEFAULT 0,
      confidence INTEGER NOT NULL DEFAULT 2,
      last_revised_at INTEGER,
      sort_order INTEGER NOT NULL,
      FOREIGN KEY (subject_id) REFERENCES gate_subjects(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_gate_topics_subject ON gate_topics(subject_id);

    CREATE TABLE IF NOT EXISTS dsa_problems (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      topic TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      platform TEXT NOT NULL,
      time_spent_min INTEGER NOT NULL,
      solved_at INTEGER NOT NULL,
      day_key TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_dsa_day ON dsa_problems(day_key);

    CREATE TABLE IF NOT EXISTS mock_tests (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      subject_scope TEXT NOT NULL,
      score REAL NOT NULL,
      max_score REAL NOT NULL,
      attempted INTEGER NOT NULL,
      correct INTEGER NOT NULL,
      accuracy_pct REAL NOT NULL,
      weak_topics_json TEXT NOT NULL,
      taken_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);

  await seedGateSyllabusIfEmpty(db);
  return db;
}

async function seedGateSyllabusIfEmpty(db: SQLite.SQLiteDatabase): Promise<void> {
  const existing = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM gate_subjects'
  );
  if ((existing?.count ?? 0) >= GATE_CS_SYLLABUS.length) return;

  await db.withTransactionAsync(async () => {
    for (let sIdx = 0; sIdx < GATE_CS_SYLLABUS.length; sIdx++) {
      const subject = GATE_CS_SYLLABUS[sIdx];
      await db.runAsync(
        `INSERT OR IGNORE INTO gate_subjects (id, code, name, weightage_marks, color, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`,
        subject.id,
        subject.code,
        subject.name,
        subject.weightageMarks,
        subject.color,
        sIdx
      );

      let topicOrder = 0;
      for (const group of subject.groups) {
        for (const title of group.topics) {
          const topicId = `${subject.id}__${topicOrder}`;
          await db.runAsync(
            `INSERT OR IGNORE INTO gate_topics
             (id, subject_id, parent_group, title, is_completed, confidence, last_revised_at, sort_order)
             VALUES (?, ?, ?, ?, 0, 2, NULL, ?)`,
            topicId,
            subject.id,
            group.title,
            title,
            topicOrder
          );
          topicOrder++;
        }
      }
    }
  });
}
