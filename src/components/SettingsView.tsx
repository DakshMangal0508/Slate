import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  Cloud,
  Download,
  ExternalLink,
  KeyRound,
  LogOut,
  Mail,
  Monitor,
  Palette,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Type,
  Upload,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ALL_HOURS, formatHourLabel } from '../lib/date';
import { exportAsJson, exportAsMarkdown } from '../lib/storage';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { FONT_PAIRINGS } from '../lib/fonts';
import type { GoogleCalendarOption } from '../lib/sync';
import { getThemeDef, THEMES, type ThemeId } from '../lib/themes';
import {
  getDesktopStatus,
  sendDesktopNotification,
  type DesktopStatus,
  type PlatformInfo,
} from '../platform/bridge';
import type { PlannerState, Profile, ShaderVariant, WaterUnit } from '../types/planner';
import {
  HoldToConfirmButton,
  PillGlideGroup,
  ProgressMorphButton,
  SquashToggle,
  VelocityTiltCard,
} from './MicroInteractions';
import { SHADER_OPTIONS } from './ShaderBackdrop';
import { SpotlightCard } from './SpotlightCard';

interface SettingsViewProps {
  state: PlannerState;
  platformInfo: PlatformInfo;
  closeToTray?: boolean;
  onToggleCloseToTray?: (enabled: boolean) => void;
  blockReminders?: boolean;
  onToggleBlockReminders?: (enabled: boolean) => void;
  onUpdateProfile: (patch: Partial<Profile>) => void;
  onReplayOnboarding: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<string | null>;
  onSyncNow: () => void;
  onStartGoogleOAuth: () => Promise<{ error?: string; callbackUrl?: string }>;
  onListGoogleCalendars: () => Promise<{ calendars?: GoogleCalendarOption[]; error?: string }>;
  onToggleGoogleCalendar: (cal: GoogleCalendarOption, enabled: boolean) => Promise<string | null>;
  onStartOutlookOAuth: () => Promise<{ error?: string; callbackUrl?: string }>;
  onListOutlookCalendars: () => Promise<{ calendars?: GoogleCalendarOption[]; error?: string }>;
  onToggleOutlookCalendar: (cal: GoogleCalendarOption, enabled: boolean) => Promise<string | null>;
  onSetCalendarSyncDirection: (
    connectionId: string,
    provider: string,
    direction: 'read' | 'two_way'
  ) => Promise<string | null>;
  onConnectAppleCalendar: (
    appleId: string,
    appPassword: string,
    displayName: string,
    color: string
  ) => Promise<string | null>;
  onConnectCalendarUrl: (icsUrl: string, displayName: string, color: string) => Promise<string | null>;
  onSyncCalendars: () => Promise<void>;
  onDisconnectCalendar: (connectionId: string, provider: string) => Promise<void>;
  onImportLocalIcs: (file: File) => Promise<void>;
  onResetDemoData: () => void;
  onOpenLegal?: (page: 'privacy' | 'terms' | 'contact') => void;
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
  closeToTray = true,
  onToggleCloseToTray,
  blockReminders = true,
  onToggleBlockReminders,
  onUpdateProfile,
  onReplayOnboarding,
  onSignOut,
  onDeleteAccount,
  onSyncNow,
  onStartGoogleOAuth,
  onListGoogleCalendars,
  onToggleGoogleCalendar,
  onStartOutlookOAuth,
  onListOutlookCalendars,
  onToggleOutlookCalendar,
  onSetCalendarSyncDirection,
  onConnectAppleCalendar,
  onConnectCalendarUrl,
  onSyncCalendars,
  onDisconnectCalendar,
  onImportLocalIcs,
  onResetDemoData,
  onOpenLegal,
}: SettingsViewProps) {
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [desktopStatus, setDesktopStatus] = useState<DesktopStatus | null>(null);
  const isDesktop = platformInfo.runtime === 'tauri-v2';

  useEffect(() => {
    if (!isDesktop) return;
    let cancelled = false;
    getDesktopStatus().then((status) => {
      if (!cancelled) setDesktopStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [isDesktop]);
  const [icsUrl, setIcsUrl] = useState('');
  const [calName, setCalName] = useState('External Calendar');
  const [calColor, setCalColor] = useState('#38BDF8');
  const [calError, setCalError] = useState<string | null>(null);
  const [oauthCallbackHint, setOauthCallbackHint] = useState<string | null>(null);
  const [calBusy, setCalBusy] = useState(false);
  const [appleOpen, setAppleOpen] = useState(false);
  const [appleId, setAppleId] = useState('');
  const [appPassword, setAppPassword] = useState('');
  const [appleBusy, setAppleBusy] = useState(false);
  const [showAdvancedIcs, setShowAdvancedIcs] = useState(false);
  const [section, setSection] = useState<'account' | 'look' | 'rhythm' | 'calendars'>('account');
  const show = (id: 'account' | 'look' | 'rhythm' | 'calendars') => section === id;

  // Google multi-calendar picker state
  const [calPickerOpen, setCalPickerOpen] = useState(false);
  const [googleCalOptions, setGoogleCalOptions] = useState<GoogleCalendarOption[]>([]);
  const [calPickerLoading, setCalPickerLoading] = useState(false);
  const [togglingCalIds, setTogglingCalIds] = useState<Record<string, 'on' | 'off'>>({});

  // Outlook multi-calendar picker state
  const [outlookBusy, setOutlookBusy] = useState(false);
  const [outlookPickerOpen, setOutlookPickerOpen] = useState(false);
  const [outlookCalOptions, setOutlookCalOptions] = useState<GoogleCalendarOption[]>([]);
  const [outlookPickerLoading, setOutlookPickerLoading] = useState(false);
  const [togglingOutlookIds, setTogglingOutlookIds] = useState<Record<string, 'on' | 'off'>>({});
  const [syncDirBusy, setSyncDirBusy] = useState<Record<string, boolean>>({});

  // Local slider drafts so dragging stays 60fps without flooding App state / Supabase
  const [draftSpeed, setDraftSpeed] = useState<number>(state.profile.shaderSpeed);
  const [draftOpacity, setDraftOpacity] = useState<number>(state.profile.glassOpacity);
  const speedCommitRef = useRef<number | null>(null);
  const opacityCommitRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftSpeed(state.profile.shaderSpeed);
  }, [state.profile.shaderSpeed]);

  useEffect(() => {
    setDraftOpacity(state.profile.glassOpacity);
  }, [state.profile.glassOpacity]);

  useEffect(() => {
    return () => {
      if (speedCommitRef.current) window.clearTimeout(speedCommitRef.current);
      if (opacityCommitRef.current) window.clearTimeout(opacityCommitRef.current);
    };
  }, []);

  // Account management state
  const [accountOpen, setAccountOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [acctBusy, setAcctBusy] = useState(false);
  const [acctNotice, setAcctNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const isCloudSignedIn = state.authUser?.mode === 'supabase';
  const hasGoogleConnection = state.calendarConnections.some((c) => c.provider === 'google');
  const hasOutlookConnection = state.calendarConnections.some((c) => c.provider === 'outlook');

  const handleOutlookOneClick = async () => {
    setCalError(null);
    setOauthCallbackHint(null);
    setOutlookBusy(true);
    const res = await onStartOutlookOAuth();
    setOutlookBusy(false);
    if (res.error) setCalError(res.error);
    if (res.callbackUrl) setOauthCallbackHint(res.callbackUrl);
  };

  const handleOpenOutlookPicker = async () => {
    if (outlookPickerOpen) {
      setOutlookPickerOpen(false);
      return;
    }
    setCalError(null);
    setOutlookPickerOpen(true);
    setOutlookPickerLoading(true);
    const res = await onListOutlookCalendars();
    setOutlookPickerLoading(false);
    if (res.error) setCalError(res.error);
    if (res.calendars) setOutlookCalOptions(res.calendars);
  };

  const handleToggleOutlookCal = async (cal: GoogleCalendarOption, nextEnabled: boolean) => {
    setCalError(null);
    setOutlookCalOptions((prev) =>
      prev.map((c) => (c.id === cal.id ? { ...c, connected: nextEnabled } : c))
    );
    setTogglingOutlookIds((prev) => ({ ...prev, [cal.id]: nextEnabled ? 'on' : 'off' }));
    const err = await onToggleOutlookCalendar(cal, nextEnabled);
    setTogglingOutlookIds((prev) => {
      const next = { ...prev };
      delete next[cal.id];
      return next;
    });
    if (err) {
      setCalError(err);
      setOutlookCalOptions((prev) =>
        prev.map((c) => (c.id === cal.id ? { ...c, connected: !nextEnabled } : c))
      );
    }
  };

  const handleOpenCalPicker = async () => {
    if (calPickerOpen) {
      setCalPickerOpen(false);
      return;
    }
    setCalError(null);
    setCalPickerOpen(true);
    setCalPickerLoading(true);
    const res = await onListGoogleCalendars();
    setCalPickerLoading(false);
    if (res.error) setCalError(res.error);
    if (res.calendars) setGoogleCalOptions(res.calendars);
  };

  const handleToggleGoogleCal = async (cal: GoogleCalendarOption, nextEnabled: boolean) => {
    setCalError(null);
    // Flip optimistically so the switch responds immediately instead of waiting on Google/Edge round-trip
    setGoogleCalOptions((prev) =>
      prev.map((c) => (c.id === cal.id ? { ...c, connected: nextEnabled } : c))
    );
    setTogglingCalIds((prev) => ({ ...prev, [cal.id]: nextEnabled ? 'on' : 'off' }));
    const err = await onToggleGoogleCalendar(cal, nextEnabled);
    setTogglingCalIds((prev) => {
      const next = { ...prev };
      delete next[cal.id];
      return next;
    });
    if (err) {
      setCalError(err);
      setGoogleCalOptions((prev) =>
        prev.map((c) => (c.id === cal.id ? { ...c, connected: !nextEnabled } : c))
      );
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAcctNotice(null);
    if (newPassword.length < 8) {
      setAcctNotice({ kind: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setAcctNotice({ kind: 'err', text: 'Passwords do not match.' });
      return;
    }
    const client = getSupabaseClient();
    if (!client) return;
    setAcctBusy(true);
    const { error } = await client.auth.updateUser({ password: newPassword });
    setAcctBusy(false);
    if (error) {
      setAcctNotice({ kind: 'err', text: error.message });
    } else {
      setNewPassword('');
      setConfirmPassword('');
      setAcctNotice({ kind: 'ok', text: 'Password updated successfully.' });
    }
  };

  const handleSendResetEmail = async () => {
    const email = state.authUser?.email;
    const client = getSupabaseClient();
    if (!email || !client) return;
    setAcctNotice(null);
    setAcctBusy(true);
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    setAcctBusy(false);
    if (error) setAcctNotice({ kind: 'err', text: error.message });
    else setAcctNotice({ kind: 'ok', text: `Reset link sent to ${email}.` });
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setAcctNotice(null);
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setAcctNotice({ kind: 'err', text: 'Enter a valid email address.' });
      return;
    }
    const client = getSupabaseClient();
    if (!client) return;
    setAcctBusy(true);
    const { error } = await client.auth.updateUser(
      { email: trimmed },
      { emailRedirectTo: window.location.origin }
    );
    setAcctBusy(false);
    if (error) {
      setAcctNotice({ kind: 'err', text: error.message });
    } else {
      setNewEmail('');
      setAcctNotice({
        kind: 'ok',
        text: 'Confirmation sent. Verify the link in your inbox to finish changing your email.',
      });
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setAcctNotice({ kind: 'err', text: 'Type DELETE to unlock account deletion.' });
      return;
    }
    setAcctNotice(null);
    setAcctBusy(true);
    const err = await onDeleteAccount();
    setAcctBusy(false);
    if (err) setAcctNotice({ kind: 'err', text: err });
  };

  const handleGoogleOneClick = async () => {
    setCalError(null);
    setOauthCallbackHint(null);
    setCalBusy(true);
    const res = await onStartGoogleOAuth();
    setCalBusy(false);
    if (res.error) setCalError(res.error);
    if (res.callbackUrl) setOauthCallbackHint(res.callbackUrl);
  };

  const handleAppleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appleId.trim() || !appPassword.trim()) return;
    setCalError(null);
    setAppleBusy(true);
    const err = await onConnectAppleCalendar(
      appleId.trim(),
      appPassword.trim(),
      'Apple Calendar',
      '#F87171'
    );
    setAppleBusy(false);
    if (err) setCalError(err);
    else {
      setAppPassword('');
      setAppleOpen(false);
    }
  };

  const handleConnectCal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!icsUrl.trim()) return;
    setCalError(null);
    setCalBusy(true);
    const err = await onConnectCalendarUrl(icsUrl.trim(), calName.trim() || 'External Calendar', calColor);
    setCalBusy(false);
    if (err) setCalError(err);
    else setIcsUrl('');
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
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="mt-0.5 text-sm text-muted">
            Grouped by account, appearance, daily rhythm, and calendars.
          </p>
        </div>
        <PillGlideGroup
          id="settings-section-tabs"
          value={section}
          onChange={setSection}
          className="text-xs"
          options={[
            { value: 'account', label: 'Account' },
            { value: 'look', label: 'Look' },
            { value: 'rhythm', label: 'Rhythm' },
            { value: 'calendars', label: 'Calendars' },
          ]}
        />
      </header>

      {/* Account & Onboarding Card */}
      {show('account') && (
      <SpotlightCard className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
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
            {state.authUser && (
              <button
                type="button"
                onClick={() => {
                  setAcctNotice(null);
                  setAccountOpen((o) => !o);
                }}
                className="btn-ghost text-xs"
              >
                <KeyRound className="h-3.5 w-3.5" /> {accountOpen ? 'Hide security' : 'Manage account'}
              </button>
            )}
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
        </div>

        {accountOpen && state.authUser && (
          <div className="space-y-4 border-t border-border/50 pt-4">
            {acctNotice && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  acctNotice.kind === 'ok'
                    ? 'border-success/35 bg-success/10 text-success'
                    : 'border-danger/35 bg-danger/10 text-danger'
                }`}
              >
                {acctNotice.text}
              </div>
            )}

            {isCloudSignedIn && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Change / Reset Password */}
                <form
                  onSubmit={handleChangePassword}
                  className="surface-well space-y-2.5 rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-text">
                      <KeyRound className="h-3.5 w-3.5 text-accent" /> Change password
                    </span>
                    <button
                      type="button"
                      disabled={acctBusy}
                      onClick={handleSendResetEmail}
                      className="text-[11px] font-medium text-accent hover:underline"
                    >
                      Send reset email
                    </button>
                  </div>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    autoComplete="new-password"
                    className="input-field text-xs"
                  />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    autoComplete="new-password"
                    className="input-field text-xs"
                  />
                  <button
                    type="submit"
                    disabled={acctBusy || !newPassword}
                    className="btn-primary text-xs"
                  >
                    Update password
                  </button>
                </form>

                {/* Update Email */}
                <form
                  onSubmit={handleUpdateEmail}
                  className="surface-well flex flex-col justify-between gap-2.5 rounded-2xl p-4"
                >
                  <div className="space-y-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-text">
                      <Mail className="h-3.5 w-3.5 text-water" /> Update email
                    </span>
                    <p className="text-[11px] text-muted">
                      Current email: <strong className="text-text">{state.authUser.email}</strong>
                    </p>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="new@example.com"
                      autoComplete="email"
                      className="input-field text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={acctBusy || !newEmail.trim()}
                    className="btn-ghost w-fit text-xs"
                  >
                    Send verification link
                  </button>
                </form>
              </div>
            )}

            {/* Danger Zone: Delete Account */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-danger">
                  <AlertTriangle className="h-3.5 w-3.5" /> Delete account
                </div>
                <p className="text-[11px] text-muted">
                  Permanently deletes your Slate {isCloudSignedIn ? 'cloud account, tasks, calendar tokens, and synced data' : 'local workspace'}. Type <strong>DELETE</strong> then hold the button.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="Type DELETE"
                  className="input-field w-28 py-1.5 text-xs"
                />
                <HoldToConfirmButton
                  onConfirm={handleConfirmDeleteAccount}
                  confirmLabel="Keep holding..."
                  durationMs={1200}
                  disabled={acctBusy || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                  className="inline-flex items-center gap-1 rounded-xl border border-danger/45 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Hold to delete
                </HoldToConfirmButton>
              </div>
            </div>

            {onOpenLegal && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11px] text-muted">
                <span>Slate legal documents</span>
                <div className="flex items-center gap-4">
                  <a
                    href="/privacy"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenLegal('privacy');
                    }}
                    className="font-medium transition hover:text-accent"
                  >
                    Privacy Policy
                  </a>
                  <a
                    href="/terms"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenLegal('terms');
                    }}
                    className="font-medium transition hover:text-accent"
                  >
                    Terms of Service
                  </a>
                  <a
                    href="/contact"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenLegal('contact');
                    }}
                    className="font-medium transition hover:text-accent"
                  >
                    Contact Us
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </SpotlightCard>
      )}

      {/* Live Paper Shader Theme Gallery */}
      {show('look') && (
      <>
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
                  <div
                    className="relative mb-2.5 h-20 overflow-hidden rounded-xl border border-black/10"
                    style={{
                      background: `radial-gradient(circle at 20% 25%, ${theme.horizonColors[2]}dd 0%, transparent 58%), radial-gradient(circle at 82% 30%, ${theme.horizonColors[3]}bb 0%, transparent 56%), radial-gradient(circle at 50% 95%, ${theme.horizonColors[1]}ee 0%, ${theme.horizonColors[0]} 100%)`,
                    }}
                  >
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
                <div
                  className="relative mb-2 h-14 overflow-hidden rounded-xl border border-white/10"
                  style={{
                    background:
                      opt.id === 'god-rays'
                        ? `conic-gradient(from 210deg at 25% 15%, ${currentTheme.shaderColors[0]}, ${currentTheme.shaderColors[2]}, ${currentTheme.shaderColors[3]}, ${currentTheme.shaderColors[1]}, ${currentTheme.shaderColors[0]})`
                        : opt.id === 'smoke-ring'
                        ? `radial-gradient(circle at 50% 50%, ${currentTheme.shaderColors[0]} 28%, ${currentTheme.shaderColors[2]}cc 48%, ${currentTheme.shaderColors[3]}88 64%, ${currentTheme.shaderColors[0]} 82%)`
                        : opt.id === 'swirl'
                        ? `conic-gradient(from 40deg at 50% 50%, ${currentTheme.shaderColors[0]}, ${currentTheme.shaderColors[1]}, ${currentTheme.shaderColors[2]}, ${currentTheme.shaderColors[3]}, ${currentTheme.shaderColors[0]})`
                        : opt.id === 'warp'
                        ? `linear-gradient(125deg, ${currentTheme.shaderColors[0]} 0%, ${currentTheme.shaderColors[2]}cc 32%, ${currentTheme.shaderColors[1]} 62%, ${currentTheme.shaderColors[3]}dd 100%)`
                        : opt.id === 'grain'
                        ? `radial-gradient(circle at 15% 20%, ${currentTheme.shaderColors[2]}cc 0%, transparent 55%), radial-gradient(circle at 85% 80%, ${currentTheme.shaderColors[3]}aa 0%, transparent 55%), ${currentTheme.shaderColors[0]}`
                        : `radial-gradient(circle at 22% 28%, ${currentTheme.shaderColors[2]}dd 0%, transparent 56%), radial-gradient(circle at 78% 72%, ${currentTheme.shaderColors[3]}cc 0%, transparent 54%), linear-gradient(135deg, ${currentTheme.shaderColors[0]}, ${currentTheme.shaderColors[1]})`,
                  }}
                />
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
                {draftSpeed.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.8}
              step={0.04}
              value={draftSpeed}
              onChange={(e) => {
                const next = Number(e.target.value);
                setDraftSpeed(next);
                if (speedCommitRef.current) window.clearTimeout(speedCommitRef.current);
                speedCommitRef.current = window.setTimeout(() => {
                  onUpdateProfile({ shaderSpeed: next });
                }, 180);
              }}
              onPointerUp={() => {
                if (speedCommitRef.current) window.clearTimeout(speedCommitRef.current);
                onUpdateProfile({ shaderSpeed: draftSpeed });
              }}
              className="w-full cursor-pointer accent-[rgb(var(--color-accent))]"
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-muted">Glass card opacity</span>
              <span className="tabular font-mono font-semibold text-accent">
                {Math.round(draftOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.15}
              max={0.92}
              step={0.01}
              value={draftOpacity}
              onChange={(e) => {
                const next = Number(e.target.value);
                setDraftOpacity(next);
                document.documentElement.style.setProperty('--glass-alpha', String(next));
                if (opacityCommitRef.current) window.clearTimeout(opacityCommitRef.current);
                opacityCommitRef.current = window.setTimeout(() => {
                  onUpdateProfile({ glassOpacity: next });
                }, 180);
              }}
              onPointerUp={() => {
                if (opacityCommitRef.current) window.clearTimeout(opacityCommitRef.current);
                onUpdateProfile({ glassOpacity: draftOpacity });
              }}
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
                  onClick={() => {
                    setDraftOpacity(preset.val);
                    document.documentElement.style.setProperty('--glass-alpha', String(preset.val));
                    onUpdateProfile({ glassOpacity: preset.val });
                  }}
                  className={`flex-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                    Math.abs(draftOpacity - preset.val) < 0.04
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

      {/* Typography / Font Pairing Gallery */}
      <SpotlightCard className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Type className="h-4 w-4 text-accent" />
          <div>
            <h2 className="text-sm font-semibold">Typography</h2>
            <p className="text-xs text-muted">
              Switch Slate&apos;s display and body font pairing across every screen.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FONT_PAIRINGS.map((pair) => {
            const active = (profile.fontPairing ?? 'modern') === pair.id;
            return (
              <button
                key={pair.id}
                type="button"
                onClick={() => onUpdateProfile({ fontPairing: pair.id })}
                className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-accent bg-accent-soft/40 ring-2 ring-accent/25'
                    : 'border-border/70 bg-bg/50 hover:border-accent/45 hover:bg-bg/75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="text-3xl font-semibold leading-none text-text"
                    style={{
                      fontFamily: pair.displayStack,
                      letterSpacing: pair.displayTracking,
                    }}
                  >
                    Aa
                  </span>
                  {active && <Check className="h-4 w-4 shrink-0 text-accent" />}
                </div>
                <div className="mt-4 space-y-0.5">
                  <div
                    className="text-sm font-semibold text-text"
                    style={{ fontFamily: pair.displayStack }}
                  >
                    {pair.name}
                  </div>
                  <div
                    className="text-[11px] text-muted"
                    style={{ fontFamily: pair.sansStack }}
                  >
                    {pair.displayName} + {pair.bodyName}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </SpotlightCard>
      </>
      )}

      {show('rhythm') && (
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
                {ALL_HOURS.map((h) => (
                  <option key={h} value={h}>
                    {formatHourLabel(h)}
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

          <div className="space-y-2 border-t border-border/70 pt-3">
            <div className="flex items-center justify-between rounded-xl border border-border bg-bg/75 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <Bell className="h-3.5 w-3.5 text-accent" /> 5-min block reminders
              </span>
              <SquashToggle
                checked={blockReminders}
                onChange={(enabled) => onToggleBlockReminders?.(enabled)}
                label="Toggle 5-minute upcoming block reminders"
                size="sm"
              />
            </div>

            {isDesktop && (
              <>
                <div className="flex items-center justify-between rounded-xl border border-border bg-bg/75 px-3 py-2 text-xs">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Monitor className="h-3.5 w-3.5 text-accent" /> Close to system tray
                  </span>
                  <SquashToggle
                    checked={closeToTray}
                    onChange={(enabled) => onToggleCloseToTray?.(enabled)}
                    label="Toggle close to system tray"
                    size="sm"
                  />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border bg-bg/60 px-3 py-2 text-xs">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium text-text">Global Quick Capture</span>
                    <span className="font-mono text-[10px] text-muted">
                      {desktopStatus?.hotkey ?? 'Ctrl+Shift+Space'}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      desktopStatus?.hotkeyRegistered
                        ? 'bg-success/15 text-success'
                        : 'bg-warn/15 text-warn'
                    }`}
                  >
                    {desktopStatus === null
                      ? 'Checking'
                      : desktopStatus.hotkeyRegistered
                      ? 'Active'
                      : 'In use'}
                  </span>
                </div>
              </>
            )}
          </div>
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
      )}

      {/* Calendar Sync — 1-click Google OAuth2 + Apple Calendar (iCloud) + Advanced iCal/.ics */}
      {show('calendars') && (
      <SpotlightCard className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-water" />
            <div>
              <h2 className="text-sm font-semibold">Calendar Sync</h2>
              <p className="text-xs text-muted">
                Display Google and Apple Calendar events alongside your focus blocks on Today and Week.
              </p>
            </div>
          </div>
          {isCloudSignedIn && state.calendarConnections.length > 0 && (
            <ProgressMorphButton
              label="Refresh all"
              doneLabel="Updated"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onAction={onSyncCalendars}
              className="btn-ghost text-xs"
            />
          )}
        </div>

        {/* Primary 1-click provider cards */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {/* Google Calendar (One-click OAuth2) */}
          <div className="surface-well flex flex-col justify-between gap-3 rounded-2xl p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-text">Google Calendar</span>
                <span className="rounded-full bg-water/15 px-2 py-0.5 text-[10px] font-semibold text-water">
                  Two-way
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Sync events in and push Slate focus blocks back to Google Calendar.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleGoogleOneClick}
                disabled={!isCloudSignedIn || calBusy}
                className="btn-primary flex-1 text-xs"
              >
                <Calendar className="h-3.5 w-3.5" />
                {calBusy
                  ? 'Starting...'
                  : hasGoogleConnection
                  ? 'Reconnect'
                  : 'Connect Google'}
              </button>
              {hasGoogleConnection && (
                <button
                  type="button"
                  onClick={handleOpenCalPicker}
                  disabled={!isCloudSignedIn || calPickerLoading}
                  className="btn-ghost shrink-0 text-xs"
                >
                  {calPickerOpen ? 'Hide' : 'Manage'}
                </button>
              )}
            </div>
          </div>

          {/* Microsoft Outlook (One-click OAuth2) */}
          <div className="surface-well flex flex-col justify-between gap-3 rounded-2xl p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-text">Microsoft Outlook</span>
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                  OAuth 2.0
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Two-way sync for Outlook.com and Microsoft 365 work/school calendars.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleOutlookOneClick}
                disabled={!isCloudSignedIn || outlookBusy}
                className="btn-ghost flex-1 text-xs"
              >
                <Calendar className="h-3.5 w-3.5 text-water" />
                {outlookBusy
                  ? 'Starting...'
                  : hasOutlookConnection
                  ? 'Reconnect'
                  : 'Connect Outlook'}
              </button>
              {hasOutlookConnection && (
                <button
                  type="button"
                  onClick={handleOpenOutlookPicker}
                  disabled={!isCloudSignedIn || outlookPickerLoading}
                  className="btn-ghost shrink-0 text-xs"
                >
                  {outlookPickerOpen ? 'Hide' : 'Manage'}
                </button>
              )}
            </div>
          </div>

          {/* Apple Calendar (iCloud CalDAV) */}
          <div className="surface-well flex flex-col justify-between gap-3 rounded-2xl p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-text">Apple Calendar</span>
                <span className="rounded-full bg-surface-2/80 px-2 py-0.5 text-[10px] font-semibold text-muted">
                  CalDAV
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Connect iCloud Calendar with an Apple app-specific password.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCalError(null);
                setAppleOpen((o) => !o);
              }}
              disabled={!isCloudSignedIn}
              className="btn-ghost w-full text-xs"
            >
              <Calendar className="h-3.5 w-3.5 text-danger" />
              {appleOpen ? 'Hide form' : 'Connect Apple'}
            </button>
          </div>
        </div>

        {/* Multi-calendar Google picker */}
        {calPickerOpen && (
          <div className="surface-well space-y-2.5 rounded-2xl border border-border/50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text">Google Calendars to sync</span>
              {calPickerLoading && (
                <span className="text-[11px] text-muted">Loading calendars...</span>
              )}
            </div>
            {!calPickerLoading && googleCalOptions.length === 0 ? (
              <p className="text-[11px] text-muted">
                No calendars returned. Try clicking Reconnect Google above.
              </p>
            ) : (
              <div className="space-y-1.5">
                {googleCalOptions.map((cal) => (
                  <div
                    key={cal.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-bg/50 px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cal.backgroundColor }}
                      />
                      <span className="truncate font-medium text-text">{cal.summary}</span>
                      {cal.primary && (
                        <span className="shrink-0 rounded-full bg-accent-soft px-1.5 py-0.5 text-[9px] font-semibold text-accent">
                          Primary
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {togglingCalIds[cal.id] && (
                        <span className="text-[10px] font-medium text-muted">
                          {togglingCalIds[cal.id] === 'on' ? 'Syncing...' : 'Hiding...'}
                        </span>
                      )}
                      <SquashToggle
                        checked={cal.connected}
                        onChange={(next) => {
                          if (togglingCalIds[cal.id]) return;
                          handleToggleGoogleCal(cal, next);
                        }}
                        label={`Toggle ${cal.summary}`}
                        size="sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Multi-calendar Outlook picker */}
        {outlookPickerOpen && (
          <div className="surface-well space-y-2.5 rounded-2xl border border-border/50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text">Outlook Calendars to sync</span>
              {outlookPickerLoading && (
                <span className="text-[11px] text-muted">Loading calendars...</span>
              )}
            </div>
            {!outlookPickerLoading && outlookCalOptions.length === 0 ? (
              <p className="text-[11px] text-muted">
                No Outlook calendars returned. Try clicking Reconnect above.
              </p>
            ) : (
              <div className="space-y-1.5">
                {outlookCalOptions.map((cal) => (
                  <div
                    key={cal.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-bg/50 px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cal.backgroundColor }}
                      />
                      <span className="truncate font-medium text-text">{cal.summary}</span>
                      {cal.primary && (
                        <span className="shrink-0 rounded-full bg-accent-soft px-1.5 py-0.5 text-[9px] font-semibold text-accent">
                          Default
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {togglingOutlookIds[cal.id] && (
                        <span className="text-[10px] font-medium text-muted">
                          {togglingOutlookIds[cal.id] === 'on' ? 'Syncing...' : 'Hiding...'}
                        </span>
                      )}
                      <SquashToggle
                        checked={cal.connected}
                        onChange={(next) => {
                          if (togglingOutlookIds[cal.id]) return;
                          handleToggleOutlookCal(cal, next);
                        }}
                        label={`Toggle ${cal.summary}`}
                        size="sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Apple Calendar compact CalDAV form */}
        {appleOpen && (
          <form
            onSubmit={handleAppleConnect}
            className="surface-well space-y-3 rounded-2xl border border-border/50 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-text">iCloud CalDAV credentials</span>
              <a
                href="https://account.apple.com/account/manage"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
              >
                Create app-specific password <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="email"
                value={appleId}
                onChange={(e) => setAppleId(e.target.value)}
                placeholder="Apple ID (e.g. name@icloud.com)"
                className="input-field text-xs"
              />
              <input
                type="password"
                value={appPassword}
                onChange={(e) => setAppPassword(e.target.value)}
                placeholder="xxxx-xxxx-xxxx-xxxx"
                className="input-field text-xs"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-muted">
                Stored server-side only (RLS locked, blocked from browser access).
              </span>
              <button
                type="submit"
                disabled={appleBusy || !appleId.trim() || !appPassword.trim()}
                className="btn-primary shrink-0 text-xs"
              >
                {appleBusy ? 'Connecting...' : 'Save & sync iCloud'}
              </button>
            </div>
          </form>
        )}

        {calError && (
          <div className="space-y-1.5 rounded-xl border border-danger/35 bg-danger/10 px-3 py-2.5 text-xs text-danger">
            <div>{calError}</div>
            {oauthCallbackHint && (
              <div className="font-mono text-[10px] text-text/90">
                Redirect URI: <strong>{oauthCallbackHint}</strong>
              </div>
            )}
          </div>
        )}

        {!isCloudSignedIn && (
          <p className="text-[11px] text-muted">
            Sign in with your Supabase account above to connect Google or Apple Calendar. You can also import an `.ics` file below offline.
          </p>
        )}

        {/* Connected calendars */}
        {state.calendarConnections.length > 0 && (
          <div className="space-y-2 border-t border-border/50 pt-3">
            {state.calendarConnections.map((conn) => {
              const eventCount = state.externalEvents.filter(
                (ev) => ev.connectionId === conn.id
              ).length;
              return (
                <div
                  key={conn.id}
                  className="surface-well flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: conn.color }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text">{conn.displayName}</span>
                        {!conn.isEnabled && (
                          <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-medium text-muted">
                            Hidden
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-muted">
                        {conn.provider.toUpperCase()} — {eventCount} events
                        {conn.lastSyncedAt
                          ? ` — synced ${new Date(conn.lastSyncedAt).toLocaleTimeString()}`
                          : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {(conn.provider === 'google' || conn.provider === 'outlook') && conn.isEnabled && (
                      <div className="flex items-center gap-1.5 text-[10px] text-muted">
                        <span>Two-way</span>
                        <SquashToggle
                          checked={conn.syncDirection === 'two_way'}
                          onChange={async (next) => {
                            if (syncDirBusy[conn.id]) return;
                            setSyncDirBusy((p) => ({ ...p, [conn.id]: true }));
                            const err = await onSetCalendarSyncDirection(
                              conn.id,
                              conn.provider,
                              next ? 'two_way' : 'read'
                            );
                            setSyncDirBusy((p) => {
                              const copy = { ...p };
                              delete copy[conn.id];
                              return copy;
                            });
                            if (err) setCalError(err);
                          }}
                          label={`Two-way sync for ${conn.displayName}`}
                          size="sm"
                        />
                      </div>
                    )}
                    <HoldToConfirmButton
                      onConfirm={() => onDisconnectCalendar(conn.id, conn.provider)}
                      confirmLabel="Hold..."
                      durationMs={750}
                      className="inline-flex items-center gap-1 rounded-lg border border-danger/25 px-2.5 py-1 text-[10px] font-medium text-danger hover:border-danger/50"
                    >
                      <Trash2 className="h-3 w-3" /> Disconnect
                    </HoldToConfirmButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Collapsible Advanced: webcal:// / iCal URL or local .ics file */}
        <div className="border-t border-border/50 pt-3">
          <button
            type="button"
            onClick={() => setShowAdvancedIcs((s) => !s)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-text"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showAdvancedIcs ? 'rotate-180' : ''}`}
            />
            Advanced: iCal / webcal URL or .ics file import
          </button>

          {showAdvancedIcs && (
            <div className="mt-3 space-y-2.5">
              <form onSubmit={handleConnectCal} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  value={icsUrl}
                  onChange={(e) => setIcsUrl(e.target.value)}
                  placeholder="https:// or webcal:// calendar feed URL (.ics)"
                  className="input-field text-xs sm:col-span-6"
                />
                <input
                  value={calName}
                  onChange={(e) => setCalName(e.target.value)}
                  placeholder="Label"
                  className="input-field text-xs sm:col-span-3"
                />
                <div className="flex items-center gap-2 sm:col-span-3">
                  <input
                    type="color"
                    value={calColor}
                    onChange={(e) => setCalColor(e.target.value)}
                    className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
                    title="Calendar event color"
                  />
                  <button
                    type="submit"
                    disabled={!isCloudSignedIn || calBusy || !icsUrl.trim()}
                    className="btn-ghost flex-1 text-xs"
                  >
                    Add feed
                  </button>
                </div>
              </form>
              <label className="btn-ghost inline-flex cursor-pointer text-xs">
                <Upload className="h-3.5 w-3.5" /> Import local .ics file
                <input
                  type="file"
                  accept=".ics,text/calendar"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportLocalIcs(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          )}
        </div>
      </SpotlightCard>
      )}
    </div>
  );
}
