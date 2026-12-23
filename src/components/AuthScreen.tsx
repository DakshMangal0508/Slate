import { AnimatePresence, motion } from 'motion/react';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
  onAuthenticated: (user: AuthUser, isNewAccount: boolean) => void | Promise<void>;
  onSkipDemo: () => void;
  onOpenLegal?: (page: 'privacy' | 'terms' | 'contact') => void;
}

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
  'M 0 0 L 420 0 C 460 115, 515 155, 485 290 C 455 425, 425 495, 465 620 L 0 620 C 0 495, 0 425, 0 290 C 0 155, 0 115, 0 0 Z';

const WAVE_SIGNUP =
  'M 580 0 L 1000 0 C 1000 115, 1000 155, 1000 290 C 1000 425, 1000 495, 1000 620 L 535 620 C 575 495, 545 425, 515 290 C 485 155, 540 115, 580 0 Z';

const WAVE_SURGE_RIGHT =
  'M 120 0 L 1000 0 C 1000 115, 1000 155, 1000 290 C 1000 425, 1000 490, 1000 620 L 60 620 C 210 490, 40 425, 190 290 C 330 155, 40 115, 120 0 Z';

const WAVE_SURGE_LEFT =
  'M 0 0 L 880 0 C 960 115, 670 155, 810 290 C 960 425, 790 490, 940 620 L 0 620 C 0 490, 0 425, 0 290 C 0 155, 0 115, 0 0 Z';

// Matching narrow/mobile downward S-wave paths (fill=pal.light so live ShaderBackdrop shows cleanly underneath)
const MOBILE_WAVE_SIGNIN =
  'M 0 0 L 400 0 L 400 20 C 290 0, 110 38, 0 16 Z';

const MOBILE_WAVE_SIGNUP =
  'M 0 0 L 400 0 L 400 14 C 290 38, 110 0, 0 22 Z';

const MOBILE_WAVE_SURGE_TO_SIGNUP =
  'M 0 0 L 400 0 L 400 6 C 270 36, 130 38, 0 4 Z';

const MOBILE_WAVE_SURGE_TO_SIGNIN =
  'M 0 0 L 400 0 L 400 30 C 270 2, 130 2, 0 32 Z';

