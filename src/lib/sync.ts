import type {
  Book,
  BookStatus,
  CalendarConnection,
  DailyJournal,
  DayTemplate,
  ExternalCalendarEvent,
  FocusGoal,
  FocusMilestone,
  FontPairingId,
  Habit,
  HabitLog,
  HabitScheduleType,
  OutboxMutation,
  PlannerState,
  Priority,
  Profile,
  QuickNote,
  RecurringRule,
  ShaderVariant,
  SubTask,
  Task,
  TaskStatus,
  TimeBlock,
  WaterLog,
  WaterUnit,
} from '../types/planner';
import { getSupabaseClient } from './supabase';
import type { ThemeId } from './themes';

function localDateAndMinToIso(localDate: string, startMin: number): string {
  const [y, m, d] = localDate.split('-').map(Number);
  const h = Math.floor(startMin / 60);
  const min = startMin % 60;
  return new Date(y, m - 1, d, h, min, 0, 0).toISOString();
}

function isoToStartMin(iso: string): number {
  const dt = new Date(iso);
  return dt.getHours() * 60 + dt.getMinutes();
}

function rowToProfile(userId: string, data: Record<string, unknown>): Partial<Profile> {
  return {
    id: userId,
    displayName: (data.display_name as string) ?? undefined,
    timezone: (data.timezone as string) ?? undefined,
    dayStartHour: (data.day_start_hour as number) ?? undefined,
    dayStartMinute: (data.day_start_minute as number) ?? 0,
    waterGoalMl: (data.water_goal_ml as number) ?? undefined,
    waterUnit: (data.water_unit as WaterUnit) ?? undefined,
    workdayStartHour:
      data.workday_start_min !== null && data.workday_start_min !== undefined
        ? Math.floor(Number(data.workday_start_min) / 60)
        : undefined,
    workdayEndHour:
      data.workday_end_min !== null && data.workday_end_min !== undefined
        ? Math.floor(Number(data.workday_end_min) / 60)
        : undefined,
    theme: (data.theme as ThemeId) ?? undefined,
    fontPairing: (data.font_pairing as FontPairingId) ?? undefined,
    shaderStyle: (data.shader_style as ShaderVariant) ?? undefined,
    shaderSpeed:
      data.shader_speed !== null && data.shader_speed !== undefined
        ? Number(data.shader_speed)
        : undefined,
    glassOpacity:
      data.glass_opacity !== null && data.glass_opacity !== undefined
        ? Number(data.glass_opacity)
        : undefined,
    soundEnabled: (data.sound_enabled as boolean) ?? undefined,
    focusYearTitle: (data.focus_year_title as string) ?? undefined,
    hasCompletedOnboarding: (data.has_completed_onboarding as boolean) ?? undefined,
    streakFreezeBalance: (data.streak_freeze_balance as number) ?? undefined,
    updatedAt: (data.updated_at as string) ?? new Date().toISOString(),
  };
}

export async function pullRemoteProfile(userId: string): Promise<Partial<Profile> | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('profiles')
    .select(
      'display_name, timezone, day_start_hour, day_start_minute, water_goal_ml, water_unit, workday_start_min, workday_end_min, theme, font_pairing, shader_style, shader_speed, glass_opacity, sound_enabled, focus_year_title, has_completed_onboarding, streak_freeze_balance, updated_at'
    )
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return rowToProfile(userId, data);
}

export async function pushRemoteProfile(userId: string, patch: Partial<Profile>): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  const row: Record<string, unknown> = {};
  if (patch.displayName !== undefined) row.display_name = patch.displayName;
  if (patch.timezone !== undefined) row.timezone = patch.timezone;
  if (patch.dayStartHour !== undefined) row.day_start_hour = patch.dayStartHour;
  if (patch.dayStartMinute !== undefined) row.day_start_minute = patch.dayStartMinute;
  if (patch.waterGoalMl !== undefined) row.water_goal_ml = patch.waterGoalMl;
  if (patch.waterUnit !== undefined) row.water_unit = patch.waterUnit;
  if (patch.workdayStartHour !== undefined) row.workday_start_min = patch.workdayStartHour * 60;
  if (patch.workdayEndHour !== undefined) row.workday_end_min = patch.workdayEndHour * 60;
  if (patch.theme !== undefined) row.theme = patch.theme;
  if (patch.fontPairing !== undefined) row.font_pairing = patch.fontPairing;
  if (patch.shaderStyle !== undefined) row.shader_style = patch.shaderStyle;
  if (patch.shaderSpeed !== undefined) row.shader_speed = patch.shaderSpeed;
  if (patch.glassOpacity !== undefined) row.glass_opacity = patch.glassOpacity;
  if (patch.soundEnabled !== undefined) row.sound_enabled = patch.soundEnabled;
  if (patch.focusYearTitle !== undefined) row.focus_year_title = patch.focusYearTitle;
  if (patch.hasCompletedOnboarding !== undefined)
    row.has_completed_onboarding = patch.hasCompletedOnboarding;

  if (Object.keys(row).length === 0) return;

  const { error } = await client.from('profiles').update(row).eq('id', userId);
  if (error) throw error;
}

