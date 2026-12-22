import type { AuthUser, PlannerState } from '../types/planner';
import { addDays, createId, getLogicalDate } from './date';
import { THEMES, type ThemeId } from './themes';

const STORAGE_KEY = 'slate_state_v1';
const LEGACY_STORAGE_KEY = 'dayframe_state_v2';

/**
 * Clean empty workspace for newly created cloud accounts (no fake demo history).
 */
export function buildEmptyState(user: AuthUser): PlannerState {
  const now = new Date().toISOString();
  return {
    authUser: user,
    profile: {
      id: user.id,
      displayName: user.displayName,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      dayStartHour: 4,
      waterGoalMl: 2500,
      waterUnit: 'ml',
      waterPresetsMl: [250, 500],
      workdayStartHour: 6,
      workdayEndHour: 22,
      theme: 'midnight-mint',
      shaderStyle: 'mesh',
      shaderSpeed: 0.28,
      glassOpacity: 0.38,
      soundEnabled: true,
      streakFreezeBalance: 2,
      focusYearTitle: '2027 FOCUS',
      hasCompletedOnboarding: false,
      updatedAt: now,
    },
    tasks: [],
    timeBlocks: [],
    habits: [],
    habitLogs: [],
    waterLogs: [],
    journals: [],
    quickNotes: [],
    recurringRules: [],
    dayTemplates: [
      {
        id: createId(),
        name: 'Deep Work Weekday',
        description: 'Two protected focus blocks, midday reset, and afternoon wrap.',
        morningPrompt: 'What is the one thing that matters most today?',
        items: [
          { id: createId(), itemType: 'time_block', title: 'Deep work block I', startMin: 540, durationMin: 90, priority: 'top' },
          { id: createId(), itemType: 'time_block', title: 'Messages & admin', startMin: 660, durationMin: 45, priority: 'medium' },
          { id: createId(), itemType: 'time_block', title: 'Midday break & walk', startMin: 750, durationMin: 60, priority: 'low' },
          { id: createId(), itemType: 'time_block', title: 'Deep work block II', startMin: 840, durationMin: 90, priority: 'high' },
          { id: createId(), itemType: 'task', title: 'Pick tomorrow Top 3 before wrapping up', priority: 'medium' },
        ],
      },
      {
        id: createId(),
        name: 'Slow Sunday Reset',
        description: 'Weekly review, light planning, and recharge.',
        morningPrompt: 'What would make the coming week feel manageable?',
        items: [
          { id: createId(), itemType: 'task', title: 'Weekly review & calendar glance', priority: 'high', isTopThree: true },
          { id: createId(), itemType: 'time_block', title: 'Plan upcoming week', startMin: 600, durationMin: 60, priority: 'high' },
        ],
      },
    ],
    focusGoals: [],
    books: [],
    calendarConnections: [],
    externalEvents: [],
    lastWeeklyReviewAt: null,
    outbox: [],
    lastSyncedAt: null,
  };
}

