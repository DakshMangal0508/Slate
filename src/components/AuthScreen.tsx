import { AnimatePresence, motion } from 'motion/react';
import {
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
import type { ThemeDefinition, ThemeId } from '../lib/themes';
import type { AuthUser, ShaderVariant } from '../types/planner';
import { MagneticButton } from './MicroInteractions';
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

/**
 * Theme-tuned high-contrast split-card palettes matching the calm
 * bright-showcase / deep-form contrast of the wave card layout.
 */
const SPLIT_PALETTES: Record<
  ThemeId,
  { deep: string; light: string; lightText: string; lightMuted: string; aura: string; btn: string }
> = {
  'midnight-mint': {
    deep: '#10242c',
    light: '#f0f7f5',
    lightText: '#0f172a',
    lightMuted: '#52676f',
    aura: 'rgba(52, 211, 153, 0.16)',
    btn: '#34d399',
  },
  'offwhite-cobalt': {
    deep: '#11223d',
    light: '#f4f7fc',
    lightText: '#0f172a',
    lightMuted: '#51627e',
    aura: 'rgba(37, 99, 235, 0.14)',
    btn: '#60a5fa',
  },
  'charcoal-amber': {
    deep: '#1d1a16',
    light: '#f9f6f0',
    lightText: '#18181b',
    lightMuted: '#686055',
    aura: 'rgba(245, 158, 11, 0.16)',
    btn: '#fbbf24',
  },
  'alabaster-forest': {
    deep: '#1a3c2e',
    light: '#f4f7f4',
    lightText: '#14261c',
    lightMuted: '#55695d',
    aura: 'rgba(22, 101, 52, 0.14)',
    btn: '#6fa294',
  },
  'obsidian-violet': {
    deep: '#19152b',
    light: '#f6f4fb',
    lightText: '#111827',
    lightMuted: '#605a74',
    aura: 'rgba(167, 139, 250, 0.17)',
    btn: '#a78bfa',
  },
  'sand-terracotta': {
    deep: '#331c15',
    light: '#faf5f2',
    lightText: '#2c1a12',
    lightMuted: '#785a4d',
    aura: 'rgba(194, 65, 12, 0.14)',
    btn: '#ea7f53',
  },
};

/**
 * Single continuous SVG cubic-Bezier path with identical command count in both
 * states so Framer Motion morphs the organic S-wave smoothly across the card.
 *
 * viewBox = "0 0 1000 620"
 */
const WAVE_SIGNIN =
  'M 0 0 L 445 0 C 515 115, 640 155, 595 290 C 550 425, 495 490, 550 620 L 0 620 C 0 490, 0 425, 0 290 C 0 155, 0 115, 0 0 Z';

const WAVE_SIGNUP =
  'M 555 0 L 1000 0 C 1000 115, 1000 155, 1000 290 C 1000 425, 1000 490, 1000 620 L 450 620 C 505 490, 450 425, 405 290 C 360 155, 485 115, 555 0 Z';

const WAVE_SURGE_RIGHT =
  'M 120 0 L 1000 0 C 1000 115, 1000 155, 1000 290 C 1000 425, 1000 490, 1000 620 L 60 620 C 210 490, 40 425, 190 290 C 330 155, 40 115, 120 0 Z';

const WAVE_SURGE_LEFT =
  'M 0 0 L 880 0 C 960 115, 670 155, 810 290 C 960 425, 790 490, 940 620 L 0 620 C 0 490, 0 425, 0 290 C 0 155, 0 115, 0 0 Z';

export function AuthScreen({
  theme,
  shaderStyle,
  shaderSpeed,
  onAuthenticated,
  onSkipDemo,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [waveD, setWaveD] = useState<string | string[]>(WAVE_SIGNIN);
  const [contentVisible, setContentVisible] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pal = SPLIT_PALETTES[theme.id] ?? SPLIT_PALETTES['midnight-mint'];
  const isSignup = mode === 'signup';

  const switchMode = (next: 'signin' | 'signup') => {
    if (next === mode) return;
    setError(null);
    setMessage(null);
    setContentVisible(false);

    // Organic liquid surge across the card before settling on the opposite side
    if (next === 'signup') {
      setWaveD([WAVE_SIGNIN, WAVE_SURGE_RIGHT, WAVE_SIGNUP]);
    } else {
      setWaveD([WAVE_SIGNUP, WAVE_SURGE_LEFT, WAVE_SIGNIN]);
    }

    window.setTimeout(() => {
      setMode(next);
      window.setTimeout(() => {
        setContentVisible(true);
      }, 90);
    }, 340);
  };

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
    <div
      className="relative flex min-h-screen w-screen items-center justify-center overflow-hidden p-4 md:p-8"
      style={{ backgroundColor: pal.deep }}
    >
      {/* Subtle animated Paper Shader ambient aura behind the floating card */}
      <ShaderBackdrop
        variant={shaderStyle}
        colors={theme.shaderColors}
        speed={Math.max(0.12, shaderSpeed)}
        opacity={0.45}
        className="fixed inset-0 z-0"
      />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background: `radial-gradient(circle at 20% 20%, transparent 0%, ${pal.deep}cc 72%)`,
        }}
      />

      {/* Main Split Liquid-Wave Card */}
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 280, damping: 28 }}
        className="relative z-10 w-full max-w-[960px] overflow-hidden rounded-[28px] border border-white/15 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.65)] lg:h-[600px]"
        style={{ backgroundColor: pal.deep }}
      >
        {/* Continuous Liquid Morphing Wave Layer (Desktop) */}
        <svg
          viewBox="0 0 1000 620"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full lg:block"
          aria-hidden="true"
        >
          <motion.path
            initial={{ d: WAVE_SIGNIN }}
            animate={{ d: waveD }}
            transition={{
              duration: Array.isArray(waveD) ? 0.78 : 0.45,
              times: Array.isArray(waveD) ? [0, 0.48, 1] : undefined,
              ease: [0.65, 0, 0.35, 1],
            }}
            fill={pal.light}
          />
        </svg>

        {/* Mobile background fallback */}
        <div
          className="pointer-events-none absolute inset-0 z-0 lg:hidden"
          style={{ backgroundColor: pal.deep }}
        />

        {/* Content Grid */}
        <div className="relative z-10 grid h-full grid-cols-1 lg:grid-cols-2">
          {/* Bright Showcase Half (swaps left <-> right) */}
          <div
            className={`hidden h-full flex-col justify-between p-9 lg:flex ${
              isSignup ? 'lg:order-2' : 'lg:order-1'
            }`}
            style={{ color: pal.lightText }}
          >
            {/* Brand Lockup pinned to outer top corner */}
            <motion.div
              key={`brand-${mode}`}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: contentVisible ? 1 : 0, y: contentVisible ? 0 : -8 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className={`flex items-center gap-2.5 ${isSignup ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl shadow-sm"
                style={{ backgroundColor: pal.deep }}
              >
                <SlateLogo size={24} variant="mono" className="text-white" />
              </div>
              <div>
                <div className="text-lg font-semibold leading-none tracking-tight">Slate</div>
                <div
                  className="mt-0.5 text-[10px] font-medium uppercase tracking-widest"
                  style={{ color: pal.lightMuted }}
                >
                  Daily OS
                </div>
              </div>
            </motion.div>

            {/* Center soft circular aura composition with animated preview */}
            <motion.div
              key={`showcase-${mode}`}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{
                opacity: contentVisible ? 1 : 0,
                scale: contentVisible ? 1 : 0.95,
                y: contentVisible ? 0 : 12,
              }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col items-center justify-center py-4"
            >
              <div
                className="pointer-events-none absolute h-72 w-72 rounded-full"
                style={{
                  background: `radial-gradient(circle, ${pal.aura} 0%, transparent 72%)`,
                }}
              />

              {/* Central animated mini workspace cards */}
              <div className="relative w-full max-w-[300px] space-y-3">
                <motion.div
                  animate={{ y: [0, -5, 0] }}
                  transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="rounded-2xl border border-black/5 bg-white/85 p-4 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.3)] backdrop-blur-md"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: pal.lightMuted }}>
                      Today&apos;s Top 3
                    </span>
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: pal.aura, color: pal.lightText }}
                    >
                      <Flame className="h-2.5 w-2.5" /> 14d
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {PREVIEW_TASKS.map((t) => (
                      <div
                        key={t.label}
                        className="flex items-center gap-2 rounded-xl bg-black/[0.03] px-2.5 py-1.5 text-xs"
                      >
                        <span
                          className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: t.done ? pal.btn : 'transparent',
                            border: t.done ? 'none' : '1.5px solid rgba(15,23,42,0.22)',
                          }}
                        >
                          {t.done && <Check className="h-2.5 w-2.5 text-white stroke-[3]" />}
                        </span>
                        <span className={t.done ? 'line-through opacity-50' : 'font-medium'}>
                          {t.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>

                <motion.div
                  animate={{ y: [0, 4, 0] }}
                  transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
                  className="ml-auto flex w-fit items-center gap-2.5 rounded-2xl border border-black/5 bg-white/90 px-3.5 py-2 shadow-[0_14px_30px_-14px_rgba(15,23,42,0.25)]"
                >
                  <Droplets className="h-4 w-4 text-sky-500" />
                  <span className="tabular text-xs font-semibold">2.0 / 2.5 L hydrated</span>
                </motion.div>
              </div>
            </motion.div>

            {/* Minimal bottom copyright / tagline */}
            <motion.div
              animate={{ opacity: contentVisible ? 1 : 0 }}
              transition={{ duration: 0.28 }}
              className={`text-[10px] leading-relaxed ${isSignup ? 'text-right' : 'text-left'}`}
              style={{ color: pal.lightMuted }}
            >
              <div>© 2026 Slate</div>
              <div>Local-first · Two-way calendar sync</div>
            </motion.div>
          </div>

          {/* Deep Form Half (swaps right <-> left) */}
          <div
            className={`flex h-full flex-col justify-between p-8 sm:p-10 ${
              isSignup ? 'lg:order-1' : 'lg:order-2'
            } text-white`}
          >
            {/* Mobile-only logo */}
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
                <SlateLogo size={24} motionMode="entrance" />
              </div>
              <span className="text-xl font-semibold tracking-tight text-white">Slate</span>
            </div>

            <div className="my-auto mx-auto w-full max-w-[310px]">
              <motion.div
                key={`form-wrap-${mode}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: contentVisible ? 1 : 0, y: contentVisible ? 0 : 10 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              >
                <h1 className="mb-6 font-serif text-4xl font-semibold tracking-tight text-white">
                  {isSignup ? 'Register' : 'Login'}
                </h1>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <AnimatePresence initial={false}>
                    {isSignup && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <label className="mb-1.5 block text-xs font-medium text-white/80">
                          Full name
                        </label>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                          <input
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Enter your name"
                            className="w-full rounded-full border border-white/12 bg-black/25 py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-white/40 transition focus:border-white/45 focus:outline-none focus:ring-2 focus:ring-white/15"
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-white/80">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="w-full rounded-full border border-white/12 bg-black/25 py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-white/40 transition focus:border-white/45 focus:outline-none focus:ring-2 focus:ring-white/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-white/80">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        autoComplete={isSignup ? 'new-password' : 'current-password'}
                        className="w-full rounded-full border border-white/12 bg-black/25 py-2.5 pl-10 pr-10 text-xs text-white placeholder:text-white/40 transition focus:border-white/45 focus:outline-none focus:ring-2 focus:ring-white/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label="Toggle password visibility"
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/50 transition hover:text-white"
                      >
                        {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  {!isSignup && isSupabaseConfigured && (
                    <div className="text-right">
                      <button
                        type="button"
                        onClick={handleResetPassword}
                        disabled={submitting}
                        className="text-[11px] font-medium text-white/65 underline underline-offset-2 transition hover:text-white"
                      >
                        Forgot Password?
                      </button>
                    </div>
                  )}

                  <AnimatePresence>
                    {error && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="rounded-2xl border border-red-400/35 bg-red-500/15 px-3.5 py-2 text-xs text-red-200"
                      >
                        {error}
                      </motion.div>
                    )}
                    {message && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs text-emerald-200"
                      >
                        {message}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <MagneticButton
                    type="submit"
                    disabled={submitting}
                    strength={0.18}
                    className="w-full rounded-full py-2.5 text-xs font-semibold text-[#0b171c] shadow-lg transition hover:brightness-110 disabled:opacity-60"
                    style={{ backgroundColor: pal.btn }}
                  >
                    {submitting
                      ? 'Please wait...'
                      : isSignup
                      ? 'Create account'
                      : 'Login'}
                  </MagneticButton>
                </form>

                {/* Mode flip link triggers the liquid wave sweep */}
                <div className="mt-5 text-center text-xs text-white/65">
                  {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode(isSignup ? 'signin' : 'signup')}
                    className="font-semibold text-white underline underline-offset-2 transition hover:opacity-85"
                  >
                    {isSignup ? 'Login' : 'Register Now'}
                  </button>
                </div>
              </motion.div>
            </div>

            {/* Subtle footer */}
            <motion.div
              animate={{ opacity: contentVisible ? 1 : 0 }}
              transition={{ duration: 0.28 }}
              className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[10px] text-white/50"
            >
              <button
                type="button"
                onClick={onSkipDemo}
                className="underline underline-offset-2 transition hover:text-white"
              >
                Continue as guest
              </button>
              <span>
                {isSupabaseConfigured ? 'Synced with Supabase' : 'Local offline mode'}
              </span>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
