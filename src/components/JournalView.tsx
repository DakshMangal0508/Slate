import { BookOpen, CheckCircle2, MoonStar } from 'lucide-react';
import { useState } from 'react';
import { formatLongDate, formatShortDate } from '../lib/date';
import type { DailyJournal } from '../types/planner';
import { SpotlightCard } from './SpotlightCard';

interface JournalViewProps {
  journals: DailyJournal[];
  logicalToday: string;
  onUpdateJournal: (date: string, patch: Partial<DailyJournal>) => void;
  onOpenCloseDay: () => void;
}

const MOODS = [
  { value: 1, label: 'Rough', emoji: '😔', color: '#64748b' },
  { value: 2, label: 'Low', emoji: '😕', color: '#8b9cc4' },
  { value: 3, label: 'Okay', emoji: '😐', color: '#c6a7ff' },
  { value: 4, label: 'Good', emoji: '🙂', color: '#f7b199' },
  { value: 5, label: 'Great', emoji: '😄', color: '#f0b35e' },
];

/**
 * Reel 1-inspired "How are you, really?" Journal view with glowing mood ring,
 * Energy slider, Three Good Things, and warm amber/peach/coral mood heatmap calendar.
 */
export function JournalView({
  journals,
  logicalToday,
  onUpdateJournal,
  onOpenCloseDay,
}: JournalViewProps) {
  const [activeDate, setActiveDate] = useState(logicalToday);
  const current = journals.find((j) => j.localDate === activeDate);
  const threeGood: [string, string, string] = current?.threeGoodThings ?? ['', '', ''];

  // Build 30-day calendar heatmap grid
  const activeDt = new Date(`${logicalToday}T12:00:00`);
  const year = activeDt.getFullYear();
  const month = activeDt.getMonth();
  const monthName = activeDt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();
  const pad = (n: number) => String(n).padStart(2, '0');

  const moodCounts = MOODS.map((m) => ({
    ...m,
    count: journals.filter((j) => j.mood === m.value).length,
  }));

  const updateThreeGood = (idx: 0 | 1 | 2, val: string) => {
    const next: [string, string, string] = [...threeGood] as [string, string, string];
    next[idx] = val;
    onUpdateJournal(activeDate, { threeGoodThings: next });
  };

  return (
    <div className="space-y-5 overflow-y-auto pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
            Daily Reflection
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">
            How are you, <span className="italic text-accent">really?</span>
          </h1>
        </div>
        <button type="button" onClick={onOpenCloseDay} className="btn-primary text-xs">
          <MoonStar className="h-3.5 w-3.5" /> Close Day Ritual
        </button>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Today / Selected reflection card */}
        <SpotlightCard className="space-y-5 p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-accent" />
              <span className="font-serif text-lg font-semibold">
                {activeDate === logicalToday ? 'Today · ' : ''}
                {formatLongDate(activeDate)}
              </span>
            </div>
            {current?.dayClosedAt && (
              <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-[11px] font-semibold text-success">
                <CheckCircle2 className="h-3.5 w-3.5" /> Day closed
              </span>
            )}
          </div>

          {/* Glowing Emoji Mood Ring */}
          <div>
            <div className="mb-2 text-xs font-medium text-muted">Mood</div>
            <div className="flex flex-wrap items-center gap-2.5">
              {MOODS.map((m) => {
                const active = current?.mood === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => onUpdateJournal(activeDate, { mood: m.value })}
                    className={`flex flex-1 min-w-[60px] flex-col items-center gap-1 rounded-2xl border py-2.5 transition ${
                      active
                        ? 'scale-105 bg-accent-soft/60 text-text'
                        : 'border-border/70 bg-bg/60 text-muted hover:border-border'
                    }`}
                    style={
                      active
                        ? {
                            borderColor: m.color,
                            boxShadow: `0 0 20px -4px ${m.color}`,
                          }
                        : undefined
                    }
                  >
                    <span className="text-xl">{m.emoji}</span>
                    <span className="text-[10px] font-semibold">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Energy Slider */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-muted">Energy</span>
              <span className="tabular font-semibold text-accent">
                {current?.energy ?? 3} / 5
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={current?.energy ?? 3}
              onChange={(e) =>
                onUpdateJournal(activeDate, { energy: Number(e.target.value) })
              }
              className="w-full cursor-pointer accent-[rgb(var(--color-accent))]"
            />
          </div>

          {/* Three good things */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-muted">Three good things</div>
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-2.5">
                <span className="tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">
                  {i + 1}
                </span>
                <input
                  value={threeGood[i]}
                  onChange={(e) => updateThreeGood(i as 0 | 1 | 2, e.target.value)}
                  placeholder={
                    i === 0
                      ? 'Something small that made you smile...'
                      : i === 1
                      ? 'A moment you stayed present...'
                      : 'A win worth keeping...'
                  }
                  className="input-field py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          {/* On your mind */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              On your mind
            </label>
            <textarea
              rows={4}
              value={current?.freeformNotes ?? ''}
              onChange={(e) =>
                onUpdateJournal(activeDate, { freeformNotes: e.target.value })
              }
              placeholder="Write freely without editing..."
              className="input-field text-xs leading-relaxed"
            />
          </div>
        </SpotlightCard>

        {/* Right: Warm Mood Calendar Heatmap + Breakdown */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <SpotlightCard className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold">{monthName}</h2>
              <span className="text-[11px] text-muted">Tap a day to read</span>
            </div>
            <div className="mb-1.5 grid grid-cols-7 text-center text-[10px] font-medium text-muted">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                <span key={idx}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstDow }).map((_, i) => (
                <div key={`pad-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const dayNum = i + 1;
                const dStr = `${year}-${pad(month + 1)}-${pad(dayNum)}`;
                const entry = journals.find((j) => j.localDate === dStr);
                const moodObj = MOODS.find((m) => m.value === entry?.mood);
                const selected = dStr === activeDate;
                return (
                  <button
                    key={dStr}
                    type="button"
                    onClick={() => setActiveDate(dStr)}
                    className={`tabular flex aspect-square items-center justify-center rounded-xl border text-xs font-semibold transition hover:scale-105 ${
                      selected ? 'ring-2 ring-accent' : 'border-border/60'
                    }`}
                    style={{
                      backgroundColor: moodObj ? `${moodObj.color}42` : 'rgb(var(--color-bg) / 0.6)',
                      borderColor: moodObj ? `${moodObj.color}88` : undefined,
                      color: moodObj ? 'rgb(var(--color-text))' : 'rgb(var(--color-muted))',
                    }}
                    title={moodObj ? `${formatShortDate(dStr)} · ${moodObj.label}` : formatShortDate(dStr)}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </SpotlightCard>

          <SpotlightCard className="p-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
              Mood Snapshot
            </h3>
            <div className="space-y-2">
              {moodCounts.map((m) => {
                const max = Math.max(1, ...moodCounts.map((x) => x.count));
                return (
                  <div key={m.value} className="flex items-center gap-2.5 text-xs">
                    <span className="w-5 text-base">{m.emoji}</span>
                    <span className="w-12 text-muted">{m.label}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${(m.count / max) * 100}%`,
                          backgroundColor: m.color,
                        }}
                      />
                    </div>
                    <span className="tabular w-5 text-right font-semibold">{m.count}</span>
                  </div>
                );
              })}
            </div>
          </SpotlightCard>
        </div>
      </div>
    </div>
  );
}