export function buildSeedState(): PlannerState {
  const now = new Date().toISOString();
  const today = getLogicalDate(new Date(), 4);

  const habitWaterId = createId();
  const habitMoveId = createId();
  const habitReadId = createId();
  const habitMeditateId = createId();
  const habitDeepWorkId = createId();
  const habitScreenOffId = createId();

  const t1 = createId();
  const t2 = createId();
  const t3 = createId();
  const t4 = createId();
  const t5 = createId();

  const histTasks: PlannerState['tasks'] = [];
  const histBlocks: PlannerState['timeBlocks'] = [];
  const histWater: PlannerState['waterLogs'] = [];
  const histHabitLogs: PlannerState['habitLogs'] = [];
  const histJournals: PlannerState['journals'] = [];

  const sleepSamples = [7.8, 6.2, 8.1, 7.4, 5.9, 8.0, 7.6, 6.8, 7.9, 7.2];
  const waterSamples = [2500, 2250, 2750, 1750, 2500, 3000, 2000, 2500, 2750, 2250];
  const moodSamples = [5, 4, 4, 3, 5, 4, 4, 3, 5, 4];

  for (let i = 1; i <= 10; i++) {
    const d = addDays(today, -i);
    histTasks.push({
      id: createId(),
      title: i === 1 ? 'Ship focus map orbital layout' : `Day-${i} priority milestone`,
      scheduledDate: d,
      isTopThree: true,
      topThreeRank: 1,
      priority: 'top',
      status: 'done',
      completedAt: now,
      subtasks: [],
      tags: ['focus'],
      position: 0,
      createdAt: now,
      updatedAt: now,
    });
    histBlocks.push({
      id: createId(),
      localDate: d,
      title: i % 2 === 0 ? 'Deep build sprint' : 'Strategy & design',
      startMin: 540,
      durationMin: i % 3 === 0 ? 120 : 90,
      color: i % 2 === 0 ? 'accent' : 'water',
      isFocusBlock: true,
      isCompleted: true,
      completedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    if (i <= 5) {
      histBlocks.push({
        id: createId(),
        localDate: d,
        title: 'Afternoon review',
        startMin: 870,
        durationMin: 60,
        color: 'success',
        isFocusBlock: true,
        isCompleted: i !== 3,
        completedAt: i !== 3 ? now : undefined,
        createdAt: now,
        updatedAt: now,
      });
    }
    histWater.push({
      id: createId(),
      localDate: d,
      amountMl: waterSamples[i - 1],
      loggedAt: now,
    });
    [habitMoveId, habitReadId, habitMeditateId, habitDeepWorkId].forEach((hid, idx) => {
      if (i === 4 && idx === 2) return;
      histHabitLogs.push({
        id: createId(),
        habitId: hid,
        localDate: d,
        value: hid === habitReadId ? 20 : hid === habitMeditateId ? 10 : 1,
        completed: true,
        updatedAt: now,
      });
    });
    histJournals.push({
      id: createId(),
      localDate: d,
      morningIntention:
        i === 1
          ? 'Protect the morning block and step outside before lunch.'
          : 'Stay calm, ship one meaningful thing.',
      freeformNotes: '',
      eveningWins:
        i === 1
          ? 'Locked in the 2027 focus themes and cleared inbox.'
          : 'Hit focus sprint without checking social feeds.',
      eveningBlockers: i === 2 ? 'Back-to-back calls trimmed afternoon flow.' : '',
      gratitude: 'Quiet coffee hour before the world wakes up.',
      threeGoodThings: [
        'Slow morning sunlight',
        'Deep uninterrupted session',
        'Evening walk outside',
      ],
      oneLineMemory:
        i === 1
          ? 'Everything finally clicked on the new planner aesthetic.'
          : i === 2
          ? 'A 20-minute walk rescued a foggy afternoon.'
          : 'Small steady steps compounded nicely today.',
      mood: moodSamples[i - 1],
      energy: i === 4 ? 2 : i === 1 ? 5 : 4,
      sleepHours: sleepSamples[i - 1],
      dayClosedAt: now,
      updatedAt: now,
    });
  }

  return {
    authUser: null,
    profile: {
      id: 'local-user',
      displayName: 'Alex',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      dayStartHour: 4,
      waterGoalMl: 2500,
      waterUnit: 'ml',
      waterPresetsMl: [250, 500],
      workdayStartHour: 6,
      workdayEndHour: 22,
      theme: 'midnight-mint',
      shaderStyle: 'mesh',
      shaderSpeed: 0.28,
      glassOpacity: 0.38,
      soundEnabled: true,
      streakFreezeBalance: 2,
      focusYearTitle: '2027 FOCUS',
      hasCompletedOnboarding: false,
      updatedAt: now,
    },
    tasks: [
      {
        id: t1,
        title: 'Polish hero shader & blooming garden transitions',
        notes: 'Keep animations springy and calm.',
        scheduledDate: today,
        isTopThree: true,
        topThreeRank: 1,
        priority: 'top',
        status: 'done',
        estimatedMinutes: 60,
        completedAt: now,
        subtasks: [],
        tags: ['design'],
        position: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: t2,
        title: 'Wire Supabase RLS policy checks',
        scheduledDate: today,
        isTopThree: true,
        topThreeRank: 2,
        priority: 'top',
        status: 'todo',
        estimatedMinutes: 90,
        subtasks: [],
        tags: ['backend'],
        position: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: t3,
        title: 'Write weekly product progress memo',
        scheduledDate: today,
        isTopThree: true,
        topThreeRank: 3,
        priority: 'top',
        status: 'todo',
        estimatedMinutes: 30,
        subtasks: [],
        tags: ['writing'],
        position: 2,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: t4,
        title: 'Review beta feedback from desktop testers',
        scheduledDate: today,
        isTopThree: false,
        priority: 'high',
        status: 'todo',
        estimatedMinutes: 45,
        subtasks: [],
        tags: ['research'],
        position: 3,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: t5,
        title: 'Prep meals & tidy desk before evening close',
        scheduledDate: today,
        isTopThree: false,
        priority: 'low',
        status: 'todo',
        estimatedMinutes: 40,
        subtasks: [],
        tags: ['life'],
        position: 4,
        createdAt: now,
        updatedAt: now,
      },
      // Add a couple of blocks scheduled tomorrow so Week view looks rich right away!
      {
        id: createId(),
        title: 'Prototype Tauri system tray popover',
        scheduledDate: addDays(today, 1),
        isTopThree: true,
        priority: 'top',
        status: 'todo',
        estimatedMinutes: 90,
        subtasks: [],
        tags: ['desktop'],
        position: 0,
        createdAt: now,
        updatedAt: now,
      },
      ...histTasks,
    ],
    timeBlocks: [
      {
        id: createId(),
        taskId: t1,
        localDate: today,
        title: 'Shader & garden polish',
        startMin: 540,
        durationMin: 60,
        color: 'success',
        isFocusBlock: true,
        isCompleted: true,
        completedAt: now,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId(),
        taskId: t2,
        localDate: today,
        title: 'Supabase sync & RLS deep work',
        startMin: 630,
        durationMin: 90,
        color: 'accent',
        isFocusBlock: true,
        isCompleted: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId(),
        localDate: today,
        title: 'Midday lunch + walk outside',
        startMin: 750,
        durationMin: 60,
        color: 'water',
        isFocusBlock: false,
        isCompleted: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId(),
        taskId: t3,
        localDate: today,
        title: 'Weekly progress memo',
        startMin: 900,
        durationMin: 45,
        color: 'warn',
        isFocusBlock: true,
        isCompleted: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId(),
        localDate: addDays(today, 1),
        title: 'Tauri tray widget sprint',
        startMin: 570,
        durationMin: 90,
        color: 'accent',
        isFocusBlock: true,
        isCompleted: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId(),
        localDate: addDays(today, 2),
        title: 'Calendar sync planning',
        startMin: 660,
        durationMin: 60,
        color: 'water',
        isFocusBlock: true,
        isCompleted: false,
        createdAt: now,
        updatedAt: now,
      },
      ...histBlocks,
    ],
    habits: [
      {
        id: habitWaterId,
        title: 'Morning hydration',
        icon: 'droplets',
        color: 'water',
        scheduleType: 'daily',
        goalType: 'boolean',
        goalValue: 1,
        position: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: habitMoveId,
        title: 'Move 30 min',
        icon: 'footprints',
        color: 'success',
        scheduleType: 'daily',
        goalType: 'boolean',
        goalValue: 1,
        position: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: habitReadId,
        title: 'Atomic Habits',
        icon: 'book',
        color: 'accent',
        scheduleType: 'daily',
        goalType: 'numeric',
        goalValue: 20,
        unit: 'pages',
        position: 2,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: habitMeditateId,
        title: 'Stillness',
        icon: 'wind',
        color: 'water',
        scheduleType: 'daily',
        goalType: 'numeric',
        goalValue: 10,
        unit: 'min',
        position: 3,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: habitDeepWorkId,
        title: '90m deep work',
        icon: 'zap',
        color: 'accent',
        scheduleType: 'daily',
        goalType: 'boolean',
        goalValue: 1,
        position: 4,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: habitScreenOffId,
        title: 'Phone down by 10',
        icon: 'moon',
        color: 'warn',
        scheduleType: 'weekdays',
        daysOfWeek: [1, 2, 3, 4, 5],
        goalType: 'boolean',
        goalValue: 1,
        position: 5,
        createdAt: now,
        updatedAt: now,
      },
    ],
    habitLogs: [
      { id: createId(), habitId: habitWaterId, localDate: today, value: 1, completed: true, updatedAt: now },
      { id: createId(), habitId: habitMeditateId, localDate: today, value: 10, completed: true, updatedAt: now },
      { id: createId(), habitId: habitReadId, localDate: today, value: 5, completed: false, updatedAt: now },
      ...histHabitLogs,
    ],
    waterLogs: [
      { id: createId(), localDate: today, amountMl: 500, loggedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString() },
      { id: createId(), localDate: today, amountMl: 250, loggedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString() },
      { id: createId(), localDate: today, amountMl: 250, loggedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString() },
      ...histWater,
    ],
    journals: [
      {
        id: createId(),
        localDate: today,
        morningIntention: 'Finish the sync core calmly and protect the midday walk.',
        freeformNotes: '- Test Plum Twilight & Obsidian OS shaders\n- Share Phase 1 build notes',
        eveningWins: '',
        eveningBlockers: '',
        gratitude: '',
        threeGoodThings: ['Warm sunlight during morning coffee', '', ''],
        oneLineMemory: '',
        mood: 4,
        energy: 4,
        sleepHours: 7.4,
        updatedAt: now,
      },
      ...histJournals,
    ],
    quickNotes: [
      {
        id: createId(),
        title: 'Garden bloom micro-reward',
        body: 'Every ticked habit blooms a flower in the sky banner. Clicking one plays a gentle soft chime.',
        isPinned: true,
        isArchived: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId(),
        title: 'Tray widget idea',
        body: 'Show remaining Top-3 count + one-click +250 ml water button right inside the desktop menu bar.',
        isPinned: false,
        isArchived: false,
        createdAt: now,
        updatedAt: now,
      },
    ],
    recurringRules: [
      {
        id: createId(),
        entityType: 'task',
        title: 'Clear inbox & pick Top 3',
        priority: 'high',
        estimatedMinutes: 10,
        frequency: 'daily',
        isActive: true,
        createdAt: now,
      },
      {
        id: createId(),
        entityType: 'time_block',
        title: 'Morning deep work',
        priority: 'top',
        estimatedMinutes: 90,
        defaultStartMin: 540,
        frequency: 'weekdays',
        daysOfWeek: [1, 2, 3, 4, 5],
        isActive: true,
        createdAt: now,
      },
    ],
    dayTemplates: [
      {
        id: createId(),
        name: 'Deep Work Weekday',
        description: 'Two protected focus blocks, midday reset, and light afternoon wrap.',
        morningPrompt: 'What is the one thing that moves the needle most today?',
        items: [
          { id: createId(), itemType: 'time_block', title: 'Deep work block I', startMin: 540, durationMin: 90, priority: 'top' },
          { id: createId(), itemType: 'time_block', title: 'Admin & messages', startMin: 660, durationMin: 45, priority: 'medium' },
          { id: createId(), itemType: 'time_block', title: 'Midday break & walk', startMin: 750, durationMin: 60, priority: 'low' },
          { id: createId(), itemType: 'time_block', title: 'Deep work block II', startMin: 840, durationMin: 90, priority: 'high' },
          { id: createId(), itemType: 'task', title: 'Pick tomorrow Top 3 before closing laptop', priority: 'medium' },
        ],
      },
      {
        id: createId(),
        name: 'Slow Sunday Reset',
        description: 'Gentle weekly review, garden care, and recharge.',
        morningPrompt: 'What would make this coming week feel spacious?',
        items: [
          { id: createId(), itemType: 'task', title: 'Weekly review & calendar glance', priority: 'high', isTopThree: true },
          { id: createId(), itemType: 'task', title: 'Hydrate, stretch & unplug for 2 hours', priority: 'medium' },
          { id: createId(), itemType: 'time_block', title: 'Plan upcoming week', startMin: 600, durationMin: 60, priority: 'high' },
        ],
      },
    ],
    focusGoals: [
      {
        id: createId(),
        area: 'BUSINESS',
        headline: 'Launch Slate v1 SaaS',
        progress: 67,
        color: '#34D399',
        milestone: '100 beta desktop users',
        subMilestones: [
          { id: createId(), title: 'Ship local-first MVP', done: true },
          { id: createId(), title: 'Connect Supabase sync', done: true },
          { id: createId(), title: 'Open desktop beta waitlist', done: false },
        ],
      },
      {
        id: createId(),
        area: 'HEALTH',
        headline: 'Consistent energy & sleep',
        progress: 67,
        color: '#38BDF8',
        milestone: '7.5h avg · 5x move/wk',
        subMilestones: [
          { id: createId(), title: 'Morning walk 5x/week', done: true },
          { id: createId(), title: 'No phone after 10:30 PM', done: true },
          { id: createId(), title: 'Half marathon base plan', done: false },
        ],
      },
      {
        id: createId(),
        area: 'READING',
        headline: '24 books this year',
        progress: 50,
        color: '#F59E0B',
        milestone: '20 pages every night',
        subMilestones: [
          { id: createId(), title: 'Finish Atomic Habits', done: true },
          { id: createId(), title: 'Read 12 books by June', done: false },
        ],
      },
      {
        id: createId(),
        area: 'TRAVEL',
        headline: '2 slow restorative trips',
        progress: 33,
        color: '#A78BFA',
        milestone: 'Book autumn coast week',
        subMilestones: [
          { id: createId(), title: 'Pick spring destination', done: true },
          { id: createId(), title: 'Book flights & stay', done: false },
          { id: createId(), title: 'Take 1 unplugged week', done: false },
        ],
      },
      {
        id: createId(),
        area: 'FINANCE',
        headline: '12-month calm runway',
        progress: 100,
        color: '#60A5FA',
        milestone: 'Automate monthly transfer',
        subMilestones: [
          { id: createId(), title: 'Review recurring spend', done: true },
          { id: createId(), title: 'Automate index transfer', done: true },
        ],
      },
    ],
    books: [
      {
        id: createId(),
        title: 'Atomic Habits',
        author: 'James Clear',
        status: 'reading',
        pagesRead: 112,
        totalPages: 320,
        coverFrom: '#0f172a',
        coverTo: '#34d399',
        rating: 5,
        note: 'Systems beat goals—make the cue obvious.',
        isActive: true,
        createdAt: now,
      },
      {
        id: createId(),
        title: 'Deep Work',
        author: 'Cal Newport',
        status: 'finished',
        pagesRead: 296,
        totalPages: 296,
        coverFrom: '#1e1b4b',
        coverTo: '#a78bfa',
        rating: 5,
        note: 'Schedule every minute of your focus blocks.',
        finishedAt: addDays(today, -6),
        createdAt: now,
      },
      {
        id: createId(),
        title: 'Make Time',
        author: 'Jake Knapp & John Zeratsky',
        status: 'reading',
        pagesRead: 64,
        totalPages: 288,
        coverFrom: '#3b2410',
        coverTo: '#f59e0b',
        rating: 4,
        note: 'Pick one daily Highlight before opening email.',
        createdAt: now,
      },
      {
        id: createId(),
        title: 'The Creative Act',
        author: 'Rick Rubin',
        status: 'queued',
        pagesRead: 0,
        totalPages: 432,
        coverFrom: '#183226',
        coverTo: '#86efac',
        rating: null,
        note: 'For slow Sunday mornings.',
        createdAt: now,
      },
    ],
    calendarConnections: [],
    externalEvents: [],
    lastWeeklyReviewAt: null,
    outbox: [],
    lastSyncedAt: null,
  };
}

function normalizeTheme(id: string): ThemeId {
  if (THEMES.some((t) => t.id === id)) return id as ThemeId;
  const legacyMap: Record<string, ThemeId> = {
    'obsidian-os': 'midnight-mint',
    'plum-twilight': 'obsidian-violet',
    'morning-sky': 'offwhite-cobalt',
    'emerald-glass': 'midnight-mint',
    'frost-minimal': 'offwhite-cobalt',
  };
  return legacyMap[id] ?? 'midnight-mint';
}

export function loadState(): PlannerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return buildSeedState();
    const parsed = JSON.parse(raw) as PlannerState;
    if (!parsed || !parsed.profile || !Array.isArray(parsed.tasks)) {
      return buildSeedState();
    }
    return {
      ...parsed,
      authUser: parsed.authUser ?? null,
      profile: {
        ...parsed.profile,
        theme: normalizeTheme(parsed.profile.theme),
        shaderStyle: parsed.profile.shaderStyle ?? 'mesh',
        shaderSpeed: parsed.profile.shaderSpeed ?? 0.28,
        glassOpacity:
          parsed.profile.glassOpacity === undefined || parsed.profile.glassOpacity === 0.82
            ? 0.38
            : parsed.profile.glassOpacity,
        soundEnabled: parsed.profile.soundEnabled ?? true,
        focusYearTitle: parsed.profile.focusYearTitle || '2027 FOCUS',
        hasCompletedOnboarding: parsed.profile.hasCompletedOnboarding ?? true,
      },
      focusGoals: parsed.focusGoals ?? buildSeedState().focusGoals,
      books: parsed.books ?? buildSeedState().books,
      calendarConnections: parsed.calendarConnections ?? [],
      externalEvents: parsed.externalEvents ?? [],
      lastWeeklyReviewAt: parsed.lastWeeklyReviewAt ?? null,
    };
  } catch {
    return buildSeedState();
  }
}

