import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Droplets,
  Pencil,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { formatHourLabel } from '../lib/date';
import { THEMES, type ThemeDefinition, type ThemeId } from '../lib/themes';
import type { Profile, ShaderVariant, WaterUnit } from '../types/planner';
import { DayStartClockPicker } from './DayStartClockPicker';
import { PillGlideGroup, ProgressMorphButton } from './MicroInteractions';
import { SHADER_OPTIONS, ShaderBackdrop } from './ShaderBackdrop';
import { SlateLogo } from './SlateLogo';

interface OnboardingCompletionPayload {
  displayName: string;
  focusYearTitle: string;
  dayStartHour: number;
  dayStartMinute: number;
  waterGoalMl: number;
  waterUnit: WaterUnit;
  theme: ThemeId;
  shaderStyle: ShaderVariant;
  glassOpacity: number;
  starterHabits: Array<{ title: string; goalType: 'boolean' | 'numeric'; goalValue: number; unit?: string }>;
  topThree: string[];
}

interface OnboardingFlowProps {
  profile: Profile;
  activeTheme: ThemeDefinition;
  onLivePreview: (patch: Partial<Profile>) => void;
  onComplete: (payload: OnboardingCompletionPayload) => void;
}

interface OnboardingHabitItem {
  id: string;
  title: string;
  goalType: 'boolean' | 'numeric';
  goalValue: number;
  unit?: string;
  selected: boolean;
}

const STARTER_HABITS: OnboardingHabitItem[] = [
  { id: 'move', title: 'Move 30 min', goalType: 'boolean', goalValue: 1, selected: true },
  { id: 'read', title: 'Read 20 pages', goalType: 'numeric', goalValue: 20, unit: 'pages', selected: true },
  { id: 'stillness', title: 'Morning stillness', goalType: 'numeric', goalValue: 10, unit: 'min', selected: true },
  { id: 'deep-work', title: '90m deep work', goalType: 'boolean', goalValue: 1, selected: false },
  { id: 'no-phone', title: 'No phone after 10 PM', goalType: 'boolean', goalValue: 1, selected: false },
  { id: 'journal', title: 'Evening journal line', goalType: 'boolean', goalValue: 1, selected: false },
];

