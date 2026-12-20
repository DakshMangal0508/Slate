import { motion } from 'motion/react';
import {
  Check,
  Circle,
  LayoutGrid,
  Orbit,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { createId } from '../lib/date';
import type { ThemeDefinition } from '../lib/themes';
import type { FocusGoal, FocusMilestone } from '../types/planner';
import {
  HoldToConfirmButton,
  PillGlideGroup,
  VelocityTiltCard,
} from './MicroInteractions';
import { ShaderBackdrop } from './ShaderBackdrop';
import { SpotlightCard } from './SpotlightCard';

interface FocusMapViewProps {
  yearTitle: string;
  goals: FocusGoal[];
  theme: ThemeDefinition;
  onUpdateYearTitle: (title: string) => void;
  onUpdateGoal: (id: string, patch: Partial<FocusGoal>) => void;
  onAddGoal: (area: string, headline: string, milestone: string, color: string) => void;
  onDeleteGoal: (id: string) => void;
}

const NODE_COLORS = [
  '#34D399',
  '#38BDF8',
  '#F59E0B',
  '#A78BFA',
  '#60A5FA',
  '#C2410C',
  '#166534',
  '#2563EB',
];

/**
 * Polar geometry inside a square 600x600 SVG stage so orbital rings stay
 * perfectly circular regardless of window width.
 */
function getOrbitCoords(index: number, total: number, radius = 212) {
  const startAngle = -Math.PI / 2;
  const angle = startAngle + (index * 2 * Math.PI) / Math.max(1, total);
  return {
    x: 300 + Math.cos(angle) * radius,
    y: 300 + Math.sin(angle) * radius,
  };
}

function GoalProgressRing({
  progress,
  color,
  size = 84,
  stroke = 4,
  children,
}: {
  progress: number;
  color: string;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, progress));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-border/70"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          style={{ filter: `drop-shadow(0 0 6px ${color}88)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}

export function FocusMapView({
  yearTitle,
  goals,
  theme,
  onUpdateYearTitle,
  onUpdateGoal,
  onAddGoal,
  onDeleteGoal,
}: FocusMapViewProps) {
  const [viewMode, setViewMode] = useState<'orbit' | 'grid'>('orbit');
  const [selectedId, setSelectedId] = useState<string>(goals[0]?.id ?? '');
  const [editingTitle, setEditingTitle] = useState(false);
  const [newMilestone, setNewMilestone] = useState('');
  const [newArea, setNewArea] = useState('');
  const [newHeadline, setNewHeadline] = useState('');
  const [newColor, setNewColor] = useState(theme.accentHex);

  const selected = goals.find((g) => g.id === selectedId) ?? goals[0];
  const avgProgress = goals.length
    ? Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length)
    : 0;
  const completedSubMilestones = goals.reduce(
    (sum, g) => sum + (g.subMilestones?.filter((m) => m.done).length ?? 0),
    0
  );
  const totalSubMilestones = goals.reduce(
    (sum, g) => sum + (g.subMilestones?.length ?? 0),
    0
  );

  const isLight = theme.mode === 'light';
  const lineBase = isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.16)';

  const handleToggleSub = (goal: FocusGoal, subId: string) => {
    const subs = (goal.subMilestones ?? []).map((m) =>
      m.id === subId ? { ...m, done: !m.done } : m
    );
    const pct = subs.length
      ? Math.round((subs.filter((m) => m.done).length / subs.length) * 100)
      : goal.progress;
    onUpdateGoal(goal.id, { subMilestones: subs, progress: pct });
  };

  const handleAddSub = (e: React.FormEvent, goal: FocusGoal) => {
    e.preventDefault();
    if (!newMilestone.trim()) return;
    const subs: FocusMilestone[] = [
      ...(goal.subMilestones ?? []),
      { id: createId(), title: newMilestone.trim(), done: false },
    ];
    const pct = Math.round((subs.filter((m) => m.done).length / subs.length) * 100);
    onUpdateGoal(goal.id, { subMilestones: subs, progress: pct });
    setNewMilestone('');
  };

  const handleDeleteSub = (goal: FocusGoal, subId: string) => {
    const subs = (goal.subMilestones ?? []).filter((m) => m.id !== subId);
    const pct = subs.length
      ? Math.round((subs.filter((m) => m.done).length / subs.length) * 100)
      : goal.progress;
    onUpdateGoal(goal.id, { subMilestones: subs, progress: pct });
  };

  const handleAddNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newArea.trim() || !newHeadline.trim()) return;
    onAddGoal(newArea.trim().toUpperCase(), newHeadline.trim(), 'Define first milestone', newColor);
    setNewArea('');
    setNewHeadline('');
  };

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto pb-8">
      {/* Header strip with Orbit / Grid toggle */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
            Where you&apos;re headed
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">
            {yearTitle} <span className="italic text-accent">Map</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden items-center gap-3 rounded-full border border-border/80 bg-surface/75 px-3.5 py-1.5 text-xs backdrop-blur-xl sm:flex">
            <span className="text-muted">
              Areas <strong className="tabular text-text">{goals.length}</strong>
            </span>
            <span className="h-3 w-px bg-border" />
            <span className="text-muted">
              Milestones{' '}
              <strong className="tabular text-text">
                {completedSubMilestones}/{totalSubMilestones}
              </strong>
            </span>
            <span className="h-3 w-px bg-border" />
            <span className="text-muted">
              Avg <strong className="tabular text-accent">{avgProgress}%</strong>
            </span>
          </div>

          <PillGlideGroup
            id="focus-map-view"
            value={viewMode}
            onChange={setViewMode}
            className="rounded-full"
            options={[
              { value: 'orbit', label: <><Orbit className="h-3.5 w-3.5" /> Constellation</> },
              { value: 'grid', label: <><LayoutGrid className="h-3.5 w-3.5" /> Ring Cards</> },
            ]}
          />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left / Main stage: Constellation OR Reel 1 Ring Cards Grid */}
        <div className="lg:col-span-8">
          {viewMode === 'orbit' ? (
            <div className="relative flex min-h-[540px] w-full items-center justify-center overflow-hidden rounded-[1.5rem] border border-border/85 shadow-sm">
              <ShaderBackdrop
                colors={theme.shaderColors}
                speed={0.1}
                distortion={0.62}
                swirl={0.48}
                opacity={isLight ? 0.52 : 0.85}
                className="absolute inset-0 h-full w-full"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: isLight
                    ? 'radial-gradient(circle at center, rgba(255,255,255,0.22) 0%, rgb(var(--color-bg) / 0.78) 78%)'
                    : 'radial-gradient(circle at center, rgba(15,23,42,0.12) 0%, rgb(var(--color-bg) / 0.84) 78%)',
                }}
              />

              {/* Square SVG orbital stage (never squishes circles!) */}
              <div className="relative z-10 aspect-square w-full max-w-[560px]">
                <svg viewBox="0 0 600 600" className="absolute inset-0 h-full w-full">
                  {/* Concentric guide rings */}
                  <circle
                    cx="300"
                    cy="300"
                    r="116"
                    fill="none"
                    stroke={lineBase}
                    strokeWidth="1"
                    strokeDasharray="3 6"
                  />
                  <circle
                    cx="300"
                    cy="300"
                    r="212"
                    fill="none"
                    stroke={lineBase}
                    strokeWidth="1.2"
                    strokeDasharray="4 6"
                  />

                  {/* Spoke connectors + animated traveling energy dot */}
                  {goals.map((g, idx) => {
                    const p = getOrbitCoords(idx, goals.length, 212);
                    const isSelected = selected?.id === g.id;
                    return (
                      <g key={g.id}>
                        <line
                          x1="300"
                          y1="300"
                          x2={p.x}
                          y2={p.y}
                          stroke={isSelected ? g.color : lineBase}
                          strokeWidth={isSelected ? 2 : 1.2}
                          strokeDasharray={isSelected ? '0' : '4 5'}
                          style={{
                            transition: 'stroke 220ms ease, stroke-width 220ms ease',
                          }}
                        />
                        {isSelected && (
                          <motion.circle
                            r="4"
                            fill={g.color}
                            initial={{ cx: 300, cy: 300, opacity: 0.9 }}
                            animate={{
                              cx: [300, p.x],
                              cy: [300, p.y],
                              opacity: [0.2, 1, 0.2],
                            }}
                            transition={{
                              duration: 2.2,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                            style={{ filter: `drop-shadow(0 0 6px ${g.color})` }}
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Central glowing OrbUI Hub (double-click or click to edit title) */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                  <motion.div
                    animate={{ scale: [0.97, 1.03, 0.97] }}
                    transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="flex h-36 w-36 flex-col items-center justify-center rounded-full border bg-surface/75 px-3 text-center backdrop-blur-2xl"
                    style={{
                      borderColor: `${theme.accentHex}88`,
                      boxShadow: `0 0 58px -12px ${theme.accentHex}99, inset 0 0 28px -12px ${theme.accent2Hex}88`,
                    }}
                  >
                    <Sparkles className="mb-1 h-4 w-4 text-accent" />
                    {editingTitle ? (
                      <input
                        autoFocus
                        value={yearTitle}
                        onChange={(e) => onUpdateYearTitle(e.target.value)}
                        onBlur={() => setEditingTitle(false)}
                        onKeyDown={(e) => e.key === 'Enter' && setEditingTitle(false)}
                        className="w-24 rounded-md border border-accent/50 bg-bg/80 px-1.5 py-0.5 text-center text-[10px] font-bold tracking-wider text-text focus:outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingTitle(true)}
                        title="Click to rename hub"
                        className="text-[11px] font-bold uppercase tracking-[0.14em] text-text hover:text-accent"
                      >
                        {yearTitle}
                      </button>
                    )}
                    <div className="tabular mt-1 text-2xl font-bold text-accent">
                      {avgProgress}%
                    </div>
                    <div className="text-[9px] text-muted">year progress</div>
                  </motion.div>
                </div>

                {/* Orbiting nodes with real SVG progress rings */}
                {goals.map((goal, idx) => {
                  const p = getOrbitCoords(idx, goals.length, 212);
                  const active = selected?.id === goal.id;
                  return (
                    <div
                      key={goal.id}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={{
                        left: `${(p.x / 600) * 100}%`,
                        top: `${(p.y / 600) * 100}%`,
                      }}
                    >
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.07 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setSelectedId(goal.id)}
                        className="block rounded-full border p-1.5 backdrop-blur-xl transition-shadow"
                        style={{
                          borderColor: active
                            ? goal.color
                            : isLight
                            ? 'rgba(15,23,42,0.14)'
                            : 'rgba(255,255,255,0.16)',
                          backgroundColor: isLight
                            ? 'rgba(255,255,255,0.92)'
                            : 'rgba(15,23,42,0.88)',
                          boxShadow: active
                            ? `0 0 32px -6px ${goal.color}`
                            : '0 10px 24px -10px rgba(0,0,0,0.28)',
                        }}
                      >
                        <GoalProgressRing progress={goal.progress} color={goal.color} size={92} stroke={4}>
                          <span
                            className="max-w-[70px] truncate text-[9px] font-bold tracking-[0.12em]"
                            style={{ color: goal.color }}
                          >
                            {goal.area}
                          </span>
                          <span className="tabular text-sm font-bold text-text">
                            {goal.progress}%
                          </span>
                        </GoalProgressRing>
                      </motion.button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Reel 1-inspired 2-column circular goal ring cards grid with Velocity Tilt */
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {goals.map((goal) => {
                const active = selected?.id === goal.id;
                const subsDone = goal.subMilestones?.filter((m) => m.done).length ?? 0;
                const subsTotal = goal.subMilestones?.length ?? 0;
                return (
                  <VelocityTiltCard key={goal.id} maxTilt={6}>
                    <SpotlightCard
                      onClick={() => setSelectedId(goal.id)}
                      spotlightColor={`${goal.color}22`}
                      className={`cursor-pointer p-4 ${
                        active ? 'ring-2 ring-accent/45' : ''
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <GoalProgressRing
                          progress={goal.progress}
                          color={goal.color}
                          size={72}
                          stroke={5}
                        >
                          <span className="tabular text-sm font-bold">{goal.progress}%</span>
                        </GoalProgressRing>
                        <div className="min-w-0 flex-1">
                          <span
                            className="inline-block rounded-full px-2 py-0.5 text-[9px] font-bold tracking-[0.12em]"
                            style={{ backgroundColor: `${goal.color}22`, color: goal.color }}
                          >
                            {goal.area}
                          </span>
                          <h3 className="mt-1 truncate font-serif text-lg font-semibold leading-snug">
                            {goal.headline}
                          </h3>
                          <p className="mt-0.5 truncate text-[11px] text-muted">
                            {subsTotal > 0
                              ? `${subsDone}/${subsTotal} milestones done`
                              : goal.milestone}
                          </p>
                        </div>
                      </div>
                    </SpotlightCard>
                  </VelocityTiltCard>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Inspector: full editing + sub-milestones + add new area */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          {selected && (
            <SpotlightCard className="space-y-4 p-5" spotlightColor={`${selected.color}22`}>
              <div className="flex items-start justify-between gap-2">
                <input
                  value={selected.area}
                  onChange={(e) =>
                    onUpdateGoal(selected.id, { area: e.target.value.toUpperCase() })
                  }
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] focus:outline-none focus:ring-2 focus:ring-accent/30"
                  style={{ backgroundColor: `${selected.color}24`, color: selected.color }}
                />
                <HoldToConfirmButton
                  onConfirm={() => onDeleteGoal(selected.id)}
                  confirmLabel="Hold..."
                  durationMs={850}
                  title="Press and hold to delete life area"
                  className="inline-flex items-center gap-1 rounded-lg border border-danger/25 px-2 py-1 text-[10px] font-medium text-danger transition hover:border-danger/50"
                >
                  <Trash2 className="h-3 w-3" /> Hold
                </HoldToConfirmButton>
              </div>

              <div>
                <input
                  value={selected.headline}
                  onChange={(e) => onUpdateGoal(selected.id, { headline: e.target.value })}
                  className="w-full bg-transparent font-serif text-2xl font-semibold leading-tight text-text focus:outline-none"
                />
                <input
                  value={selected.milestone}
                  onChange={(e) => onUpdateGoal(selected.id, { milestone: e.target.value })}
                  placeholder="Next milestone..."
                  className="mt-1 w-full bg-transparent text-xs text-muted focus:text-text focus:outline-none"
                />
              </div>

              {/* Color selector */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted">Node color</span>
                <div className="flex items-center gap-1.5">
                  {NODE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateGoal(selected.id, { color: c })}
                      className={`h-4 w-4 rounded-full border transition hover:scale-125 ${
                        selected.color === c ? 'scale-110 border-text ring-2 ring-accent/30' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {/* Manual progress override */}
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-muted">Progress</span>
                  <span className="tabular font-bold" style={{ color: selected.color }}>
                    {selected.progress}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selected.progress}
                  onChange={(e) =>
                    onUpdateGoal(selected.id, { progress: Number(e.target.value) })
                  }
                  className="w-full cursor-pointer accent-[rgb(var(--color-accent))]"
                />
              </div>

              {/* Sub-milestones checklist */}
              <div className="space-y-2 border-t border-border/70 pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Milestones (auto-updates ring)
                </div>
                <div className="space-y-1.5">
                  {(selected.subMilestones ?? []).map((sub) => (
                    <div
                      key={sub.id}
                      className="group flex items-center gap-2 rounded-xl border border-border/60 bg-bg/60 px-2.5 py-1.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSub(selected, sub.id)}
                        className="shrink-0"
                      >
                        {sub.done ? (
                          <span
                            className="flex h-4 w-4 items-center justify-center rounded-full text-bg"
                            style={{ backgroundColor: selected.color }}
                          >
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        ) : (
                          <Circle className="h-4 w-4 text-muted" />
                        )}
                      </button>
                      <span
                        className={`min-w-0 flex-1 truncate ${
                          sub.done ? 'text-muted line-through' : 'text-text'
                        }`}
                      >
                        {sub.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSub(selected, sub.id)}
                        className="opacity-0 transition hover:text-danger group-hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
                <form onSubmit={(e) => handleAddSub(e, selected)} className="flex gap-1.5">
                  <input
                    value={newMilestone}
                    onChange={(e) => setNewMilestone(e.target.value)}
                    placeholder="Add milestone step..."
                    className="input-field py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-surface-2 px-2.5 text-text transition hover:bg-accent hover:text-accent-fg"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            </SpotlightCard>
          )}

          {/* Add new life area */}
          <SpotlightCard className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Add Life Area Node</h3>
            <form onSubmit={handleAddNode} className="space-y-2.5">
              <input
                value={newArea}
                onChange={(e) => setNewArea(e.target.value)}
                placeholder="Area (e.g., CREATIVE)"
                className="input-field text-xs"
              />
              <input
                value={newHeadline}
                onChange={(e) => setNewHeadline(e.target.value)}
                placeholder="Headline goal..."
                className="input-field text-xs"
              />
              <div className="flex items-center gap-1.5 pt-0.5">
                {NODE_COLORS.slice(0, 6).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewColor(c)}
                    className={`h-5 w-5 rounded-full border-2 transition ${
                      newColor === c ? 'scale-110 border-text' : 'border-transparent opacity-75'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button type="submit" className="btn-primary w-full text-xs">
                <Plus className="h-3.5 w-3.5" /> Add Orbit Node
              </button>
            </form>
          </SpotlightCard>
        </div>
      </div>
    </div>
  );
}