/* ==========================================================================
   Entity Row Mappers (camelCase <-> Supabase Postgres snake_case)
   ========================================================================== */

export function taskToRow(userId: string, t: Task): Record<string, unknown> {
  return {
    id: t.id,
    user_id: userId,
    recurring_rule_id: t.recurringRuleId ?? null,
    title: t.title,
    notes: t.notes ?? null,
    scheduled_date: t.scheduledDate,
    is_top_three: t.isTopThree,
    top_three_rank: t.topThreeRank ?? null,
    priority: t.priority,
    status: t.status,
    estimated_minutes: t.estimatedMinutes ?? null,
    completed_at: t.completedAt ?? null,
    position: t.position,
    tags: t.tags ?? [],
    subtasks: t.subtasks ?? [],
    created_at: t.createdAt,
    deleted_at: t.deletedAt ?? null,
  };
}

export function blockToRow(userId: string, b: TimeBlock): Record<string, unknown> {
  const startIso = localDateAndMinToIso(b.localDate, b.startMin);
  const endIso = localDateAndMinToIso(b.localDate, b.startMin + Math.max(15, b.durationMin));
  return {
    id: b.id,
    user_id: userId,
    task_id: b.taskId ?? null,
    recurring_rule_id: b.recurringRuleId ?? null,
    local_date: b.localDate,
    title: b.title,
    notes: b.notes ?? null,
    start_at: startIso,
    end_at: endIso,
    color: b.color,
    is_focus_block: b.isFocusBlock,
    is_completed: b.isCompleted,
    completed_at: b.completedAt ?? null,
    external_event_id: b.externalEventId ?? null,
    external_connection_id: b.externalConnectionId ?? null,
    created_at: b.createdAt,
    deleted_at: b.deletedAt ?? null,
  };
}

export function habitToRow(userId: string, h: Habit): Record<string, unknown> {
  return {
    id: h.id,
    user_id: userId,
    title: h.title,
    icon: h.icon,
    color: h.color,
    schedule_type: h.scheduleType,
    days_of_week: h.daysOfWeek ?? null,
    weekly_target: h.weeklyTarget ?? null,
    goal_type: h.goalType,
    goal_value: h.goalValue,
    unit: h.unit ?? null,
    position: h.position,
    archived_at: h.archivedAt ?? null,
    created_at: h.createdAt,
  };
}

export function habitLogToRow(userId: string, l: HabitLog): Record<string, unknown> {
  return {
    id: l.id,
    user_id: userId,
    habit_id: l.habitId,
    local_date: l.localDate,
    value: l.value,
    completed: l.completed,
  };
}

export function waterLogToRow(userId: string, w: WaterLog): Record<string, unknown> {
  return {
    id: w.id,
    user_id: userId,
    local_date: w.localDate,
    amount_ml: w.amountMl,
    logged_at: w.loggedAt,
    deleted_at: w.deletedAt ?? null,
  };
}

export function journalToRow(userId: string, j: DailyJournal): Record<string, unknown> {
  return {
    id: j.id,
    user_id: userId,
    local_date: j.localDate,
    morning_intention: j.morningIntention,
    freeform_notes: j.freeformNotes,
    evening_wins: j.eveningWins,
    evening_blockers: j.eveningBlockers,
    gratitude: j.gratitude,
    three_good_things: j.threeGoodThings ?? ['', '', ''],
    one_line_memory: j.oneLineMemory ?? '',
    mood: j.mood,
    energy: j.energy,
    sleep_hours: j.sleepHours,
    day_closed_at: j.dayClosedAt ?? null,
  };
}

