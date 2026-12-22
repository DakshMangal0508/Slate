import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Eye,
  EyeOff,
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

    // Local demo account creation (works completely offline until Supabase .env is added)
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
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-bg p-4 text-text">
      {/* Living Paper Shader backdrop */}
      <ShaderBackdrop
        variant={shaderStyle}
        colors={theme.shaderColors}
        speed={shaderSpeed}
        opacity={1}
        className="fixed inset-0 z-0"
      />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            theme.mode === 'light'
              ? 'radial-gradient(circle at center, rgba(255,255,255,0.16), rgba(248,250,252,0.42))'
              : 'radial-gradient(circle at center, rgba(8,12,24,0.18), rgba(6,10,20,0.52))',
        }}
      />
      <div className="canvas-grid pointer-events-none fixed inset-0 z-0 opacity-60" />

      {/* Liquid-glass Auth Card */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="bento-card relative z-10 w-full max-w-md p-7 shadow-2xl"
      >
        {/* Brand header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div
            className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-surface/90 backdrop-blur-md"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(255,255,255,0.25), 0 16px 32px -10px rgb(var(--glow-rgb) / 0.55)',
            }}
          >
            <SlateLogo size={32} />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">Slate</h1>
          <p className="mt-1 text-xs text-muted">
            Daily planner, time blocking, habits, and notes in one workspace.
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
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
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

          {error && (
            <div className="rounded-xl border border-danger/40 bg-danger/15 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-xl border border-success/40 bg-success/15 px-3 py-2 text-xs text-success">
              {message}
            </div>
          )}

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
              ? 'Cloud auth powered by Supabase'
              : 'Offline local account mode (connect Supabase in .env anytime)'}
          </span>
        </div>
      </motion.div>
    </div>
  );
}