export function saveState(state: PlannerState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function clearStoredState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('dayframe_state_v2');
  } catch {
    // ignore storage errors
  }
}

export function exportAsJson(state: PlannerState): string {
  return JSON.stringify(state, null, 2);
}

export function exportAsMarkdown(state: PlannerState): string {
  const lines: string[] = [
    `# Slate Export`,
    `Exported: ${new Date().toISOString()}`,
    '',
    `## Tasks`,
  ];
  state.tasks
    .filter((t) => !t.deletedAt)
    .forEach((t) => {
      lines.push(
        `- [${t.status === 'done' ? 'x' : ' '}] ${t.isTopThree ? '★ ' : ''}${t.title} ${
          t.scheduledDate ? `(${t.scheduledDate})` : '(Inbox)'
        }`
      );
    });
  lines.push('', `## Journals`);
  state.journals.forEach((j) => {
    lines.push(
      `### ${j.localDate}${j.mood ? ` (Mood: ${j.mood}/5)` : ''}${
        j.energy ? ` (Energy: ${j.energy}/5)` : ''
      }${j.sleepHours ? ` (Sleep: ${j.sleepHours}h)` : ''}`,
      j.oneLineMemory ? `> ${j.oneLineMemory}` : '',
      j.morningIntention ? `**Morning intention:** ${j.morningIntention}` : '',
      j.eveningWins ? `**Evening wins:** ${j.eveningWins}` : '',
      ''
    );
  });
  return lines.join('\n');
}