export function noteToRow(userId: string, n: QuickNote): Record<string, unknown> {
  return {
    id: n.id,
    user_id: userId,
    title: n.title,
    body: n.body,
    is_pinned: n.isPinned,
    is_archived: n.isArchived,
    converted_task_id: n.convertedTaskId ?? null,
    created_at: n.createdAt,
    deleted_at: n.deletedAt ?? null,
  };
}

export function bookToRow(userId: string, b: Book): Record<string, unknown> {
  return {
    id: b.id,
    user_id: userId,
    title: b.title,
    author: b.author,
    status: b.status,
    pages_read: b.pagesRead,
    total_pages: b.totalPages,
    cover_from: b.coverFrom,
    cover_to: b.coverTo,
    rating: b.rating,
    note: b.note ?? null,
    is_active: Boolean(b.isActive),
    finished_at: b.finishedAt ?? null,
    created_at: b.createdAt,
  };
}

export function focusGoalToRow(userId: string, g: FocusGoal, position = 0): Record<string, unknown> {
  return {
    id: g.id,
    user_id: userId,
    area: g.area,
    headline: g.headline,
    progress: g.progress,
    color: g.color,
    milestone: g.milestone,
    position,
  };
}

export function recurringRuleToRow(userId: string, r: RecurringRule): Record<string, unknown> {
  return {
    id: r.id,
    user_id: userId,
    entity_type: r.entityType,
    title: r.title,
    priority: r.priority,
    estimated_minutes: r.estimatedMinutes,
    default_start_min: r.defaultStartMin ?? null,
    frequency: r.frequency,
    days_of_week: r.daysOfWeek ?? null,
    starts_on: r.createdAt.slice(0, 10),
    is_active: r.isActive,
    created_at: r.createdAt,
  };
}

export async function upsertTableRow(
  table: string,
  row: Record<string, unknown>,
  onConflict?: string
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const query = onConflict
    ? client.from(table).upsert(row, { onConflict })
    : client.from(table).upsert(row);
  const { error } = await query;
  if (error) throw error;
}

/**
 * Pulls the complete cloud state for an authenticated Supabase user.
 */
