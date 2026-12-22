import { Calendar, Check, ChevronLeft, ChevronRight, Plus, Sun } from 'lucide-react';
import { useState } from 'react';
import { addDays, formatMinutes, formatShortDate } from '../lib/date';
import type { PlannerState, TimeBlock } from '../types/planner';
import { SpotlightCard } from './SpotlightCard';

interface WeekViewProps {
  state: PlannerState;
  logicalToday: string;
  onUpdateBlock: (id: string, patch: Partial<TimeBlock>) => void;
  onCreateBlock: (localDate: string, title: string, startMin: number, durationMin: number) => void;
  onToggleBlockComplete: (id: string) => void;
  onOpenDay: (dateStr: string) => void;
  onOpenSundayReset: () => void;
}

const HOUR_H = 44;

/**
 * Reel 2-inspired multi-day drag-and-drop time-blocking view with "THE WEEK IN NUMBERS" bar.
 */
export function WeekView({
  state,
  logicalToday,
  onUpdateBlock,
  onCreateBlock,
  onToggleBlockComplete,
  onOpenDay,
  onOpenSundayReset,
}: WeekViewProps) {
  const [anchorOffset, setAnchorOffset] = useState(0);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const startDate = addDays(logicalToday, anchorOffset - 1);
  const days = Array.from({ length: 5 }, (_, i) => addDays(startDate, i));
  const hours = Array.from({ length: 13 }, (_, i) => 7 + i); // 7 AM to 7 PM

  const dayBlocks = (d: string) =>
    state.timeBlocks.filter((b) => !b.deletedAt && b.localDate === d);

  const totalWeekFocusMin = days
    .flatMap(dayBlocks)
    .reduce((sum, b) => sum + b.durationMin, 0);
  const totalWeekCompletedBlocks = days
    .flatMap(dayBlocks)
    .filter((b) => b.isCompleted).length;
  const totalWeekTasksDone = state.tasks.filter(
    (t) => !t.deletedAt && t.scheduledDate && days.includes(t.scheduledDate) && t.status === 'done'
  ).length;
  const totalWeekWaterL = (
    state.waterLogs
      .filter((w) => !w.deletedAt && days.includes(w.localDate))
      .reduce((sum, w) => sum + w.amountMl, 0) / 1000
  ).toFixed(1);

  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden pb-2">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {formatShortDate(days[0])} — {formatShortDate(days[days.length - 1])}
          </h1>
          <p className="text-xs text-muted">
            Drag any glowing block across days or hours · click an empty slot to add.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAnchorOffset((o) => o - 5)}
            className="btn-ghost p-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchorOffset(0)}
            className="btn-ghost text-xs"
          >
            This week
          </button>
          <button
            type="button"
            onClick={onOpenSundayReset}
            className="btn-primary px-3 py-1.5 text-xs"
          >
            <Sun className="h-3.5 w-3.5" /> Sunday Reset
          </button>
          <button
            type="button"
            onClick={() => setAnchorOffset((o) => o + 5)}
            className="btn-ghost p-2"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Multi-day grid */}
      <SpotlightCard className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Column headers */}
        <div className="grid shrink-0 grid-cols-[56px_repeat(5,1fr)] border-b border-border/80 bg-bg/40">
          <div />
          {days.map((d) => {
            const isToday = d === logicalToday;
            const dt = new Date(`${d}T12:00:00`);
            return (
              <button
                key={d}
                type="button"
                onClick={() => onOpenDay(d)}
                className={`border-l border-border/70 px-3 py-2.5 text-left transition hover:bg-surface-2/60 ${
                  isToday ? 'bg-accent-soft/45' : ''
                }`}
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  {dt.toLocaleDateString(undefined, { weekday: 'short' })}
                </div>
                <div
                  className={`tabular text-lg font-bold ${
                    isToday ? 'text-accent' : 'text-text'
                  }`}
                >
                  {dt.getDate()}
                </div>
              </button>
            );
          })}
        </div>

        {/* Scrollable hourly canvas */}
        <div className="flex-1 overflow-y-auto">
          <div
            className="grid grid-cols-[56px_repeat(5,1fr)]"
            style={{ height: hours.length * HOUR_H }}
          >
            {/* Hour ruler */}
            <div className="select-none pr-2 text-right">
              {hours.map((h) => (
                <div
                  key={h}
                  className="pt-0.5 text-[10px] font-medium text-muted"
                  style={{ height: HOUR_H }}
                >
                  {formatMinutes(h * 60)}
                </div>
              ))}
            </div>

            {/* Day columns */}
            {days.map((d) => {
              const blocks = dayBlocks(d);
              return (
                <div
                  key={d}
                  className={`relative border-l border-border/70 ${
                    d === logicalToday ? 'bg-accent-soft/15' : ''
                  }`}
                >
                  {hours.map((h) => {
                    const key = `${d}-${h}`;
                    const activeDrop = dropTarget === key;
                    return (
                      <div
                        key={h}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDropTarget(key);
                        }}
                        onDragLeave={() => setDropTarget(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDropTarget(null);
                          const blockId = e.dataTransfer.getData('application/slate-block');
                          if (blockId) {
                            onUpdateBlock(blockId, { localDate: d, startMin: h * 60 });
                          }
                        }}
                        onClick={() => onCreateBlock(d, 'Focus sprint', h * 60, 60)}
                        className={`group cursor-pointer border-t border-border/50 transition ${
                          activeDrop ? 'bg-water/20' : 'hover:bg-surface-2/40'
                        }`}
                        style={{ height: HOUR_H }}
                      >
                        <Plus className="ml-1.5 mt-1 h-3 w-3 text-muted opacity-0 group-hover:opacity-60" />
                      </div>
                    );
                  })}

                  {state.externalEvents
                    .filter((ev) => ev.localDate === d && !ev.isAllDay)
                    .map((ev) => {
                      const top = ((ev.startMin - 7 * 60) / 60) * HOUR_H;
                      const height = Math.max(22, (ev.durationMin / 60) * HOUR_H);
                      if (top + height < 0 || top > hours.length * HOUR_H) return null;
                      return (
                        <div
                          key={`ext-${ev.id}`}
                          style={{
                            top: Math.max(0, top),
                            height,
                            borderColor: `${ev.color}88`,
                            backgroundColor: `${ev.color}1a`,
                          }}
                          className="pointer-events-none absolute left-1.5 right-1.5 z-[5] flex flex-col justify-center overflow-hidden rounded-lg border border-dashed px-2 py-0.5 text-[10px]"
                        >
                          <div className="flex items-center gap-1 truncate font-semibold text-text/85">
                            <Calendar className="h-2.5 w-2.5 shrink-0" style={{ color: ev.color }} />
                            <span className="truncate">{ev.title}</span>
                          </div>
                        </div>
                      );
                    })}

                  {blocks.map((block) => {
                    const top = ((block.startMin - 7 * 60) / 60) * HOUR_H;
                    const height = Math.max(26, (block.durationMin / 60) * HOUR_H);
                    if (top + height < 0 || top > hours.length * HOUR_H) return null;
                    return (
                      <div
                        key={block.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/slate-block', block.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBlockComplete(block.id);
                        }}
                        style={{ top: Math.max(0, top), height }}
                        className={`absolute left-1.5 right-1.5 z-10 flex cursor-grab flex-col justify-center overflow-hidden rounded-xl border px-2 py-1 text-[11px] backdrop-blur-md transition active:cursor-grabbing ${
                          block.isCompleted
                            ? 'border-success/45 bg-success/15 text-text opacity-75'
                            : 'border-water/45 bg-water/15 text-text shadow-[0_0_16px_-4px_rgba(110,168,255,0.4)] hover:border-accent/60'
                        }`}
                      >
                        <div className="flex items-center gap-1 font-semibold leading-tight">
                          {block.isCompleted && <Check className="h-3 w-3 shrink-0 text-success" />}
                          <span className="truncate">{block.title}</span>
                        </div>
                        <div className="tabular text-[9px] text-muted">
                          {formatMinutes(block.startMin)} · {block.durationMin}m
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </SpotlightCard>

      {/* THE WEEK IN NUMBERS bar (Reel 2) */}
      <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-4">
        <SpotlightCard className="px-4 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            Week Focus
          </div>
          <div className="tabular text-lg font-bold text-accent">
            {(totalWeekFocusMin / 60).toFixed(1)}h
          </div>
        </SpotlightCard>
        <SpotlightCard className="px-4 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            Blocks Done
          </div>
          <div className="tabular text-lg font-bold">{totalWeekCompletedBlocks}</div>
        </SpotlightCard>
        <SpotlightCard className="px-4 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            Tasks Shipped
          </div>
          <div className="tabular text-lg font-bold text-success">{totalWeekTasksDone}</div>
        </SpotlightCard>
        <SpotlightCard className="px-4 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            Total Water
          </div>
          <div className="tabular text-lg font-bold text-water">{totalWeekWaterL} L</div>
        </SpotlightCard>
      </div>
    </div>
  );
}
