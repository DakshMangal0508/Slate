import { motion } from 'motion/react';
import { Droplets, Flame, Plus, Undo2 } from 'lucide-react';
import { formatWater } from '../lib/date';
import type { WaterLog, WaterUnit } from '../types/planner';
import { SpotlightCard } from './SpotlightCard';

interface LiquidWaterCardProps {
  logs: WaterLog[];
  goalMl: number;
  unit: WaterUnit;
  presetsMl: number[];
  streakCount: number;
  waterColor: string;
  onAddWater: (amountMl: number) => void;
  onUndoLast: () => void;
}

/**
 * Reel 2-inspired animated liquid water vessel with 8-dot progress gauge.
 */
export function LiquidWaterCard({
  logs,
  goalMl,
  unit,
  presetsMl,
  streakCount,
  waterColor,
  onAddWater,
  onUndoLast,
}: LiquidWaterCardProps) {
  const activeLogs = logs.filter((l) => !l.deletedAt);
  const totalMl = activeLogs.reduce((sum, l) => sum + l.amountMl, 0);
  const ratio = Math.min(1, totalMl / Math.max(1, goalMl));
  const percent = Math.round(ratio * 100);
  const dotsTotal = 8;
  const dotsFilled = Math.round(ratio * dotsTotal);

  return (
    <SpotlightCard className="p-4" spotlightColor={`${waterColor}26`}>
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
            <Droplets className="h-3.5 w-3.5 text-water" /> Hydration
          </div>
          <div className="tabular mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight">
              {formatWater(totalMl, unit)}
            </span>
            <span className="text-xs text-muted">/ {formatWater(goalMl, unit)}</span>
          </div>
        </div>
        <span className="tabular inline-flex items-center gap-1 rounded-full bg-water/15 px-2 py-0.5 text-[11px] font-semibold text-water">
          <Flame className="h-3 w-3" /> {streakCount}d
        </span>
      </div>

      <div className="mt-3.5 flex items-center gap-4">
        {/* Animated liquid vessel */}
        <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-2xl border border-water/35 bg-bg/70 shadow-inner">
          <motion.div
            initial={false}
            animate={{ height: `${Math.max(4, percent)}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 18 }}
            className="absolute bottom-0 left-0 right-0"
            style={{
              background: `linear-gradient(180deg, ${waterColor}cc 0%, ${waterColor}88 60%, ${waterColor}55 100%)`,
              boxShadow: `0 -6px 18px ${waterColor}55`,
            }}
          >
            {/* Soft liquid shimmer crest */}
            <motion.div
              animate={{ x: ['-25%', '25%', '-25%'] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-2 left-0 right-0 h-3 rounded-full bg-white/35 blur-[2px]"
            />
          </motion.div>
          <div className="tabular relative z-10 flex h-full items-center justify-center text-xs font-bold text-text drop-shadow">
            {percent}%
          </div>
        </div>

        {/* 8-dot indicator + quick-add pills */}
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: dotsTotal }).map((_, i) => (
              <motion.span
                key={i}
                initial={false}
                animate={{
                  scale: i < dotsFilled ? 1 : 0.85,
                  opacity: i < dotsFilled ? 1 : 0.25,
                }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className="h-2.5 flex-1 rounded-full"
                style={{ backgroundColor: i < dotsFilled ? waterColor : 'rgb(var(--color-muted))' }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {presetsMl.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => onAddWater(amount)}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-water/35 bg-water/10 px-2 py-2 text-xs font-semibold text-water transition hover:bg-water/20 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                {formatWater(amount, unit)}
              </button>
            ))}
            <button
              type="button"
              onClick={onUndoLast}
              disabled={activeLogs.length === 0}
              className="rounded-xl border border-border bg-bg/80 p-2 text-muted transition hover:bg-surface-2 hover:text-text disabled:opacity-35"
              title="Undo last water log"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}
