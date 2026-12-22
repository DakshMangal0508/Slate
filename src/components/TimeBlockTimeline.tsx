import { Calendar, CalendarCheck2, Check, Play, Plus, Trash2, UploadCloud } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatMinutes } from '../lib/date';
import type { ExternalCalendarEvent, Task, TimeBlock } from '../types/planner';

const HOUR_HEIGHT = 60; // px per hour (1px = 1min!)
const SNAP_MINUTES = 15;

const BLOCK_COLOR_CLASSES: Record<string, string> = {
  accent: 'border-accent/45 bg-accent-soft/90 text-text',
  water: 'border-water/45 bg-water/15 text-text',
  success: 'border-success/45 bg-success/15 text-text',
  warn: 'border-warn/45 bg-warn/15 text-text',
};

const BLOCK_DOT_CLASSES: Record<string, string> = {
  accent: 'bg-accent',
  water: 'bg-water',
  success: 'bg-success',
  warn: 'bg-warn',
};

interface TimeBlockTimelineProps {
  localDate: string;
  isToday: boolean;
  startHour: number;
  endHour: number;
  blocks: TimeBlock[];
  externalEvents?: ExternalCalendarEvent[];
  onCreateBlock: (input: {
    title: string;
    startMin: number;
    durationMin: number;
    taskId?: string;
    color?: string;
  }) => void;
  onUpdateBlock: (id: string, patch: Partial<TimeBlock>) => void;
  onDeleteBlock: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onStartFocus?: (block: TimeBlock) => void;
  canPushToCalendar?: boolean;
  onPushBlockToCalendar?: (block: TimeBlock) => void;
}

