import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  CloudRain,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  setAmbientNoise,
  setAmbientVolume,
  stopAmbientNoise,
  type AmbientMode,
} from '../lib/sounds';
import type { ThemeDefinition } from '../lib/themes';
import type { ShaderVariant } from '../types/planner';
import { FocusOrb } from './FocusOrb';
import {
  MagneticButton,
  PillGlideGroup,
  ProgressMorphButton,
} from './MicroInteractions';
import { ShaderBackdrop } from './ShaderBackdrop';

interface FocusSessionProps {
  open: boolean;
  minimized: boolean;
  title: string;
  blockId?: string;
  initialMinutes: number;
  theme: ThemeDefinition;
  shaderStyle: ShaderVariant;
  shaderSpeed: number;
  onMinimize: () => void;
  onRestore: () => void;
  onClose: () => void;
  onCompleteSession: (blockId?: string) => void;
}

const PRESETS = [
  { value: 15, label: '15m Sprint' },
  { value: 25, label: '25m Focus' },
  { value: 50, label: '50m Deep' },
  { value: 5, label: '5m Break' },
];

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function FocusTimerOverlay({
  open,
  minimized,
  title,
  blockId,
  initialMinutes,
  theme,
  shaderStyle,
  shaderSpeed,
  onMinimize,
  onRestore,
  onClose,
  onCompleteSession,
}: FocusSessionProps) {
  const [durationMin, setDurationMin] = useState(initialMinutes);
  const [secondsLeft, setSecondsLeft] = useState(initialMinutes * 60);
  const [running, setRunning] = useState(false);
  const [ambient, setAmbient] = useState<AmbientMode>('off');
  const [ambientVol, setAmbientVol] = useState(0.35);

  const onCompleteRef = useRef(onCompleteSession);
  useEffect(() => {
    onCompleteRef.current = onCompleteSession;
  }, [onCompleteSession]);
  const endAtRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  // Reset when a new session opens
  useEffect(() => {
    if (open) {
      setDurationMin(initialMinutes);
      setSecondsLeft(initialMinutes * 60);
      endAtRef.current = Date.now() + initialMinutes * 60 * 1000;
      completedRef.current = false;
      setRunning(true);
    } else {
      setRunning(false);
      endAtRef.current = null;
      setAmbient('off');
      stopAmbientNoise();
    }
  }, [open, initialMinutes, title, blockId]);

  // Drift-free countdown tick derived from wall-clock target end timestamp
  useEffect(() => {
    if (!open || !running) {
      endAtRef.current = null;
      return;
    }
    if (!endAtRef.current) {
      endAtRef.current = Date.now() + secondsLeft * 1000;
    }
    const tick = () => {
      if (!endAtRef.current) return;
      const remaining = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0 && !completedRef.current) {
        completedRef.current = true;
        endAtRef.current = null;
        setRunning(false);
        onCompleteRef.current(blockId);
      }
    };
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, running, blockId]);

  // Ambient Web Audio control
  useEffect(() => {
    if (!open) return;
    setAmbientNoise(ambient, ambientVol);
  }, [ambient, open]);

  useEffect(() => {
    if (ambient !== 'off') setAmbientVolume(ambientVol);
  }, [ambientVol, ambient]);

  // Cleanup on unmount
  useEffect(() => () => stopAmbientNoise(), []);

  if (!open) return null;

  const totalSec = Math.max(1, durationMin * 60);
  const progressPct = ((totalSec - secondsLeft) / totalSec) * 100;

  // Minimized floating corner pill so users can check water/notes while timer runs
  if (minimized) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.95 }}
        className="floating-dock fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full px-4 py-2"
      >
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{
            backgroundColor: theme.accentHex,
            boxShadow: running ? `0 0 12px ${theme.accentHex}` : undefined,
          }}
        />
        <div className="text-xs">
          <div className="max-w-[140px] truncate font-semibold text-text">{title}</div>
          <div className="tabular font-mono text-[11px] text-accent">
            {formatCountdown(secondsLeft)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-2 text-text hover:bg-accent hover:text-accent-fg"
        >
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={onRestore}
          title="Expand focus mode"
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-text"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          title="End session"
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-danger"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </motion.div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        key="focus-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-bg p-6 lg:p-10"
      >
        {/* Full-screen calm living Paper Shader */}
        <ShaderBackdrop
          variant={shaderStyle}
          colors={theme.shaderColors}
          speed={Math.max(0.08, shaderSpeed * 0.7)}
          opacity={0.92}
          className="fixed inset-0 z-0"
        />
        <div
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background:
              theme.mode === 'light'
                ? 'radial-gradient(circle at center, rgba(255,255,255,0.22), rgba(248,250,252,0.72))'
                : 'radial-gradient(circle at center, rgba(10,14,26,0.2), rgba(6,10,20,0.76))',
          }}
        />

        {/* Top bar */}
        <div className="relative z-10 flex w-full max-w-4xl items-center justify-between">
          <span className="floating-dock rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-text">
            Deep Work Focus
          </span>
          <div className="floating-dock flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              onClick={onMinimize}
              title="Minimize to corner pill"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-text"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Exit focus mode"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-danger"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center Orb Timer */}
        <div className="relative z-10 flex flex-col items-center gap-6 text-center">
          <div>
            <h2 className="font-serif text-3xl font-semibold tracking-tight text-text lg:text-4xl">
              {title}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {running
                ? 'Stay with this single block. Everything else can wait.'
                : 'Paused — resume whenever you are ready.'}
            </p>
          </div>

          <FocusOrb
            percent={progressPct}
            size={260}
            primaryColor={theme.accentHex}
            secondaryColor={theme.accent2Hex}
          >
            <div className="tabular font-mono text-5xl font-bold tracking-tight text-text">
              {formatCountdown(secondsLeft)}
            </div>
            <div className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
              {Math.round(progressPct)}% complete
            </div>
          </FocusOrb>

          {/* Preset duration pills */}
          <PillGlideGroup
            id="focus-presets"
            value={durationMin}
            onChange={(mins) => {
              setDurationMin(mins);
              setSecondsLeft(mins * 60);
              setRunning(false);
            }}
            className="rounded-full"
            options={PRESETS}
          />

          {/* Primary controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSecondsLeft(durationMin * 60);
                setRunning(false);
              }}
              className="floating-dock flex h-11 w-11 items-center justify-center rounded-full text-muted transition hover:text-text active:scale-95"
              title="Reset timer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <MagneticButton
              onClick={() => setRunning((r) => !r)}
              strength={0.22}
              className="btn-primary h-12 rounded-full px-8 text-sm"
            >
              {running ? (
                <>
                  <Pause className="h-4 w-4" /> Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" /> {secondsLeft === 0 ? 'Restart' : 'Resume'}
                </>
              )}
            </MagneticButton>

            <ProgressMorphButton
              label="Complete Block"
              doneLabel="Streak Locked!"
              icon={<CheckCircle2 className="h-4 w-4" />}
              durationMs={480}
              className="floating-dock h-11 rounded-full px-5 text-xs font-semibold text-success transition hover:border-success/50"
              onAction={() => {
                setRunning(false);
                onCompleteSession(blockId);
                window.setTimeout(onClose, 750);
              }}
            />
          </div>
        </div>

        {/* Bottom Ambient Audio Control Dock */}
        <div className="floating-dock relative z-10 flex flex-wrap items-center justify-center gap-3 rounded-full px-4 py-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
            <Volume2 className="h-3.5 w-3.5 text-accent" /> Sound
          </span>
          <PillGlideGroup
            id="focus-ambient"
            value={ambient}
            onChange={setAmbient}
            className="rounded-full"
            options={[
              { value: 'off', label: 'Off' },
              {
                value: 'brown',
                label: (
                  <>
                    <Waves className="h-3 w-3" /> Brown Noise
                  </>
                ),
              },
              {
                value: 'rain',
                label: (
                  <>
                    <CloudRain className="h-3 w-3" /> Soft Rain
                  </>
                ),
              },
            ]}
          />
          {ambient !== 'off' && (
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={ambientVol}
              onChange={(e) => setAmbientVol(Number(e.target.value))}
              className="w-24 cursor-pointer accent-[rgb(var(--color-accent))]"
              aria-label="Ambient noise volume"
            />
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