export function AuthScreen({
  theme,
  shaderStyle,
  shaderSpeed,
  onAuthenticated,
  onSkipDemo,
  onOpenLegal,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [waveD, setWaveD] = useState<string | string[]>(WAVE_SIGNIN);
  const [mobileWaveD, setMobileWaveD] = useState<string | string[]>(MOBILE_WAVE_SIGNIN);
  const [waveSweepKey, setWaveSweepKey] = useState(0);
  const [terraceDirection, setTerraceDirection] = useState<'up' | 'down'>('up');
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
  const switchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
    };
  }, []);

  const switchMode = (next: 'signin' | 'signup') => {
    if (next === mode) return;
    setError(null);
    setMessage(null);
    setContentVisible(false);

    // Organic liquid surge across the card before settling on the opposite side
    if (next === 'signup') {
      setWaveD([WAVE_SIGNIN, WAVE_SURGE_RIGHT, WAVE_SIGNUP]);
      setMobileWaveD([MOBILE_WAVE_SIGNIN, MOBILE_WAVE_SURGE_TO_SIGNUP, MOBILE_WAVE_SIGNUP]);
      setTerraceDirection('up');
    } else {
      setWaveD([WAVE_SIGNUP, WAVE_SURGE_LEFT, WAVE_SIGNIN]);
      setMobileWaveD([MOBILE_WAVE_SIGNUP, MOBILE_WAVE_SURGE_TO_SIGNIN, MOBILE_WAVE_SIGNIN]);
      setTerraceDirection('down');
    }
    setWaveSweepKey((k) => k + 1);

    // Swap form right as the wave crest crosses center, with zero dead pause
    if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
    switchTimerRef.current = window.setTimeout(() => {
      setMode(next);
      requestAnimationFrame(() => setContentVisible(true));
    }, 200);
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
    try {
      const { error: resetErr } = await client.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: window.location.origin,
      });
      if (resetErr) setError(resetErr.message);
      else setMessage('Password reset email sent. Check your inbox for the recovery link.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send password reset email.');
    } finally {
      setSubmitting(false);
    }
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
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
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
            await onAuthenticated(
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
            await onAuthenticated(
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
      className="relative h-screen w-screen overflow-hidden"
      style={{ backgroundColor: pal.deep }}
    >
      {/* Full-viewport animated Paper Shader flowing behind the deep form half */}
      <ShaderBackdrop
        variant={shaderStyle}
        colors={theme.shaderColors}
        speed={Math.max(0.28, shaderSpeed)}
        distortion={0.9}
        swirl={0.7}
        opacity={0.62}
        className="pointer-events-none fixed inset-0 z-0"
      />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background: `radial-gradient(circle at 72% 30%, transparent 0%, ${pal.deep}55 70%, ${pal.deep}b3 100%)`,
        }}
      />

      {/* Full-viewport Liquid Wave Split Container */}
      <div className="relative z-10 h-full w-full overflow-hidden">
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
              duration: Array.isArray(waveD) ? 0.62 : 0.35,
              times: Array.isArray(waveD) ? [0, 0.42, 1] : undefined,
              ease: [0.45, 0, 0.2, 1],
            }}
            fill={pal.light}
          />
        </svg>

        {/* Vertical Stepped Terraces cascade — sits ABOVE the S-wave and BELOW the logo/form */}
        <div
          key={`auth-terraces-${waveSweepKey}`}
          className="pointer-events-none absolute inset-0 z-[5] overflow-hidden"
          aria-hidden="true"
        >
          {[0, 1, 2, 3, 4].map((i) => {
            const isInitial = waveSweepKey === 0;
            const isUp = terraceDirection === 'up';
            const delay = isInitial
              ? i * 0.09
              : (isUp ? i : 4 - i) * 0.075;
            const fromY = isUp ? '105%' : '-105%';
            const exitY = isUp ? '-105%' : '105%';
            return (
              <motion.div
                key={i}
                initial={{
                  y: isInitial ? '0%' : fromY,
                  opacity: isInitial ? 1 : 0.95,
                }}
                animate={{
                  y: isInitial ? '-104%' : [fromY, '0%', exitY],
                  opacity: isInitial ? 0 : [0.35, 1, 0],
                }}
                transition={{
                  duration: isInitial ? 1.15 : 1.05,
                  delay,
                  times: isInitial ? undefined : [0, 0.42, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="absolute top-[-2%] h-[104%]"
                style={{
                  left: `calc(${i * 20}% - 1px)`,
                  width: 'calc(20% + 2px)',
                  background: isUp
                    ? `linear-gradient(180deg, ${pal.btn}44 0%, ${theme.accent2Hex}22 38%, ${pal.btn}14 100%)`
                    : `linear-gradient(0deg, ${pal.btn}44 0%, ${theme.accent2Hex}22 38%, ${pal.btn}14 100%)`,
                  borderLeft: `1px solid ${pal.btn}26`,
                  borderRight: `1px solid ${pal.btn}14`,
                  boxShadow: `inset 0 ${isUp ? '1px' : '-1px'} 0 ${pal.btn}55`,
                }}
              >
                <span
                  className="absolute left-0 right-0 h-[3px]"
                  style={{
                    [isUp ? 'top' : 'bottom']: 0,
                    background: `linear-gradient(90deg, ${theme.accent2Hex} 0%, ${pal.btn} 50%, ${theme.accent2Hex} 100%)`,
                    boxShadow: `0 0 22px ${pal.btn}cc, 0 0 8px ${pal.btn}`,
                  }}
                />
              </motion.div>
            );
          })}
        </div>

        {/* Content Grid */}
        <div className="relative z-20 grid h-full w-full grid-cols-1 overflow-y-auto lg:grid-cols-2 lg:overflow-hidden">
          {/* Bright Showcase Half (swaps left <-> right) */}
          <div
            className={`hidden h-full flex-col justify-between p-10 xl:p-14 lg:flex ${
              isSignup ? 'lg:order-2 lg:pl-20 xl:pl-24' : 'lg:order-1 lg:pr-20 xl:pr-24'
            }`}
            style={{ color: pal.lightText }}
          >
            {/* Quiet top spacer keeps the hero logo optically centered */}
            <div className="h-6" aria-hidden="true" />

            {/* Center hero: Stepped Terraces animated blueprint logo as the unmistakable subject */}
            <motion.div
              key={`showcase-${mode}`}
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{
                opacity: contentVisible ? 1 : 0,
                scale: contentVisible ? 1 : 0.97,
                y: contentVisible ? 0 : 8,
              }}
              transition={{ duration: contentVisible ? 0.28 : 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col items-center justify-center text-center"
            >
              <motion.div
                animate={{ scale: [0.95, 1.06, 0.95], opacity: [0.85, 1, 0.85] }}
                transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute h-96 w-96 rounded-full"
                style={{
                  background: `radial-gradient(circle, ${pal.aura} 0%, transparent 70%)`,
                }}
              />

              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
                className="relative flex h-56 w-64 items-center justify-center"
                style={{ color: pal.lightText }}
              >
                <SlateLogo
                  key={`hero-logo-${mode}`}
                  size={210}
                  inkColor={pal.lightText}
                  motionMode="blueprint"
                />
              </motion.div>

              <motion.h2
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: contentVisible ? 1 : 0, y: contentVisible ? 0 : 6 }}
                transition={{ delay: contentVisible ? 0.2 : 0, duration: 0.3 }}
                className="font-display relative mt-3 text-4xl font-bold tracking-tight"
                style={{ color: pal.lightText }}
              >
                Slate
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: contentVisible ? 1 : 0, y: contentVisible ? 0 : 4 }}
                transition={{ delay: contentVisible ? 0.28 : 0, duration: 0.3 }}
                className="relative mt-2 max-w-xs text-sm leading-relaxed"
                style={{ color: pal.lightMuted }}
              >
                A calm workspace for planning every day.
              </motion.p>
            </motion.div>

            {/* Minimal bottom copyright / tagline */}
            <motion.div
              animate={{ opacity: contentVisible ? 1 : 0 }}
              transition={{ duration: 0.28 }}
              className={`text-[10px] leading-relaxed ${isSignup ? 'text-right' : 'text-left'}`}
              style={{ color: pal.lightMuted }}
            >
              <div>© 2026 Slate</div>
              <div>Offline-ready daily planning and calendar sync</div>
            </motion.div>
          </div>

          {/* Deep Form Half (swaps right <-> left) */}
          <div
            className={`flex min-h-full flex-col justify-between lg:min-h-0 lg:h-full lg:p-12 xl:p-14 ${
              isSignup ? 'lg:order-1 lg:pr-20 xl:pr-24' : 'lg:order-2 lg:pl-20 xl:pl-24'
            } text-white`}
          >
            {/* Mobile / narrow-pane hero band: curved bright showcase sitting directly over the live animated shader */}
            <div className="relative lg:hidden">
              <div
                className="relative flex flex-col items-center justify-center overflow-hidden px-6 pb-4 pt-8 text-center"
                style={{ backgroundColor: pal.light, color: pal.lightText }}
              >
                <motion.div
                  animate={{ scale: [0.94, 1.08, 0.94], opacity: [0.8, 1, 0.8] }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute h-52 w-52 rounded-full"
                  style={{
                    background: `radial-gradient(circle, ${pal.aura} 0%, transparent 72%)`,
                  }}
                />
                <motion.div
                  key={`mobile-hero-${mode}`}
                  initial={{ opacity: 0, scale: 0.95, y: 6 }}
                  animate={{ opacity: contentVisible ? 1 : 0, scale: contentVisible ? 1 : 0.96, y: contentVisible ? 0 : 6 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="relative flex flex-col items-center"
                >
                  <motion.div
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="flex h-28 w-28 items-center justify-center"
                  >
                    <SlateLogo
                      key={`mobile-hero-logo-${mode}`}
                      size={108}
                      inkColor={pal.lightText}
                      motionMode="blueprint"
                    />
                  </motion.div>
                  <h2
                    className="font-display mt-2 text-2xl font-bold tracking-tight"
                    style={{ color: pal.lightText }}
                  >
                    Slate
                  </h2>
                  <p
                    className="mt-1 max-w-[260px] text-xs leading-relaxed"
                    style={{ color: pal.lightMuted }}
                  >
                    A calm workspace for planning every day.
                  </p>
                </motion.div>

                {/* Subtle liquid ripple wash over the narrow hero when switching modes */}
                {waveSweepKey > 0 && (
                  <motion.div
                    key={`mobile-sweep-${waveSweepKey}`}
                    initial={{ y: '-100%', opacity: 0.22 }}
                    animate={{ y: '100%', opacity: 0 }}
                    transition={{ duration: 0.56, ease: [0.45, 0, 0.2, 1] }}
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `linear-gradient(180deg, transparent 0%, ${pal.btn}55 55%, transparent 100%)`,
                    }}
                  />
                )}
              </div>

              {/* Downward curved wave filled with pal.light so live ShaderBackdrop shows cleanly right beneath it */}
              <svg
                viewBox="0 0 400 40"
                preserveAspectRatio="none"
                className="pointer-events-none -mt-px block h-10 w-full"
                aria-hidden="true"
              >
                <motion.path
                  initial={{ d: MOBILE_WAVE_SIGNIN }}
                  animate={{ d: mobileWaveD }}
                  transition={{
                    duration: Array.isArray(mobileWaveD) ? 0.56 : 0.35,
                    times: Array.isArray(mobileWaveD) ? [0, 0.42, 1] : undefined,
                    ease: [0.45, 0, 0.2, 1],
                  }}
                  fill={pal.light}
                />
              </svg>
            </div>

            <div className="mx-auto flex w-full max-w-[360px] flex-1 flex-col justify-center px-7 pb-6 pt-6 sm:px-10 lg:px-0 lg:py-0">
              <motion.div
                key={`form-wrap-${mode}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: contentVisible ? 1 : 0, y: contentVisible ? 0 : 6 }}
                transition={{ duration: contentVisible ? 0.26 : 0.14, ease: [0.22, 1, 0.36, 1] }}
              >
                <h1 className="mb-6 font-display text-[40px] font-bold leading-none tracking-tight text-white">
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
                            className="w-full rounded-full border border-white/15 bg-black/45 py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-white/45 transition focus:border-white/50 focus:outline-none focus:ring-2 focus:ring-white/20 lg:bg-black/35 lg:backdrop-blur-md"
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
                        className="w-full rounded-full border border-white/15 bg-black/45 py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-white/45 transition focus:border-white/50 focus:outline-none focus:ring-2 focus:ring-white/20 lg:bg-black/35 lg:backdrop-blur-md"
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
                        placeholder="At least 8 characters"
                        autoComplete={isSignup ? 'new-password' : 'current-password'}
                        className="w-full rounded-full border border-white/15 bg-black/45 py-2.5 pl-10 pr-10 text-xs text-white placeholder:text-white/45 transition focus:border-white/50 focus:outline-none focus:ring-2 focus:ring-white/20 lg:bg-black/35 lg:backdrop-blur-md"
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
              className="flex flex-wrap items-center justify-between gap-2 px-7 pb-6 pt-2 text-[10px] text-white/50 sm:px-10 lg:mt-6 lg:p-0"
            >
              <button
                type="button"
                onClick={onSkipDemo}
                className="underline underline-offset-2 transition hover:text-white"
              >
                Continue as guest
              </button>
              <div className="flex items-center gap-3">
                {onOpenLegal && (
                  <>
                    <a
                      href="/privacy"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal('privacy');
                      }}
                      className="transition hover:text-white"
                    >
                      Privacy
                    </a>
                    <a
                      href="/terms"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal('terms');
                      }}
                      className="transition hover:text-white"
                    >
                      Terms
                    </a>
                    <a
                      href="/contact"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal('contact');
                      }}
                      className="transition hover:text-white"
                    >
                      Contact Us
                    </a>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
