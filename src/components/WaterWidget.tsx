import { Droplets, Flame, Plus, Undo2 } from 'lucide-react';
import { formatTimeShort, formatWater } from '../lib/date';
import type { WaterLog, WaterUnit } from '../types/planner';
import { ProgressRing } from './ProgressRing';

interface WaterWidgetProps {
  logs: WaterLog[];
  goalMl: number;
  unit: WaterUnit;
  presetsMl: number[];
  streakCount: number;
  onAddWater: (amountMl: number) => void;
  onUndoLast: () => void;
}

export function WaterWidget({
  logs,
  goalMl,
  unit,
  presetsMl,
  streakCount,
  onAddWater,
  onUndoLast,
}: WaterWidgetProps) {
  const activeLogs = logs
    .filter((l) => !l.deletedAt)
    .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
  const totalMl = activeLogs.reduce((sum, l) => sum + l.amountMl, 0);
  const percent = Math.min(100, Math.round((totalMl / goalMl) * 100));
  const goalMet = totalMl >= goalMl;

  return (
    <section className="theme-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Droplets className="h-4 w-4 text-water" />
          <h3 className="text-sm font-semibold">Hydration</h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-water/10 px-2 py-0.5 text-[11px] font-medium text-water">
          <Flame className="h-3 w-3" /> {streakCount}d
        </span>
      </div>

      <div className="flex items-center gap-4">
        <ProgressRing percent={percent} size={74} strokeWidth={7} colorClass="text-water">
          <div className="text-center leading-tight">
            <div className="text-sm font-bold">{percent}%</div>
          </div>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold leading-tight">
            {formatWater(totalMl, unit)}
          </div>
          <div className="text-xs text-muted">of {formatWater(goalMl, unit)} goal</div>
          {goalMet ? (
            <div className="mt-1 text-[11px] font-medium text-success">
              Daily goal reached — streak locked!
            </div>
          ) : (
            <div className="mt-1 text-[11px] text-muted">
              {formatWater(goalMl - totalMl, unit)} remaining
            </div>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex items-center gap-2">
        {presetsMl.map((amount) => (
          <button
            key={amount}
            type="button"
            onClick={() => onAddWater(amount)}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-water/30 bg-water/10 px-2.5 py-2 text-xs font-semibold text-water transition hover:bg-water/20 active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            {formatWater(amount, unit)}
          </button>
        ))}
        <button
          type="button"
          onClick={onUndoLast}
          disabled={activeLogs.length === 0}
          title="Undo last water log"
          className="rounded-xl border border-border bg-bg p-2 text-muted transition hover:bg-surface-2 hover:text-text disabled:opacity-40"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {activeLogs.length > 0 && (
        <div className="mt-3 max-h-24 space-y-1 overflow-y-auto border-t border-border/70 pt-2.5">
          {activeLogs.slice(0, 4).map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between text-[11px] text-muted"
            >
              <span className="font-medium text-text">+{formatWater(log.amountMl, unit)}</span>
              <span>{formatTimeShort(log.loggedAt)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
