import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Droplets,
  Eye,
  EyeOff,
  Flame,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { createId } from '../lib/date';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import type { ThemeDefinition } from '../lib/themes';
import type { AuthUser, ShaderVariant } from '../types/planner';
import { MagneticButton, PillGlideGroup } from './MicroInteractions';
import { ShaderBackdrop } from './ShaderBackdrop';
import { SlateLogo } from './SlateLogo';

interface AuthScreenProps {
  theme: ThemeDefinition;
  shaderStyle: ShaderVariant;
  shaderSpeed: number;
  onAuthenticated: (user: AuthUser, isNewAccount: boolean) => void;
  onSkipDemo: () => void;
}

const PREVIEW_TASKS = [
  { label: 'Ship product spec', done: true },
  { label: 'Morning run & stretch', done: true },
  { label: 'Deep focus sprint (90m)', done: false },
];

export function AuthScreen({
  theme,
  shaderStyle,
  shaderSpeed,
  onAuthenticated,
  onSkipDemo,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleResetPassword = async () => {
    setError(null);
    setMessage(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter your email above first, then click Forgot password.');
      return;
    }
    const client = getSupabaseClient();
    if (!client) {
      setError('Password reset requires a connected Supabase account.');
      return;
    }
    setSubmitting(true);
    const { error: resetErr } = await client.auth.resetPasswordForEmail(trimmedEmail, {
      redirectTo: window.location.origin,
    });
    setSubmitting(false);
    if (resetErr) setError(resetErr.message);
    else setMessage('Password reset email sent. Check your inbox for the recovery link.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim() || trimmedEmail.split('@')[0] || 'Alex';

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const client = getSupabaseClient();

    if (client) {
      try {
        if (mode === 'signup') {
          const { data, error: signUpErr } = await client.auth.signUp({
            email: trimmedEmail,
            password,
            options: { data: { full_name: trimmedName } },
          });
          if (signUpErr) {
            setError(signUpErr.message);
            setSubmitting(false);
            return;
          }
          if (data.user) {
            if (!data.session) {
              setMessage('Account created! Check your email to confirm, then sign in.');
              setSubmitting(false);
              return;
            }
            onAuthenticated(
              {
                id: data.user.id,
                email: data.user.email ?? trimmedEmail,
                displayName: trimmedName,
                mode: 'supabase',
                createdAt: new Date().toISOString(),
              },
              true
            );
          }
        } else {
          const { data, error: signInErr } = await client.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });
          if (signInErr) {
            setError(signInErr.message);
            setSubmitting(false);
            return;
          }
          if (data.user) {
            const metaName =
              (data.user.user_metadata?.full_name as string | undefined) || trimmedName;
            onAuthenticated(
              {
                id: data.user.id,
                email: data.user.email ?? trimmedEmail,
                displayName: metaName,
                mode: 'supabase',
                createdAt: data.user.created_at ?? new Date().toISOString(),
              },
              false
            );
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Local demo account creation
    await new Promise((r) => window.setTimeout(r, 280));
    setSubmitting(false);
    onAuthenticated(
      {
        id: createId(),
        email: trimmedEmail,
        displayName: trimmedName,
        mode: 'local',
        createdAt: new Date().toISOString(),
      },
      mode === 'signup'
    );
  };

  return (
    <div className="relative flex min-h-screen w-screen items-center justify-center overflow-x-hidden bg-bg p-5 text-text md:p-8">
      {/* Living Paper Shader backdrop */}
      <ShaderBackdrop
        variant={shaderStyle}
        colors={theme.shaderColors}
        speed={Math.max(0.14, shaderSpeed)}
        opacity={1}
        className="fixed inset-0 z-0"
      />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            theme.mode === 'light'
              ? 'radial-gradient(circle at 25% 20%, rgba(255,255,255,0.22), rgba(248,250,252,0.52))'
              : 'radial-gradient(circle at 25% 20%, rgba(12,18,34,0.24), rgba(6,10,20,0.62))',
        }}
      />
      <div className="canvas-grid pointer-events-none fixed inset-0 z-0 opacity-60" />

      {/* Split-stage layout */}
      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Left animated brand & live mini-workspace showcase */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          className="hidden flex-col justify-center space-y-7 lg:col-span-7 lg:flex"
        >
          {/* Brand lockup with animated entrance logo */}
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-surface/85 backdrop-blur-xl"
              style={{
                boxShadow:
                  'inset 0 1px 0 rgba(255,255,255,0.28), 0 18px 36px -14px rgb(var(--glow-rgb) / 0.5)',
              }}
            >
              <SlateLogo size={36} motionMode="entrance" />
            </div>
            <motion.span
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.4 }}
              className="text-3xl font-semibold tracking-tight text-text"
            >
              Slate
            </motion.span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-3"
          >
            <h1 className="max-w-lg text-4xl font-semibold leading-[1.1] tracking-tight text-text xl:text-[46px]">
              Plan every hour, protect your focus.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-muted">
              Time blocking, Top 3 priorities, habits, hydration, notes, and two-way calendar sync arranged in one workspace.
            </p>
          </motion.div>

          {/* Animated floating bento preview cards */}
          <div className="grid max-w-lg grid-cols-2 gap-3.5">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: [0, -5, 0] }}
              transition={{
                opacity: { delay: 0.36, duration: 0.45 },
                y: { delay: 0.85, duration: 5.2, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="bento-card col-span-2 space-y-2.5 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Today&apos;s Top 3
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                  <Flame className="h-3 w-3" /> 14d streak
                </span>
              </div>
              <div className="space-y-1.5">
                {PREVIEW_TASKS.map((item, idx) => (
                  <motion.div
                    key={item.label}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.48 + idx * 0.1, type: 'spring', stiffness: 320, damping: 26 }}
                    className="flex items-center gap-2 rounded-xl border border-border/60 bg-bg/55 px-3 py-1.5 text-xs"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                        item.done ? 'bg-success text-bg' : 'border border-muted/50'
                      }`}
                    >
                      {item.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>
                    <span className={item.done ? 'text-muted line-through' : 'font-medium text-text'}>
                      {item.label}
                    </span>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: [0, 4, 0] }}
              transition={{
                opacity: { delay: 0.52, duration: 0.45 },
                y: { delay: 1.1, duration: 4.8, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="bento-card flex items-center gap-3 p-3.5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-water/15 text-water">
                <Droplets className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
                  Hydration
                </div>
                <div className="tabular text-sm font-semibold text-text">2.0 / 2.5 L</div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: [0, -4, 0] }}
              transition={{
                opacity: { delay: 0.62, duration: 0.45 },
                y: { delay: 1.35, duration: 5.6, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="bento-card flex items-center gap-3 p-3.5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <CalendarDays className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
                  Calendars
                </div>
                <div className="text-sm font-semibold text-text">Two-way sync</div>
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* Right Liquid-Glass Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28, delay: 0.08 }}
          className="bento-card mx-auto w-full max-w-md p-7 shadow-2xl lg:col-span-5"
        >
          {/* Mobile / compact header */}
          <div className="mb-6 flex flex-col items-center text-center lg:items-start lg:text-left">
            <div
              className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-surface/90 backdrop-blur-md lg:hidden"
              style={{
                boxShadow:
                  'inset 0 1px 0 rgba(255,255,255,0.25), 0 16px 32px -10px rgb(var(--glow-rgb) / 0.55)',
              }}
            >
              <SlateLogo size={32} motionMode="entrance" />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-text">
              {mode === 'signup' ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {mode === 'signup'
                ? 'Start syncing your days across desktop and web.'
                : 'Sign in to pick up right where you left off.'}
            </p>
          </div>

          {/* Mode switch glide pills */}
          <PillGlideGroup
            id="auth-mode"
            value={mode}
            onChange={(next) => {
              setMode(next);
              setError(null);
              setMessage(null);
            }}
            className="mb-5 w-full rounded-full"
            options={[
              { value: 'signup', label: 'Create account' },
              { value: 'signin', label: 'Sign in' },
            ]}
          />

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <AnimatePresence initial={false}>
              {mode === 'signup' && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -6 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -6 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="overflow-hidden"
                >
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Your name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Daksh"
                      className="input-field pl-10 text-xs"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="input-field pl-10 text-xs"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-medium text-muted">Password</label>
                {mode === 'signin' && isSupabaseConfigured && (
                  <button
                    type="button"
                    onClick={handleResetPassword}
                    disabled={submitting}
                    className="text-[11px] font-medium text-accent transition hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="input-field pl-10 pr-10 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 z-10 -translate-y-1/2 text-muted hover:text-text"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="rounded-xl border border-danger/40 bg-danger/15 px-3 py-2 text-xs text-danger"
                >
                  {error}
                </motion.div>
              )}
              {message && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="rounded-xl border border-success/40 bg-success/15 px-3 py-2 text-xs text-success"
                >
                  {message}
                </motion.div>
              )}
            </AnimatePresence>

            <MagneticButton
              type="submit"
              disabled={submitting}
              strength={0.2}
              className="btn-primary mt-1 w-full rounded-xl py-2.5 text-xs"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'signup'
                ? 'Create account & start setup'
                : 'Sign in to Slate'}
              {!submitting && <ArrowRight className="h-3.5 w-3.5" />}
            </MagneticButton>
          </form>

          <div className="mt-5 flex flex-col items-center gap-2 border-t border-border/40 pt-4">
            <button
              type="button"
              onClick={onSkipDemo}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-text"
            >
              Continue as guest
            </button>
            <span className="text-[10px] text-muted">
              {isSupabaseConfigured
                ? 'Cloud sync powered by Supabase'
                : 'Offline local mode (add Supabase keys in .env anytime)'}
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
