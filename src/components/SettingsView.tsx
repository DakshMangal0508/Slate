import {
  Bell,
  Check,
  Cloud,
  Download,
  LogOut,
  Palette,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { exportAsJson, exportAsMarkdown } from '../lib/storage';
import { isSupabaseConfigured } from '../lib/supabase';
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
  onReplayOnboarding: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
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
  onUpdateProfile,
  onReplayOnboarding,
  onSignOut,
  onSyncNow,
  onResetDemoData,
}: SettingsViewProps) {
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const isCloudSignedIn = state.authUser?.mode === 'supabase';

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
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-0.5 text-sm text-muted">
            Account, appearance, shaders, and daily preferences.
          </p>
        </div>
      </header>

      {/* Account & Onboarding Card */}
      <SpotlightCard className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-text">
                {state.authUser?.displayName ?? profile.displayName}
              </span>
              <span className="rounded-full bg-surface-2/80 px-2 py-0.5 text-[10px] font-medium text-muted">
                {isCloudSignedIn ? 'Cloud' : 'Guest'}
              </span>
            </div>
            <div className="text-xs text-muted">
              {state.authUser?.email ?? 'Local session without cloud backup'}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="btn-ghost text-xs"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Setup wizard
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="btn-ghost text-xs text-danger hover:border-danger/45"
          >
            <LogOut className="h-3.5 w-3.5" /> {state.authUser ? 'Sign out' : 'Sign in'}
          </button>
        </div>
      </SpotlightCard>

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
            <SlidersHorizontal className="h-4 w-4 text-accent" />
            <div>
              <h2 className="text-sm font-semibold">Background Shader &amp; Glass</h2>
              <p className="text-xs text-muted">
                Pick a shader style, motion speed, and card opacity.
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
                <h2 className="text-sm font-semibold">Cloud Sync &amp; Data</h2>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isCloudSignedIn
                    ? 'bg-success/15 text-success'
                    : isSupabaseConfigured
                    ? 'bg-surface-2 text-muted'
                    : 'bg-warn/15 text-warn'
                }`}
              >
                {isCloudSignedIn
                  ? 'Active'
                  : isSupabaseConfigured
                  ? 'Signed out'
                  : 'Offline only'}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-muted">
              {isCloudSignedIn
                ? `Tasks, time blocks, habits, water, notes, books, and profile sync automatically for ${state.authUser?.email}.`
                : isSupabaseConfigured
                ? 'Supabase is configured for this app. Sign in to sync across devices.'
                : 'Running locally on this device. Add your Supabase keys in .env to enable cloud sync.'}
            </p>

            {isCloudSignedIn && state.lastSyncedAt && (
              <p className="mt-1.5 text-[11px] text-muted">
                Last synced: {new Date(state.lastSyncedAt).toLocaleTimeString()}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {isCloudSignedIn ? (
                <ProgressMorphButton
                  label="Sync now"
                  doneLabel="Synced"
                  icon={<RefreshCw className="h-3.5 w-3.5" />}
                  onAction={onSyncNow}
                  className="btn-primary text-xs"
                />
              ) : (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="btn-primary text-xs"
                >
                  Sign in to sync
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
            <ProgressMorphButton
              label="Export JSON"
              doneLabel="Saved"
              icon={<Download className="h-3.5 w-3.5" />}
              className="btn-ghost text-xs"
              onAction={() =>
                downloadText('slate-export.json', exportAsJson(state), 'application/json')
              }
            />
            <ProgressMorphButton
              label="Export Markdown"
              doneLabel="Saved"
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
