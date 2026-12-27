export type TimerStatus = 'IDLE' | 'RUNNING' | 'PAUSED';

export type StudyCategory = 'GATE' | 'DSA/Coding' | 'CSE Subject';

export type AppCategory = 'Productive' | 'Neutral' | 'Distraction';

export type ProblemDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface NativeTimerState {
  status: TimerStatus;
  sessionId: string;
  category: StudyCategory;
  subjectLabel: string;
  sessionStartWallMillis: number;
  segmentStartMillis: number;
  accumulatedMillis: number;
  elapsedMillis: number;
}

export interface CompletedStudySession {
  id: string;
  category: StudyCategory;
  subjectLabel: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
}

export interface NativeAppUsageEntry {
  packageName: string;
  appName: string;
  totalDurationMs: number;
  lastTimeUsedMs: number;
  iconBase64: string | null;
  defaultCategory: AppCategory;
}

export interface CategorizedAppUsage extends NativeAppUsageEntry {
  category: AppCategory;
}

export interface BlockingConfig {
  blockYoutubeShorts: boolean;
  blockInstagramReels: boolean;
  strictAppBlockDuringTimer: boolean;
  scheduleEnabled: boolean;
  scheduleStartMinutes: number;
  scheduleEndMinutes: number;
  blockedShortsToday: number;
  blockedPackages: string[];
}

export interface GateTopic {
  id: string;
  subjectId: string;
  parentGroup: string;
  title: string;
  isCompleted: boolean;
  confidence: number; // 1 (weak) -> 5 (mastered)
  lastRevisedAt: number | null;
}

export interface GateSubject {
  id: string;
  code: string;
  name: string;
  weightageMarks: number;
  color: string;
  totalTopics: number;
  completedTopics: number;
  completionPct: number;
  topics: GateTopic[];
}

export interface DsaProblemLog {
  id: string;
  title: string;
  topic: string;
  difficulty: ProblemDifficulty;
  platform: string;
  timeSpentMin: number;
  solvedAt: number;
  dayKey: string;
}

export interface MockTestLog {
  id: string;
  title: string;
  subjectScope: string;
  score: number;
  maxScore: number;
  attempted: number;
  correct: number;
  accuracyPct: number;
  weakTopics: string[];
  takenAt: number;
}

export interface RevisionQueueItem {
  id: string;
  source: 'GATE' | 'MOCK';
  subjectName: string;
  topicTitle: string;
  reason: string;
  priority: 'High' | 'Medium';
  lastRevisedAt: number | null;
  confidence: number;
}

export interface WeeklySubjectBucket {
  dayLabel: string;
  dayKey: string;
  gateMs: number;
  dsaMs: number;
  cseMs: number;
  totalMs: number;
}
