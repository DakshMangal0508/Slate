import type { ThemeId } from '../lib/themes';

export type Priority = 'top' | 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'cancelled';
export type WaterUnit = 'ml' | 'oz';
export type NavView =
  | 'today'
  | 'week'
  | 'focus-map'
  | 'habits'
  | 'journal'
  | 'notes'
  | 'shelf'
  | 'templates'
  | 'settings';

export type FontPairingId = 'modern' | 'grotesk' | 'editorial' | 'bricolage';

export type ShaderVariant =
  | 'mesh'
  | 'grain'
  | 'swirl'
  | 'warp'
  | 'smoke-ring'
  | 'god-rays'
  | 'static-mesh';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  mode: 'supabase' | 'local';
  createdAt: string;
}

export interface Profile {
  id: string;
  displayName: string;
  timezone: string;
  dayStartHour: number;
  dayStartMinute?: number;
  waterGoalMl: number;
  waterUnit: WaterUnit;
  waterPresetsMl: number[];
  workdayStartHour: number;
  workdayEndHour: number;
  theme: ThemeId;
  fontPairing?: FontPairingId;
  shaderStyle: ShaderVariant;
  shaderSpeed: number; // 0..1
  glassOpacity: number; // 0.55..0.96
  soundEnabled: boolean;
  streakFreezeBalance: number;
  focusYearTitle: string;
  hasCompletedOnboarding: boolean;
  updatedAt: string;
}

export interface SubTask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes?: string;
  scheduledDate: string | null;
  isTopThree: boolean;
  topThreeRank?: 1 | 2 | 3;
  priority: Priority;
  status: TaskStatus;
  estimatedMinutes?: number;
  completedAt?: string;
  subtasks: SubTask[];
  tags: string[];
  position: number;
  recurringRuleId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface TimeBlock {
  id: string;
  taskId?: string;
  recurringRuleId?: string;
  localDate: string;
  title: string;
  notes?: string;
  startMin: number;
  durationMin: number;
  color: string;
  isFocusBlock: boolean;
  isCompleted: boolean;
  completedAt?: string;
  externalEventId?: string;
  externalConnectionId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type HabitScheduleType = 'daily' | 'weekdays' | 'weekly_target';

export interface Habit {
  id: string;
  title: string;
  icon: string;
  color: string;
  scheduleType: HabitScheduleType;
  daysOfWeek?: number[];
  weeklyTarget?: number;
  goalType: 'boolean' | 'numeric';
  goalValue: number;
  unit?: string;
  position: number;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  localDate: string;
  value: number;
  completed: boolean;
  updatedAt: string;
}

export interface WaterLog {
  id: string;
  localDate: string;
  amountMl: number;
  loggedAt: string;
  deletedAt?: string;
}

export interface DailyJournal {
  id: string;
  localDate: string;
  morningIntention: string;
  freeformNotes: string;
  eveningWins: string;
  eveningBlockers: string;
  gratitude: string;
  threeGoodThings: [string, string, string];
  oneLineMemory: string;
  mood: number | null; // 1..5
  energy: number | null; // 1..5
  sleepHours: number | null; // e.g. 7.5
  dayClosedAt?: string;
  updatedAt: string;
}

export interface QuickNote {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  isArchived: boolean;
  convertedTaskId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface RecurringRule {
  id: string;
  entityType: 'task' | 'time_block';
  title: string;
  priority: Priority;
  estimatedMinutes: number;
  defaultStartMin?: number;
  frequency: 'daily' | 'weekdays' | 'weekly';
  daysOfWeek?: number[];
  isActive: boolean;
  createdAt: string;
}

export interface DayTemplateItem {
  id: string;
  itemType: 'task' | 'time_block';
  title: string;
  startMin?: number;
  durationMin?: number;
  priority: Priority;
  isTopThree?: boolean;
}

export interface DayTemplate {
  id: string;
  name: string;
  description: string;
  morningPrompt: string;
  items: DayTemplateItem[];
}

export interface FocusMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface FocusGoal {
  id: string;
  area: string;
  headline: string;
  progress: number; // 0..100
  color: string;
  milestone: string;
  subMilestones?: FocusMilestone[];
}

export type BookStatus = 'reading' | 'finished' | 'queued';

export interface Book {
  id: string;
  title: string;
  author: string;
  status: BookStatus;
  pagesRead: number;
  totalPages: number;
  coverFrom: string;
  coverTo: string;
  rating: number | null; // 1..5
  note?: string;
  isActive?: boolean;
  finishedAt?: string;
  createdAt: string;
}

export interface CalendarConnection {
  id: string;
  provider: 'google' | 'apple' | 'outlook' | 'ics';
  displayName: string;
  color: string;
  syncDirection?: 'read' | 'two_way';
  lastSyncedAt: string | null;
  isEnabled: boolean;
}

export interface ExternalCalendarEvent {
  id: string;
  connectionId: string;
  title: string;
  localDate: string; // YYYY-MM-DD
  startAt: string;
  endAt: string;
  startMin: number;
  durationMin: number;
  isAllDay: boolean;
  color: string;
}

export interface OutboxMutation {
  id: string;
  table: string;
  recordId: string;
  op: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface PlannerState {
  authUser: AuthUser | null;
  profile: Profile;
  tasks: Task[];
  timeBlocks: TimeBlock[];
  habits: Habit[];
  habitLogs: HabitLog[];
  waterLogs: WaterLog[];
  journals: DailyJournal[];
  quickNotes: QuickNote[];
  recurringRules: RecurringRule[];
  dayTemplates: DayTemplate[];
  focusGoals: FocusGoal[];
  books: Book[];
  calendarConnections: CalendarConnection[];
  externalEvents: ExternalCalendarEvent[];
  lastWeeklyReviewAt: string | null;
  outbox: OutboxMutation[];
  lastSyncedAt: string | null;
}

export type StreakKey =
  | 'day_closed'
  | 'planning_ritual'
  | 'top_three'
  | 'hydration'
  | 'focus_block';

export interface StreakSummary {
  key: StreakKey;
  label: string;
  description: string;
  current: number;
  longest: number;
  qualifiedToday: boolean;
  freezeUsedDates: string[];
  lastQualifiedDate: string | null;
}

export interface DayPillarStatus {
  topThreeDone: boolean;
  topThreeCount: number;
  topThreeTotal: number;
  hydrationDone: boolean;
  waterTotalMl: number;
  habitsDone: boolean;
  habitsCompleted: number;
  habitsTotal: number;
  reflectionDone: boolean;
  focusBlockDone: boolean;
  planningRitualDone: boolean;
  pillarsCompleted: number;
  isDayClosedQualified: boolean;
}