export async function pullAllRemoteState(
  userId: string,
  base: PlannerState
): Promise<Partial<PlannerState> | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const [
    profileRes,
    tasksRes,
    blocksRes,
    habitsRes,
    habitLogsRes,
    waterRes,
    journalsRes,
    notesRes,
    booksRes,
    goalsRes,
    milestonesRes,
    rulesRes,
    templatesRes,
    templateItemsRes,
  ] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('time_blocks')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('start_at', { ascending: true }),
    client
      .from('habits')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
    client.from('habit_logs').select('*').eq('user_id', userId).is('deleted_at', null),
    client
      .from('water_logs')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('logged_at', { ascending: true }),
    client.from('daily_journals').select('*').eq('user_id', userId).is('deleted_at', null),
    client
      .from('quick_notes')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
    client
      .from('books')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
    client
      .from('focus_goals')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('position', { ascending: true }),
    client.from('focus_milestones').select('*').eq('user_id', userId).is('deleted_at', null),
    client
      .from('recurring_rules')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
    client
      .from('day_templates')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
    client
      .from('day_template_items')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('position', { ascending: true }),
  ]);

  // Abort merge on ANY query error so transient failures never wipe local state with empty arrays.
  const allErrors = [
    profileRes.error,
    tasksRes.error,
    blocksRes.error,
    habitsRes.error,
    habitLogsRes.error,
    waterRes.error,
    journalsRes.error,
    notesRes.error,
    booksRes.error,
    goalsRes.error,
    milestonesRes.error,
    rulesRes.error,
    templatesRes.error,
    templateItemsRes.error,
  ].filter(Boolean);
  if (allErrors.length > 0) {
    console.error('pullAllRemoteState aborted due to query error(s):', allErrors[0]);
    return null;
  }

  const profilePatch = profileRes.data ? rowToProfile(userId, profileRes.data) : undefined;

  const tasks: Task[] = (tasksRes.data ?? []).map((r) => ({
    id: r.id,
    recurringRuleId: r.recurring_rule_id ?? undefined,
    title: r.title,
    notes: r.notes ?? undefined,
    scheduledDate: r.scheduled_date ?? null,
    isTopThree: Boolean(r.is_top_three),
    topThreeRank: (r.top_three_rank as 1 | 2 | 3) ?? undefined,
    priority: r.priority as Priority,
    status: r.status as TaskStatus,
    estimatedMinutes: r.estimated_minutes ?? undefined,
    completedAt: r.completed_at ?? undefined,
    subtasks: Array.isArray(r.subtasks) ? (r.subtasks as SubTask[]) : [],
    tags: Array.isArray(r.tags) ? r.tags : [],
    position: r.position ?? 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const timeBlocks: TimeBlock[] = (blocksRes.data ?? []).map((r) => {
    const startMs = new Date(r.start_at).getTime();
    const endMs = new Date(r.end_at).getTime();
    return {
      id: r.id,
      taskId: r.task_id ?? undefined,
      recurringRuleId: r.recurring_rule_id ?? undefined,
      localDate: r.local_date,
      title: r.title,
      notes: r.notes ?? undefined,
      startMin: isoToStartMin(r.start_at),
      durationMin: Math.max(15, Math.round((endMs - startMs) / 60_000)),
      color: r.color ?? 'accent',
      isFocusBlock: Boolean(r.is_focus_block),
      isCompleted: Boolean(r.is_completed),
      completedAt: r.completed_at ?? undefined,
      externalEventId: r.external_event_id ?? undefined,
      externalConnectionId: r.external_connection_id ?? undefined,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  const habits: Habit[] = (habitsRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    icon: r.icon ?? 'circle',
    color: r.color ?? 'accent',
    scheduleType: r.schedule_type as HabitScheduleType,
    daysOfWeek: Array.isArray(r.days_of_week) ? r.days_of_week : undefined,
    weeklyTarget: r.weekly_target ?? undefined,
    goalType: r.goal_type as 'boolean' | 'numeric',
    goalValue: Number(r.goal_value ?? 1),
    unit: r.unit ?? undefined,
    position: r.position ?? 0,
    archivedAt: r.archived_at ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const habitLogs: HabitLog[] = (habitLogsRes.data ?? []).map((r) => ({
    id: r.id,
    habitId: r.habit_id,
    localDate: r.local_date,
    value: Number(r.value ?? 0),
    completed: Boolean(r.completed),
    updatedAt: r.updated_at,
  }));

  const waterLogs: WaterLog[] = (waterRes.data ?? []).map((r) => ({
    id: r.id,
    localDate: r.local_date,
    amountMl: r.amount_ml,
    loggedAt: r.logged_at,
  }));

  const journals: DailyJournal[] = (journalsRes.data ?? []).map((r) => {
    const tgt = Array.isArray(r.three_good_things) ? r.three_good_things : [];
    return {
      id: r.id,
      localDate: r.local_date,
      morningIntention: r.morning_intention ?? '',
      freeformNotes: r.freeform_notes ?? '',
      eveningWins: r.evening_wins ?? '',
      eveningBlockers: r.evening_blockers ?? '',
      gratitude: r.gratitude ?? '',
      threeGoodThings: [tgt[0] ?? '', tgt[1] ?? '', tgt[2] ?? ''],
      oneLineMemory: r.one_line_memory ?? '',
      mood: r.mood ?? null,
      energy: r.energy ?? null,
      sleepHours: r.sleep_hours !== null && r.sleep_hours !== undefined ? Number(r.sleep_hours) : null,
      dayClosedAt: r.day_closed_at ?? undefined,
      updatedAt: r.updated_at,
    };
  });

  const quickNotes: QuickNote[] = (notesRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title ?? '',
    body: r.body ?? '',
    isPinned: Boolean(r.is_pinned),
    isArchived: Boolean(r.is_archived),
    convertedTaskId: r.converted_task_id ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const books: Book[] = (booksRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    author: r.author ?? 'Unknown author',
    status: r.status as BookStatus,
    pagesRead: r.pages_read ?? 0,
    totalPages: r.total_pages ?? 250,
    coverFrom: r.cover_from ?? '#0f172a',
    coverTo: r.cover_to ?? '#34d399',
    rating: r.rating ?? null,
    note: r.note ?? undefined,
    isActive: Boolean(r.is_active),
    finishedAt: r.finished_at ?? undefined,
    createdAt: r.created_at,
  }));

  const milestonesByGoal = new Map<string, FocusMilestone[]>();
  (milestonesRes.data ?? []).forEach((m) => {
    const arr = milestonesByGoal.get(m.goal_id) ?? [];
    arr.push({ id: m.id, title: m.title, done: Boolean(m.done) });
    milestonesByGoal.set(m.goal_id, arr);
  });

  const focusGoals: FocusGoal[] = (goalsRes.data ?? []).map((r) => ({
    id: r.id,
    area: r.area,
    headline: r.headline,
    progress: r.progress ?? 0,
    color: r.color ?? '#34D399',
    milestone: r.milestone ?? '',
    subMilestones: milestonesByGoal.get(r.id) ?? [],
  }));

  const recurringRules: RecurringRule[] = (rulesRes.data ?? []).map((r) => ({
    id: r.id,
    entityType: r.entity_type as 'task' | 'time_block',
    title: r.title,
    priority: r.priority as Priority,
    estimatedMinutes: r.estimated_minutes ?? 30,
    defaultStartMin: r.default_start_min ?? undefined,
    frequency: r.frequency === 'monthly' ? 'weekly' : r.frequency,
    daysOfWeek: Array.isArray(r.days_of_week) ? r.days_of_week : undefined,
    isActive: Boolean(r.is_active),
    createdAt: r.created_at,
  }));

  const remoteTemplates: DayTemplate[] = (templatesRes.data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description ?? '',
    morningPrompt: t.morning_prompt ?? '',
    items: (templateItemsRes.data ?? [])
      .filter((i) => i.template_id === t.id)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((i) => ({
        id: i.id,
        itemType: i.item_type as 'task' | 'time_block',
        title: i.title,
        startMin: i.start_min ?? undefined,
        durationMin: i.duration_min ?? undefined,
        priority: (i.priority as Priority) ?? 'medium',
        isTopThree: Boolean(i.is_top_three),
      })),
  }));

  const calendar = await pullCalendarData(userId);

  return {
    profile: profilePatch ? { ...base.profile, ...profilePatch } : base.profile,
    tasks,
    timeBlocks,
    habits,
    habitLogs,
    waterLogs,
    journals,
    quickNotes,
    books,
    focusGoals,
    recurringRules,
    dayTemplates: remoteTemplates.length > 0 ? remoteTemplates : base.dayTemplates,
    calendarConnections: calendar.connections,
    externalEvents: calendar.events,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function pullCalendarData(userId: string): Promise<{
  connections: CalendarConnection[];
  events: ExternalCalendarEvent[];
}> {
  const client = getSupabaseClient();
  if (!client) return { connections: [], events: [] };

  const [connsRes, eventsRes] = await Promise.all([
    client.from('calendar_connections_safe').select('*').eq('user_id', userId),
    client
      .from('external_calendar_events')
      .select('id, connection_id, title, start_at, end_at, is_all_day, local_date')
      .eq('user_id', userId)
      .is('deleted_at', null),
  ]);

  const connections: CalendarConnection[] = (connsRes.data ?? []).map((c) => ({
    id: c.id,
    provider: c.provider as 'google' | 'apple' | 'outlook' | 'ics',
    displayName: c.display_name ?? 'Calendar',
    color: c.color ?? '#38BDF8',
    syncDirection: c.sync_direction === 'two_way' ? 'two_way' : 'read',
    lastSyncedAt: c.last_synced_at ?? null,
    isEnabled: Boolean(c.is_enabled),
  }));

  const colorMap = new Map(connections.map((c) => [c.id, c.color]));
  const enabledSet = new Set(connections.filter((c) => c.isEnabled).map((c) => c.id));

  const events: ExternalCalendarEvent[] = (eventsRes.data ?? [])
    .filter((ev) => enabledSet.has(ev.connection_id))
    .map((ev) => {
      const startMs = new Date(ev.start_at).getTime();
      const endMs = new Date(ev.end_at).getTime();
      return {
        id: ev.id,
        connectionId: ev.connection_id,
        title: ev.title,
        localDate: ev.local_date,
        startAt: ev.start_at,
        endAt: ev.end_at,
        startMin: ev.is_all_day ? 0 : isoToStartMin(ev.start_at),
        durationMin: ev.is_all_day
          ? 30
          : Math.max(15, Math.round((endMs - startMs) / 60_000)),
        isAllDay: Boolean(ev.is_all_day),
        color: colorMap.get(ev.connection_id) ?? '#38BDF8',
      };
    });

  return { connections, events };
}

export async function invokeCalendarSync(payload: {
  action: 'connect' | 'sync' | 'disconnect';
  icsUrl?: string;
  displayName?: string;
  color?: string;
  connectionId?: string;
}): Promise<{ ok: boolean; syncedCount?: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured.' };
  const normalized = payload.icsUrl
    ? { ...payload, icsUrl: payload.icsUrl.trim().replace(/^webcal:\/\//i, 'https://') }
    : payload;
  const { data, error } = await client.functions.invoke('sync-calendar', { body: normalized });
  if (error) return { ok: false, error: error.message };
  return data as { ok: boolean; syncedCount?: number; error?: string };
}

export interface GoogleCalendarOption {
  id: string;
  summary: string;
  backgroundColor: string;
  primary: boolean;
  accessRole: string;
  connected: boolean;
  connectionId: string | null;
}

export async function invokeGoogleCalendarOAuth(payload: {
  action:
    | 'start'
    | 'sync'
    | 'disconnect'
    | 'list-calendars'
    | 'toggle-calendar'
    | 'set-sync-direction'
    | 'push-block';
  redirectTo?: string;
  connectionId?: string;
  calendarId?: string;
  summary?: string;
  color?: string;
  enabled?: boolean;
  syncDirection?: 'read' | 'two_way';
  blockId?: string;
  title?: string;
  notes?: string;
  startIso?: string;
  endIso?: string;
  deleteExternal?: boolean;
}): Promise<{
  ok: boolean;
  configured?: boolean;
  url?: string;
  callbackUrl?: string;
  syncedCount?: number;
  calendars?: GoogleCalendarOption[];
  connectionId?: string;
  externalEventId?: string;
  needsReconnect?: boolean;
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured.' };
  const { data, error } = await client.functions.invoke('google-calendar-oauth', {
    body: payload,
  });
  if (error) return { ok: false, error: error.message };
  return data as {
    ok: boolean;
    configured?: boolean;
    url?: string;
    callbackUrl?: string;
    syncedCount?: number;
    calendars?: GoogleCalendarOption[];
    connectionId?: string;
    externalEventId?: string;
    needsReconnect?: boolean;
    error?: string;
  };
}

export async function invokeOutlookCalendarOAuth(payload: {
  action:
    | 'start'
    | 'sync'
    | 'disconnect'
    | 'list-calendars'
    | 'toggle-calendar'
    | 'set-sync-direction'
    | 'push-block';
  redirectTo?: string;
  connectionId?: string;
  calendarId?: string;
  summary?: string;
  color?: string;
  enabled?: boolean;
  syncDirection?: 'read' | 'two_way';
  blockId?: string;
  title?: string;
  notes?: string;
  startIso?: string;
  endIso?: string;
  deleteExternal?: boolean;
}): Promise<{
  ok: boolean;
  configured?: boolean;
  url?: string;
  callbackUrl?: string;
  syncedCount?: number;
  calendars?: GoogleCalendarOption[];
  connectionId?: string;
  externalEventId?: string;
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured.' };
  const { data, error } = await client.functions.invoke('outlook-calendar-oauth', {
    body: payload,
  });
  if (error) return { ok: false, error: error.message };
  return data as {
    ok: boolean;
    configured?: boolean;
    url?: string;
    callbackUrl?: string;
    syncedCount?: number;
    calendars?: GoogleCalendarOption[];
    connectionId?: string;
    externalEventId?: string;
    error?: string;
  };
}

export async function invokeDeleteAccount(): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured.' };
  const { data, error } = await client.functions.invoke('delete-account', {
    body: { confirm: 'DELETE' },
  });
  if (error) return { ok: false, error: error.message };
  return data as { ok: boolean; error?: string };
}

export async function invokeAppleCalendarSync(payload: {
  action: 'connect' | 'sync' | 'disconnect';
  appleId?: string;
  appPassword?: string;
  displayName?: string;
  color?: string;
  connectionId?: string;
}): Promise<{ ok: boolean; syncedCount?: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured.' };
  const { data, error } = await client.functions.invoke('apple-calendar-sync', {
    body: payload,
  });
  if (error) return { ok: false, error: error.message };
  return data as { ok: boolean; syncedCount?: number; error?: string };
}

/**
 * Flushes queued outbox mutations to Supabase idempotently.
 */
export async function flushOutbox(
  userId: string,
  outbox: OutboxMutation[]
): Promise<{ remaining: OutboxMutation[]; syncedCount: number }> {
  const client = getSupabaseClient();
  if (!client || outbox.length === 0) return { remaining: outbox, syncedCount: 0 };

  const remaining: OutboxMutation[] = [];
  let syncedCount = 0;

  for (const m of outbox) {
    try {
      if (m.table === 'profiles') {
        await client.from('profiles').update(m.payload).eq('id', userId);
      } else if (m.op === 'delete') {
        await client
          .from(m.table)
          .update({ deleted_at: (m.payload.deleted_at as string) ?? new Date().toISOString() })
          .eq('id', m.recordId)
          .eq('user_id', userId);
      } else {
        const conflict =
          m.table === 'habit_logs'
            ? 'habit_id,local_date'
            : m.table === 'daily_journals'
            ? 'user_id,local_date'
            : undefined;
        await upsertTableRow(m.table, { ...m.payload, user_id: userId }, conflict);
      }
      syncedCount += 1;
    } catch {
      remaining.push(m);
    }
  }

  return { remaining, syncedCount };
}

/**
 * Pushes all current local entities up to Supabase (used after onboarding or manual full sync).
 */
export async function pushAllLocalState(userId: string, state: PlannerState): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  await pushRemoteProfile(userId, state.profile);

  const batchUpsert = async (
    table: string,
    rows: Record<string, unknown>[],
    onConflict?: string
  ) => {
    if (rows.length === 0) return;
    const query = onConflict
      ? client.from(table).upsert(rows, { onConflict })
      : client.from(table).upsert(rows);
    const { error } = await query;
    if (error) console.error(`pushAllLocalState failed for ${table}:`, error.message);
  };

  const milestoneRows: Record<string, unknown>[] = [];
  state.focusGoals.forEach((g) => {
    (g.subMilestones ?? []).forEach((m) => {
      milestoneRows.push({
        id: m.id,
        user_id: userId,
        goal_id: g.id,
        title: m.title,
        done: Boolean(m.done),
      });
    });
  });

  const templateRows: Record<string, unknown>[] = [];
  const templateItemRows: Record<string, unknown>[] = [];
  state.dayTemplates.forEach((t) => {
    templateRows.push({
      id: t.id,
      user_id: userId,
      name: t.name,
      description: t.description ?? '',
      morning_prompt: t.morningPrompt ?? '',
    });
    t.items.forEach((item, idx) => {
      templateItemRows.push({
        id: item.id,
        user_id: userId,
        template_id: t.id,
        item_type: item.itemType,
        title: item.title,
        start_min: item.startMin ?? null,
        duration_min: item.durationMin ?? null,
        priority: item.priority ?? 'medium',
        is_top_three: Boolean(item.isTopThree),
        position: idx,
      });
    });
  });

  await Promise.allSettled([
    batchUpsert('tasks', state.tasks.map((t) => taskToRow(userId, t))),
    batchUpsert('time_blocks', state.timeBlocks.map((b) => blockToRow(userId, b))),
    batchUpsert('habits', state.habits.map((h) => habitToRow(userId, h))),
    batchUpsert(
      'habit_logs',
      state.habitLogs.map((l) => habitLogToRow(userId, l)),
      'habit_id,local_date'
    ),
    batchUpsert('water_logs', state.waterLogs.map((w) => waterLogToRow(userId, w))),
    batchUpsert(
      'daily_journals',
      state.journals.map((j) => journalToRow(userId, j)),
      'user_id,local_date'
    ),
    batchUpsert('quick_notes', state.quickNotes.map((n) => noteToRow(userId, n))),
    batchUpsert('books', state.books.map((b) => bookToRow(userId, b))),
    batchUpsert('focus_goals', state.focusGoals.map((g, idx) => focusGoalToRow(userId, g, idx))),
    batchUpsert('focus_milestones', milestoneRows),
    batchUpsert('recurring_rules', state.recurringRules.map((r) => recurringRuleToRow(userId, r))),
    batchUpsert('day_templates', templateRows),
    batchUpsert('day_template_items', templateItemRows),
  ]);
}

/**
 * Subscribes to live Postgres changes for the signed-in user across desktop & mobile.
 */
export function subscribeToUserChanges(
  userId: string,
  onChange: () => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const tables = [
    'tasks',
    'time_blocks',
    'habits',
    'habit_logs',
    'water_logs',
    'daily_journals',
    'quick_notes',
    'books',
    'focus_goals',
    'focus_milestones',
    'recurring_rules',
  ];

  let channel = client.channel(`slate-user-${userId}`);
  tables.forEach((table) => {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table, filter: `user_id=eq.${userId}` },
      onChange
    );
  });

  channel.subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
