import {
  Bell,
  Check,
  Cloud,
  Download,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { exportAsJson, exportAsMarkdown } from '../lib/storage';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { getThemeDef, THEMES, type ThemeId } from '../lib/themes';
import { sendDesktopNotification, type PlatformInfo } from '../platform/bridge';
import type { PlannerState, Profile, ShaderVariant, WaterUnit } from '../types/planner';
import {
  HoldToConfirmButton,
  ProgressMorphButton,
  SquashToggle,
  VelocityTiltCard,
} from './MicroInteractions';
import { SHADER_OPTIONS, ShaderBackdrop } from './ShaderBackdrop';
import { SpotlightCard } from './SpotlightCard';

interface SettingsViewProps {
  state: PlannerState;
  platformInfo: PlatformInfo;
  onUpdateProfile: (patch: Partial<Profile>) => void;
  onResetDemoData: () => void;
}

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SettingsView({
  state,
  platformInfo,
  onUpdateProfile,
  onResetDemoData,
}: SettingsViewProps) {
  const [email, setEmail] = useState('');
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) {
      setAuthStatus('Copy .env.example to .env and add your Supabase URL & publishable key.');
      return;
    }
    if (!email.trim()) return;
    const { error } = await client.auth.signInWithOtp({ email: email.trim() });
    setAuthStatus(error ? error.message : 'Magic link sent! Check your inbox.');
  };

  const handleTestNotification = async () => {
    await sendDesktopNotification(
      'Slate reminder',
      'Time for a quick stretch and a glass of water.'
    );
    setNotifStatus('Test reminder triggered.');
  };

  const { profile } = state;

  return (
    <div className="space-y-5 overflow-y-auto pb-10">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
          Personalize
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">
          Themes, Rhythm &amp; <span className="italic text-accent">Sync</span>
        </h1>
      </header>

      {/* Live Paper Shader Theme Gallery */}
      <SpotlightCard className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Palette className="h-4 w-4 text-accent" />
          <div>
            <h2 className="text-sm font-semibold">Live Shader Themes</h2>
            <p className="text-xs text-muted">
              Every theme pairs custom bento tokens with its own Paper Shaders MeshGradient horizon.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEMES.map((theme) => {
            const active = profile.theme === theme.id;
            return (
              <VelocityTiltCard key={theme.id} maxTilt={6}>
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ theme: theme.id as ThemeId })}
                  className={`group h-full w-full overflow-hidden rounded-2xl border p-2.5 text-left transition ${
                    active
                      ? 'border-accent ring-2 ring-accent/30'
                      : 'border-border/80 bg-bg/60 hover:border-accent/45'
                  }`}
                >
                  <div className="relative mb-2.5 h-20 overflow-hidden rounded-xl border border-black/10">
                    <ShaderBackdrop
                      variant="static-mesh"
                      colors={theme.horizonColors}
                      className="absolute inset-0 h-full w-full"
                    />
                    <div className="relative z-10 flex h-full items-end justify-between p-2.5">
                      <span
                        className="rounded-full border border-black/10 px-2 py-0.5 font-mono text-[9px] font-semibold backdrop-blur-md"
                        style={{
                          backgroundColor: `${theme.swatches[1]}dd`,
                          color: theme.mode === 'light' ? '#0f172a' : '#f8fafc',
                        }}
                      >
                        {theme.swatches[0]} · {theme.accentHex}
                      </span>
                      <span
                        className="h-5 w-5 rounded-full border border-white/50 shadow"
                        style={{ backgroundColor: theme.accentHex }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-semibold text-text">{theme.name}</span>
                    {active && <Check className="h-3.5 w-3.5 text-accent" />}
                  </div>
                  <div className="px-1 pt-0.5 text-[10px] text-muted">{theme.tagline}</div>
                </button>
              </VelocityTiltCard>
            );
          })}
        </div>
      </SpotlightCard>

      {/* Live Shader Style, Speed & Glass Controls */}
      <SpotlightCard className="space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent" />
            <div>
              <h2 className="text-sm font-semibold">Living Background Shader &amp; Glass</h2>
              <p className="text-xs text-muted">
                Choose the animated Paper Shader running behind your frosted glass cards.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          {SHADER_OPTIONS.map((opt) => {
            const active = profile.shaderStyle === opt.id;
            const currentTheme = getThemeDef(profile.theme);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateProfile({ shaderStyle: opt.id as ShaderVariant })}
                className={`overflow-hidden rounded-2xl border p-1.5 text-left transition hover:-translate-y-0.5 ${
                  active
                    ? 'border-accent ring-2 ring-accent/35'
                    : 'border-border/80 bg-bg/60 hover:border-accent/45'
                }`}
              >
                <div className="relative mb-2 h-14 overflow-hidden rounded-xl border border-white/10">
                  <ShaderBackdrop
                    variant={opt.id}
                    colors={currentTheme.shaderColors}
                    speed={Math.max(0.15, profile.shaderSpeed)}
                    className="absolute inset-0 h-full w-full"
                  />
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="truncate text-[11px] font-semibold text-text">{opt.name}</span>
                  {active && <Check className="h-3 w-3 shrink-0 text-accent" />}
                </div>
                <div className="truncate px-1 text-[9px] text-muted">{opt.vibe}</div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-border/60 pt-4 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-muted">Animation speed</span>
              <span className="tabular font-mono font-semibold text-accent">
                {profile.shaderSpeed.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.8}
              step={0.04}
              value={profile.shaderSpeed}
              onChange={(e) => onUpdateProfile({ shaderSpeed: Number(e.target.value) })}
              className="w-full cursor-pointer accent-[rgb(var(--color-accent))]"
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-muted">Glass card opacity</span>
              <span className="tabular font-mono font-semibold text-accent">
                {Math.round(profile.glassOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.15}
              max={0.92}
              step={0.01}
              value={profile.glassOpacity}
              onChange={(e) => onUpdateProfile({ glassOpacity: Number(e.target.value) })}
              className="w-full cursor-pointer accent-[rgb(var(--color-accent))]"
            />
            <div className="mt-2 flex items-center gap-1.5">
              {[
                { label: 'Crystal', val: 0.22 },
                { label: 'Liquid', val: 0.38 },
                { label: 'Frosted', val: 0.58 },
                { label: 'Solid', val: 0.85 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onUpdateProfile({ glassOpacity: preset.val })}
                  className={`flex-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                    Math.abs(profile.glassOpacity - preset.val) < 0.04
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border/60 bg-bg/40 text-muted hover:text-text'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </SpotlightCard>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SpotlightCard className="space-y-4 p-5">
          <h2 className="text-sm font-semibold">Daily Rhythm &amp; Audio</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Display name</label>
              <input
                value={profile.displayName}
                onChange={(e) => onUpdateProfile({ displayName: e.target.value })}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Focus map title</label>
              <input
                value={profile.focusYearTitle}
                onChange={(e) => onUpdateProfile({ focusYearTitle: e.target.value })}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                Day resets at
              </label>
              <select
                value={profile.dayStartHour}
                onChange={(e) => onUpdateProfile({ dayStartHour: Number(e.target.value) })}
                className="input-field text-xs"
              >
                {[0, 2, 3, 4, 5, 6].map((h) => (
                  <option key={h} value={h}>
                    {h === 0 ? '12:00 AM' : `${h}:00 AM`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Water goal (ml)</label>
              <input
                type="number"
                min={500}
                step={250}
                value={profile.waterGoalMl}
                onChange={(e) =>
                  onUpdateProfile({ waterGoalMl: Math.max(500, Number(e.target.value) || 2500) })
                }
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Water unit</label>
              <select
                value={profile.waterUnit}
                onChange={(e) => onUpdateProfile({ waterUnit: e.target.value as WaterUnit })}
                className="input-field text-xs"
              >
                <option value="ml">ml / L</option>
                <option value="oz">Fluid oz</option>
              </select>
            </div>
            <div className="flex items-end">
              <div className="flex w-full items-center justify-between rounded-xl border border-border bg-bg/75 px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 font-medium">
                  <Volume2 className="h-3.5 w-3.5 text-accent" /> Tactile UI sounds
                </span>
                <SquashToggle
                  checked={profile.soundEnabled}
                  onChange={(soundEnabled) => onUpdateProfile({ soundEnabled })}
                  label="Toggle tactile UI sounds"
                  size="sm"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="h-4 w-4 text-water" />
              {profile.streakFreezeBalance} streak freezes available
            </span>
            <button type="button" onClick={handleTestNotification} className="btn-ghost text-xs">
              <Bell className="h-3.5 w-3.5" /> Test reminder
            </button>
          </div>
          {notifStatus && <p className="text-[11px] text-muted">{notifStatus}</p>}
        </SpotlightCard>

        <SpotlightCard className="flex flex-col justify-between gap-4 p-5">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold">Supabase Cloud Sync</h2>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isSupabaseConfigured ? 'bg-success/15 text-success' : 'bg-warn/15 text-warn'
                }`}
              >
                {isSupabaseConfigured ? 'Connected' : 'Local Mode'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              {isSupabaseConfigured
                ? 'Supabase keys detected. Sign in to sync across Windows, macOS, and Linux.'
                : 'Runs 100% locally right now. Copy .env.example to .env and apply supabase/migrations/20261220000000_initial_schema.sql to enable multi-device sync.'}
            </p>
            <form onSubmit={handleMagicLink} className="mt-4 flex gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field text-xs"
              />
              <button
                type="submit"
                disabled={!isSupabaseConfigured}
                className="btn-primary shrink-0 text-xs"
              >
                Sign in
              </button>
            </form>
            {authStatus && <p className="mt-2 text-xs text-muted">{authStatus}</p>}
            <div className="mt-4 rounded-xl bg-bg/70 p-3 text-[11px] text-muted">
              <div>
                <strong>Runtime:</strong> {platformInfo.runtime} ({platformInfo.os})
              </div>
              <div>
                <strong>Queued sync mutations:</strong> {state.outbox.length}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
            <ProgressMorphButton
              label="JSON"
              doneLabel="Exported"
              icon={<Download className="h-3.5 w-3.5" />}
              className="btn-ghost text-xs"
              onAction={() =>
                downloadText('slate-export.json', exportAsJson(state), 'application/json')
              }
            />
            <ProgressMorphButton
              label="Markdown"
              doneLabel="Exported"
              icon={<Download className="h-3.5 w-3.5" />}
              className="btn-ghost text-xs"
              onAction={() =>
                downloadText('slate-export.md', exportAsMarkdown(state), 'text/markdown')
              }
            />
            <HoldToConfirmButton
              onConfirm={onResetDemoData}
              confirmLabel="Keep holding..."
              durationMs={950}
              className="ml-auto inline-flex items-center gap-1 rounded-xl border border-danger/25 px-2.5 py-1.5 text-xs font-medium text-danger transition hover:border-danger/50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Hold to reset
            </HoldToConfirmButton>
          </div>
        </SpotlightCard>
      </section>
    </div>
  );
}