export function OnboardingFlow({
  profile,
  activeTheme,
  onLivePreview,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [focusYearTitle, setFocusYearTitle] = useState(profile.focusYearTitle || '2027 FOCUS');
  const [dayStartHour, setDayStartHour] = useState(profile.dayStartHour ?? 4);
  const [dayStartMinute, setDayStartMinute] = useState(profile.dayStartMinute ?? 0);
  const [waterUnit, setWaterUnit] = useState<WaterUnit>(profile.waterUnit ?? 'ml');
  const [waterGoalMl, setWaterGoalMl] = useState(profile.waterGoalMl ?? 2500);
  const [habitsList, setHabitsList] = useState<OnboardingHabitItem[]>(() =>
    STARTER_HABITS.map((h) => ({ ...h }))
  );
  const [customHabitTitle, setCustomHabitTitle] = useState('');
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editingHabitTitle, setEditingHabitTitle] = useState('');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [p3, setP3] = useState('');

  const selectedCount = habitsList.filter((h) => h.selected).length;

  const toggleHabit = (id: string) => {
    setHabitsList((prev) =>
      prev.map((h) => (h.id === id ? { ...h, selected: !h.selected } : h))
    );
  };

  const addCustomHabit = () => {
    const trimmed = customHabitTitle.trim();
    if (!trimmed) return;
    setHabitsList((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}-${prev.length}`,
        title: trimmed,
        goalType: 'boolean',
        goalValue: 1,
        selected: true,
      },
    ]);
    setCustomHabitTitle('');
  };

  const startEditingHabit = (h: OnboardingHabitItem) => {
    setEditingHabitId(h.id);
    setEditingHabitTitle(h.title);
  };

  const saveEditingHabit = () => {
    const trimmed = editingHabitTitle.trim();
    if (!editingHabitId || !trimmed) {
      setEditingHabitId(null);
      return;
    }
    setHabitsList((prev) =>
      prev.map((h) => (h.id === editingHabitId ? { ...h, title: trimmed } : h))
    );
    setEditingHabitId(null);
    setEditingHabitTitle('');
  };

  const finish = () => {
    onComplete({
      displayName: displayName.trim() || profile.displayName || 'Alex',
      focusYearTitle: focusYearTitle.trim() || '2027 FOCUS',
      dayStartHour,
      dayStartMinute,
      waterGoalMl,
      waterUnit,
      theme: profile.theme,
      shaderStyle: profile.shaderStyle,
      glassOpacity: profile.glassOpacity,
      starterHabits: habitsList
        .filter((h) => h.selected)
        .map(({ title, goalType, goalValue, unit }) => ({ title, goalType, goalValue, unit })),
      topThree: [p1, p2, p3].map((s) => s.trim()).filter(Boolean),
    });
  };

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-bg p-4 text-text">
      {/* Live Paper Shader updates instantly as user previews themes/shaders in Step 2! */}
      <ShaderBackdrop
        variant={profile.shaderStyle}
        colors={activeTheme.shaderColors}
        speed={profile.shaderSpeed}
        opacity={1}
        className="fixed inset-0 z-0"
      />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            activeTheme.mode === 'light'
              ? 'radial-gradient(circle at center, rgba(255,255,255,0.14), rgba(248,250,252,0.38))'
              : 'radial-gradient(circle at center, rgba(8,12,24,0.16), rgba(6,10,20,0.48))',
        }}
      />
      <div className="canvas-grid pointer-events-none fixed inset-0 z-0 opacity-55" />
      <div
        data-slate-bg-transition=""
        className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="bento-card relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden p-7 shadow-2xl"
      >
        {/* Top bar */}
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-surface/90 shadow-sm">
              <SlateLogo size={22} motionMode="entrance" />
            </div>
            <div>
              <div className="font-serif text-lg font-semibold leading-none">
                Welcome to Slate
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                Step {step} of 4
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === step
                    ? 'w-7 bg-accent'
                    : i < step
                    ? 'w-3 bg-accent/55'
                    : 'w-2 bg-surface-2'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div className="min-h-[300px] flex-1 overflow-y-auto pr-1">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="onboard-1"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.22 }}
                className="space-y-4"
              >
                <div>
                  <h2 className="font-serif text-2xl font-semibold">
                    First, tell us what to call you
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    We&apos;ll tailor your greeting, your year map, and your streak reset window.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Display name
                  </label>
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Daksh"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Year Focus Map title
                  </label>
                  <input
                    value={focusYearTitle}
                    onChange={(e) => setFocusYearTitle(e.target.value)}
                    placeholder="2027 FOCUS"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    When does your new day begin?
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <DayStartClockPicker
                      value={dayStartHour}
                      minute={dayStartMinute}
                      onChange={setDayStartHour}
                      onChangeMinute={setDayStartMinute}
                      ariaLabel="Day start time"
                      compact
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[0, 4, 6, 8].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => {
                            setDayStartHour(h);
                            setDayStartMinute(0);
                          }}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                            dayStartHour === h && dayStartMinute === 0
                              ? 'border-accent bg-accent text-accent-fg'
                              : 'border-border/80 bg-surface/65 text-muted hover:text-text'
                          }`}
                        >
                          {formatHourLabel(h).replace(':00 ', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="onboard-2"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.22 }}
                className="space-y-4"
              >
                <div>
                  <h2 className="font-serif text-2xl font-semibold">
                    Pick your theme &amp; living glass
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Watch the live Paper Shader background shift behind this card as you choose.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {THEMES.map((t) => {
                    const active = profile.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onLivePreview({ theme: t.id })}
                        className={`rounded-2xl border p-2.5 text-left transition ${
                          active
                            ? 'border-accent bg-accent-soft/50 ring-2 ring-accent/30'
                            : 'border-border/50 bg-bg/40 hover:border-accent/40'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between">
                          <div className="flex items-center gap-1">
                            <span
                              className="h-4 w-4 rounded-full border border-white/30"
                              style={{ backgroundColor: t.swatches[0] }}
                            />
                            <span
                              className="h-4 w-4 rounded-full border border-white/30"
                              style={{ backgroundColor: t.accentHex }}
                            />
                          </div>
                          {active && <Check className="h-3.5 w-3.5 text-accent" />}
                        </div>
                        <div className="truncate text-[11px] font-semibold text-text">
                          {t.name}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Animated shader style
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SHADER_OPTIONS.slice(0, 6).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onLivePreview({ shaderStyle: opt.id })}
                        className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                          profile.shaderStyle === opt.id
                            ? 'border-accent bg-accent text-accent-fg'
                            : 'border-border/50 bg-bg/40 text-muted hover:text-text'
                        }`}
                      >
                        {opt.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">
                    Glass depth
                  </label>
                  <PillGlideGroup
                    id="onboard-glass"
                    value={
                      profile.glassOpacity < 0.3
                        ? 0.22
                        : profile.glassOpacity < 0.48
                        ? 0.38
                        : 0.58
                    }
                    onChange={(val) => onLivePreview({ glassOpacity: val })}
                    className="w-full rounded-full"
                    options={[
                      { value: 0.22, label: 'Crystal' },
                      { value: 0.38, label: 'Liquid Glass' },
                      { value: 0.58, label: 'Frosted' },
                    ]}
                  />
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="onboard-3"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.22 }}
                className="space-y-4"
              >
                <div>
                  <h2 className="font-serif text-2xl font-semibold">
                    Hydration &amp; starter habits
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Ticking these each day blooms flowers in your morning banner and builds your streaks.
                  </p>
                </div>

                <div className="surface-well flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Droplets className="h-4 w-4 text-water" /> Daily water goal
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={waterGoalMl}
                      onChange={(e) => setWaterGoalMl(Number(e.target.value))}
                      className="rounded-xl border border-border/60 bg-surface/60 px-2.5 py-1.5 text-xs font-semibold text-text focus:outline-none"
                    >
                      <option value={2000}>2.0 L (68 oz)</option>
                      <option value={2500}>2.5 L (85 oz)</option>
                      <option value={3000}>3.0 L (101 oz)</option>
                      <option value={3500}>3.5 L (118 oz)</option>
                    </select>
                    <PillGlideGroup
                      id="onboard-water-unit"
                      value={waterUnit}
                      onChange={setWaterUnit}
                      className="rounded-full"
                      options={[
                        { value: 'ml', label: 'ml / L' },
                        { value: 'oz', label: 'oz' },
                      ]}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted">
                      Pick or customize habits ({selectedCount} selected)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {habitsList.map((h) => {
                      const isEditing = editingHabitId === h.id;
                      if (isEditing) {
                        return (
                          <div
                            key={h.id}
                            className="flex items-center gap-1.5 rounded-xl border border-accent/60 bg-bg/65 px-2.5 py-1.5"
                          >
                            <input
                              autoFocus
                              value={editingHabitTitle}
                              onChange={(e) => setEditingHabitTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveEditingHabit();
                                } else if (e.key === 'Escape') {
                                  setEditingHabitId(null);
                                }
                              }}
                              className="min-w-0 flex-1 bg-transparent text-xs text-text focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={saveEditingHabit}
                              aria-label="Save habit"
                              className="rounded-lg p-1 text-accent hover:bg-accent/15"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingHabitId(null)}
                              aria-label="Cancel editing"
                              className="rounded-lg p-1 text-muted hover:bg-surface-2 hover:text-text"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={h.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                            h.selected
                              ? 'border-accent/60 bg-accent-soft/55 text-text'
                              : 'border-border/50 bg-bg/40 text-muted hover:text-text'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleHabit(h.id)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                h.selected
                                  ? 'border-accent bg-accent text-accent-fg'
                                  : 'border-muted/40'
                              }`}
                            >
                              {h.selected && <Check className="h-3 w-3 stroke-[3]" />}
                            </span>
                            <span className="truncate">{h.title}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditingHabit(h)}
                            aria-label={`Edit ${h.title}`}
                            title="Rename habit"
                            className="shrink-0 rounded-lg p-1 text-muted transition hover:bg-surface-2 hover:text-text"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      value={customHabitTitle}
                      onChange={(e) => setCustomHabitTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomHabit();
                        }
                      }}
                      placeholder="Add your own habit (e.g., Practice guitar)"
                      className="input-field flex-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={addCustomHabit}
                      disabled={!customHabitTitle.trim()}
                      className="btn-ghost shrink-0 text-xs disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="onboard-4"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.22 }}
                className="space-y-4"
              >
                <div>
                  <h2 className="font-serif text-2xl font-semibold">
                    Set your first Top 3 for today
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Completing just these 3 locks your Top-3 Focus streak—no guilt over a long backlog. (Optional—you can skip and add later.)
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    { val: p1, set: setP1, placeholder: 'Priority #1 — your biggest needle-mover' },
                    { val: p2, set: setP2, placeholder: 'Priority #2 — something meaningful to ship' },
                    { val: p3, set: setP3, placeholder: 'Priority #3 — one win for yourself' },
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <span className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent">
                        <Star className="mr-0.5 h-3 w-3 fill-current" />
                        {idx + 1}
                      </span>
                      <input
                        value={item.val}
                        onChange={(e) => item.set(e.target.value)}
                        placeholder={item.placeholder}
                        className="input-field"
                      />
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer */}
        <div className="mt-6 flex items-center justify-between border-t border-border/40 pt-4">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
            className="btn-ghost text-xs disabled:opacity-30"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              className="btn-primary text-xs"
            >
              Continue <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <ProgressMorphButton
              label="Enter Slate"
              doneLabel="All set"
              icon={<Check className="h-3.5 w-3.5" />}
              durationMs={480}
              onAction={finish}
              className="btn-primary px-6 text-xs"
            />
          )}
        </div>
      </motion.div>
    </div>
  );
}
