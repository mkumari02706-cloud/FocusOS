export const colors = {
  bg: '#090B10',
  surface: '#111520',
  surfaceElevated: '#171C2B',
  surfaceHighlight: '#1E2538',
  border: '#232B3E',
  borderSubtle: '#192031',

  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',

  primary: '#10B981',       // Emerald — GATE & Focus Score
  primaryDim: 'rgba(16, 185, 129, 0.14)',
  dsa: '#38BDF8',           // Cyan — DSA/Coding
  dsaDim: 'rgba(56, 189, 248, 0.14)',
  cse: '#A78BFA',           // Violet — CSE Subjects
  cseDim: 'rgba(167, 139, 250, 0.14)',

  productive: '#10B981',
  neutral: '#64748B',
  distraction: '#F43F5E',
  distractionDim: 'rgba(244, 63, 94, 0.14)',
  warning: '#F59E0B',
  warningDim: 'rgba(245, 158, 11, 0.14)',
} as const;

export const categoryColorMap = {
  GATE: colors.primary,
  'DSA/Coding': colors.dsa,
  'CSE Subject': colors.cse,
} as const;

export const appCategoryColorMap = {
  Productive: colors.productive,
  Neutral: colors.neutral,
  Distraction: colors.distraction,
} as const;