export function TimeBlockTimeline({
  localDate,
  isToday,
  startHour,
  endHour,
  blocks,
  externalEvents = [],
  onCreateBlock,
  onUpdateBlock,
  onDeleteBlock,
  onToggleComplete,
  onStartFocus,
  canPushToCalendar = false,
  onPushBlockToCalendar,
}: TimeBlockTimelineProps) {
  const [nowMinutes, setNowMinutes] = useState(() => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  });
  const [quickSlotMin, setQuickSlotMin] = useState<number | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickColor, setQuickColor] = useState('accent');
  const [dragOverMin, setDragOverMin] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      const n = new Date();
      setNowMinutes(n.getHours() * 60 + n.getMinutes());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const dayBlocks = blocks.filter((b) => !b.deletedAt && b.localDate === localDate);
  const dayExternalEvents = externalEvents.filter((ev) => ev.localDate === localDate && !ev.isAllDay);
  const allDayExternal = externalEvents.filter((ev) => ev.localDate === localDate && ev.isAllDay);
  const totalHeight = hours.length * HOUR_HEIGHT;

  const snap = (mins: number) => Math.round(mins / SNAP_MINUTES) * SNAP_MINUTES;

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickSlotMin === null || !quickTitle.trim()) return;
    onCreateBlock({
      title: quickTitle.trim(),
      startMin: quickSlotMin,
      durationMin: 60,
      color: quickColor,
    });
    setQuickTitle('');
    setQuickSlotMin(null);
  };

  const handleDropOnHour = (e: React.DragEvent, hour: number) => {
    e.preventDefault();
    setDragOverMin(null);
    const taskRaw = e.dataTransfer.getData('application/slate-task');
    const blockId = e.dataTransfer.getData('application/slate-block');
    const startMin = Math.max(startHour * 60, Math.min(endHour * 60 - 30, hour * 60));

    if (blockId) {
      onUpdateBlock(blockId, { startMin });
      return;
    }

    if (taskRaw) {
      try {
        const task = JSON.parse(taskRaw) as Task;
        onCreateBlock({
          title: task.title,
          startMin,
          durationMin: task.estimatedMinutes || 60,
          taskId: task.id,
          color: task.isTopThree ? 'accent' : 'water',
        });
      } catch {
        // ignore invalid payload
      }
    }
  };

  const resizeCleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    return () => {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    };
  }, []);

  const startResize = (e: React.PointerEvent, block: TimeBlock) => {
    e.stopPropagation();
    e.preventDefault();
    resizeCleanupRef.current?.();
    const startY = e.clientY;
    const initialDuration = block.durationMin;
    let lastCommitted = initialDuration;

    const onMove = (moveEvent: PointerEvent) => {
      const deltaPx = moveEvent.clientY - startY;
      const nextDuration = Math.max(30, Math.min(360, snap(initialDuration + deltaPx)));
      if (nextDuration !== lastCommitted) {
        lastCommitted = nextDuration;
        onUpdateBlock(block.id, { durationMin: nextDuration });
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      resizeCleanupRef.current = null;
    };

    const onUp = () => cleanup();
    resizeCleanupRef.current = cleanup;

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const showNowLine =
    isToday && nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60;
  const nowTop = nowMinutes - startHour * 60;

  return (
    <section className="theme-card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Time Blocking</h2>
          <p className="text-[11px] text-muted">
            Click an hour to add · drag tasks here · pull bottom edge to resize
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const defaultSlot = Math.max(
              startHour * 60,
              Math.min(endHour * 60 - 60, Math.ceil(nowMinutes / 60) * 60)
            );
            setQuickSlotMin(defaultSlot);
          }}
          className="btn-ghost px-2.5 py-1 text-xs"
        >
          <Plus className="h-3.5 w-3.5" /> Block
        </button>
      </div>

      {/* Inline quick creator bar when a slot is selected */}
      {quickSlotMin !== null && (
        <form
          onSubmit={handleQuickCreate}
          className="flex flex-wrap items-center gap-2 border-b border-border bg-accent-soft/40 px-4 py-2.5"
        >
          <span className="rounded-lg bg-surface px-2 py-1 text-[11px] font-semibold text-accent">
            {formatMinutes(quickSlotMin)}
          </span>
          <input
            autoFocus
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Focus block title..."
            className="input-field min-w-[160px] flex-1 py-1.5 text-xs"
          />
          <div className="flex items-center gap-1">
            {(['accent', 'water', 'success', 'warn'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setQuickColor(c)}
                className={`h-5 w-5 rounded-full border-2 ${BLOCK_DOT_CLASSES[c]} ${
                  quickColor === c ? 'border-text scale-110' : 'border-transparent opacity-70'
                }`}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>
          <button type="submit" className="btn-primary py-1.5 text-xs">
            Add
          </button>
          <button
            type="button"
            onClick={() => setQuickSlotMin(null)}
            className="text-xs text-muted hover:text-text"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Read-only all-day calendar events strip */}
      {allDayExternal.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-border/60 bg-bg/35 px-4 py-2">
          {allDayExternal.map((ev) => (
            <span
              key={ev.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-dashed px-2.5 py-0.5 text-[10px] font-medium text-text"
              style={{ borderColor: `${ev.color}99`, backgroundColor: `${ev.color}18` }}
            >
              <Calendar className="h-3 w-3" style={{ color: ev.color }} />
              {ev.title} (All day)
            </span>
          ))}
        </div>
      )}

      {/* Scrollable hourly grid */}
      <div ref={containerRef} className="relative flex-1 overflow-y-auto px-3 py-3">
        <div className="relative flex" style={{ height: totalHeight }}>
          {/* Hour labels */}
          <div className="w-14 shrink-0 select-none pr-2 text-right">
            {hours.map((hour) => (
              <div
                key={hour}
                className="-mt-2 text-[11px] font-medium text-muted"
                style={{ height: HOUR_HEIGHT }}
              >
                {formatMinutes(hour * 60)}
              </div>
            ))}
          </div>

          {/* Grid canvas */}
          <div className="relative flex-1 border-l border-border/80">
            {hours.map((hour) => {
              const isDropTarget = dragOverMin === hour * 60;
              return (
                <div
                  key={hour}
                  onClick={() => setQuickSlotMin(hour * 60)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverMin(hour * 60);
                  }}
                  onDragLeave={() => setDragOverMin(null)}
                  onDrop={(e) => handleDropOnHour(e, hour)}
                  className={`cursor-pointer border-t border-border/60 transition-colors hover:bg-surface-2/50 ${
                    isDropTarget ? 'bg-accent-soft/60' : ''
                  }`}
                  style={{ height: HOUR_HEIGHT }}
                />
              );
            })}

            {/* Current time line */}
            {showNowLine && (
              <div
                className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
                style={{ top: nowTop }}
              >
                <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-accent shadow-sm" />
                <div className="h-[2px] flex-1 bg-accent/80" />
              </div>
            )}

            {/* Read-only synced Google / external calendar events */}
            {dayExternalEvents.map((ev) => {
              const top = ev.startMin - startHour * 60;
              const height = Math.max(26, ev.durationMin);
              if (top + height < 0 || top > totalHeight) return null;
              return (
                <div
                  key={`ext-${ev.id}`}
                  style={{
                    top: Math.max(0, top),
                    height,
                    borderColor: `${ev.color}88`,
                    backgroundColor: `${ev.color}1a`,
                  }}
                  title="Synced calendar event (read-only)"
                  className="pointer-events-none absolute left-2 right-1 z-[5] flex flex-col justify-center overflow-hidden rounded-xl border border-dashed px-3 py-1 backdrop-blur-sm"
                >
                  <div className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-text/90">
                    <Calendar className="h-3 w-3 shrink-0" style={{ color: ev.color }} />
                    <span className="truncate">{ev.title}</span>
                  </div>
                  <div className="tabular text-[9px] text-muted">
                    {formatMinutes(ev.startMin)} – {formatMinutes(ev.startMin + ev.durationMin)}
                  </div>
                </div>
              );
            })}

            {/* Time blocks */}
            {dayBlocks.map((block) => {
              const top = block.startMin - startHour * 60;
              const height = Math.max(28, block.durationMin);
              const palette = BLOCK_COLOR_CLASSES[block.color] ?? BLOCK_COLOR_CLASSES.accent;
              return (
                <div
                  key={block.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/slate-block', block.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onClick={(e) => e.stopPropagation()}
                  style={{ top, height }}
                  className={`group absolute left-2 right-1 z-10 flex cursor-grab flex-col justify-between overflow-hidden rounded-xl border px-3 py-1.5 shadow-sm backdrop-blur-sm transition active:cursor-grabbing ${palette} ${
                    block.isCompleted ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleComplete(block.id)}
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                          block.isCompleted
                            ? 'border-success bg-success text-white'
                            : 'border-muted/60 bg-surface/80 hover:border-accent'
                        }`}
                        title="Mark focus block complete"
                      >
                        {block.isCompleted && <Check className="h-3 w-3" />}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`truncate text-xs font-semibold leading-snug ${
                            block.isCompleted ? 'line-through opacity-80' : ''
                          }`}
                        >
                          {block.title}
                        </div>
                        <div className="text-[10px] text-muted">
                          {formatMinutes(block.startMin)} –{' '}
                          {formatMinutes(block.startMin + block.durationMin)} ·{' '}
                          {block.durationMin}m
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                      {canPushToCalendar && onPushBlockToCalendar && (
                        <button
                          type="button"
                          onClick={() => onPushBlockToCalendar(block)}
                          className={`rounded-lg p-1.5 transition hover:bg-surface active:scale-90 ${
                            block.externalEventId ? 'text-success' : 'text-muted hover:text-water'
                          }`}
                          title={
                            block.externalEventId
                              ? 'Synced to calendar (click to update)'
                              : 'Push to connected calendar'
                          }
                        >
                          {block.externalEventId ? (
                            <CalendarCheck2 className="h-3.5 w-3.5" />
                          ) : (
                            <UploadCloud className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      {onStartFocus && (
                        <button
                          type="button"
                          onClick={() => onStartFocus(block)}
                          className="rounded-lg p-1.5 text-accent transition hover:bg-surface active:scale-90"
                          title="Start Focus Timer (Orb Mode)"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteBlock(block.id)}
                        className="rounded-lg p-1.5 text-muted transition hover:bg-surface hover:text-danger active:scale-90"
                        title="Delete block"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Resize handle */}
                  <div
                    onPointerDown={(e) => startResize(e, block)}
                    className="h-2 w-full cursor-ns-resize rounded-b-lg opacity-0 transition group-hover:opacity-100"
                    title="Drag to resize"
                  >
                    <div className="mx-auto mt-0.5 h-1 w-8 rounded-full bg-muted/50" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
