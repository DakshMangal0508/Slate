import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { Check, Loader2, Search, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';

/* ==========================================================================
   1. TOGGLE SQUASH — Elastic spring toggle switch that squashes & stretches
   ========================================================================== */
export function SquashToggle({
  checked,
  onChange,
  label,
  size = 'md',
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  size?: 'sm' | 'md';
}) {
  const [pressing, setPressing] = useState(false);
  const dims =
    size === 'sm'
      ? { track: 'h-5 w-9', thumb: 'h-3.5 w-3.5', shift: 16 }
      : { track: 'h-6 w-11', thumb: 'h-4.5 w-4.5', shift: 20 };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      onPointerDown={() => setPressing(true)}
      onPointerUp={() => setPressing(false)}
      onPointerLeave={() => setPressing(false)}
      className={`relative inline-flex shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-accent/30 ${dims.track} ${
        checked ? 'border-accent bg-accent' : 'border-border bg-surface-2'
      }`}
    >
      <motion.span
        animate={{
          x: checked ? dims.shift : 0,
          scaleX: pressing ? 1.38 : 1,
          scaleY: pressing ? 0.78 : 1,
        }}
        transition={{ type: 'spring', stiffness: 560, damping: 24, mass: 0.7 }}
        style={{
          transformOrigin: checked ? 'right center' : 'left center',
          width: size === 'sm' ? 14 : 18,
          height: size === 'sm' ? 14 : 18,
        }}
        className="block rounded-full bg-white shadow-sm"
      />
    </button>
  );
}

/* ==========================================================================
   2. HOLD TO CONFIRM — Press & hold fill bar for destructive/safe actions
   ========================================================================== */
export function HoldToConfirmButton({
  children,
  confirmLabel = 'Hold...',
  durationMs = 900,
  onConfirm,
  className = '',
  fillClass = 'bg-danger/30',
  title,
  disabled = false,
}: {
  children: ReactNode;
  confirmLabel?: string;
  durationMs?: number;
  onConfirm: () => void;
  className?: string;
  fillClass?: string;
  title?: string;
  disabled?: boolean;
}) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const stop = () => {
    setHolding(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setProgress(0);
  };

  const start = () => {
    if (confirmed || disabled) return;
    setHolding(true);
    startRef.current = performance.now();
    const tick = (now: number) => {
      const pct = Math.min(1, (now - startRef.current) / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        setConfirmed(true);
        setHolding(false);
        onConfirm();
        window.setTimeout(() => {
          setConfirmed(false);
          setProgress(0);
        }, 900);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <motion.button
      type="button"
      disabled={disabled}
      title={title ?? 'Press and hold to confirm'}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      className={`relative select-none overflow-hidden ${className}`}
    >
      <span
        className={`pointer-events-none absolute inset-y-0 left-0 transition-none ${fillClass}`}
        style={{ width: `${progress * 100}%` }}
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {confirmed ? (
          <>
            <Check className="h-3.5 w-3.5" /> Done
          </>
        ) : holding ? (
          confirmLabel
        ) : (
          children
        )}
      </span>
    </motion.button>
  );
}

/* ==========================================================================
   3. MAGNETIC BUTTON — Subtle spring attraction toward the cursor
   ========================================================================== */
export function MagneticButton({
  children,
  className = '',
  strength = 0.28,
  onClick,
  type = 'button',
  title,
  disabled,
  style,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
  onClick?: () => void;
  type?: 'button' | 'submit';
  title?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 320, damping: 18, mass: 0.5 });
  const sy = useSpring(y, { stiffness: 320, damping: 18, mass: 0.5 });

  const handleMove = (e: ReactMouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (rect.left + rect.width / 2)) * strength);
    y.set((e.clientY - (rect.top + rect.height / 2)) * strength);
  };

  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={reset}
      whileTap={{ scale: 0.94 }}
      style={{ ...style, x: sx, y: sy }}
      className={className}
    >
      {children}
    </motion.button>
  );
}

/* ==========================================================================
   4. TAP PILL GLIDE — Smooth shared-element layoutId segmented pill control
   ========================================================================== */
export function PillGlideGroup<T extends string | number>({
  id,
  options,
  value,
  onChange,
  activePillClass = 'bg-accent shadow-sm',
  activeTextClass = 'text-accent-fg',
  className = '',
}: {
  id: string;
  options: Array<{ value: T; label: ReactNode }>;
  value: T | null;
  onChange: (val: T) => void;
  activePillClass?: string;
  activeTextClass?: string;
  className?: string;
}) {
  return (
    <div
      className={`surface-well inline-flex items-center gap-0.5 rounded-xl p-1 ${className}`}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <motion.button
            key={String(opt.value)}
            type="button"
            whileTap={{ scale: 0.93 }}
            onClick={() => onChange(opt.value)}
            className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              active ? activeTextClass : 'text-muted hover:text-text'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`pill-glide-${id}`}
                transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                className={`absolute inset-0 rounded-lg ${activePillClass}`}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1">
              {opt.label}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   5. SKELETON HANDOFF — Crisp shimmer skeleton handing off to real view
   ========================================================================== */
export function SkeletonHandoff({
  handoffKey,
  delayMs = 150,
  children,
}: {
  handoffKey: string;
  delayMs?: number;
  children: ReactNode;
}) {
  const [ready, setReady] = useState(true);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setReady(false);
    const id = window.setTimeout(() => setReady(true), delayMs);
    return () => window.clearTimeout(id);
  }, [handoffKey, delayMs]);

  return (
    <AnimatePresence mode="wait">
      {!ready ? (
        <motion.div
          key={`skel-${handoffKey}`}
          initial={{ opacity: 0.4 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          <div className="col-span-full h-28 animate-pulse rounded-[1.5rem] border border-border/50 bg-surface-2/65" />
          <div className="h-36 animate-pulse rounded-2xl border border-border/50 bg-surface-2/60" />
          <div className="h-36 animate-pulse rounded-2xl border border-border/50 bg-surface-2/60" />
          <div className="h-36 animate-pulse rounded-2xl border border-border/50 bg-surface-2/60" />
        </motion.div>
      ) : (
        <motion.div
          key={`content-${handoffKey}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="h-full"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ==========================================================================
   6. BUTTON TO PROGRESS — Idle -> Progress bar/spinner -> Checkmark morph
   ========================================================================== */
export function ProgressMorphButton({
  label,
  doneLabel = 'Done',
  icon,
  durationMs = 520,
  onAction,
  className = 'btn-primary text-xs',
  type = 'button',
}: {
  label: string;
  doneLabel?: string;
  icon?: ReactNode;
  durationMs?: number;
  onAction: () => void | Promise<void>;
  className?: string;
  type?: 'button' | 'submit';
}) {
  const [phase, setPhase] = useState<'idle' | 'working' | 'done'>('idle');
  const resetTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  const run = async () => {
    if (phase !== 'idle') return;
    setPhase('working');
    try {
      await Promise.all([
        Promise.resolve(onAction()),
        new Promise((r) => window.setTimeout(r, durationMs)),
      ]);
      if (!mountedRef.current) return;
      setPhase('done');
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setPhase('idle');
      }, 1300);
    } catch {
      if (mountedRef.current) setPhase('idle');
    }
  };

  return (
    <motion.button
      type={type}
      onClick={run}
      layout
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 460, damping: 28 }}
      className={`relative overflow-hidden ${className}`}
    >
      {phase === 'working' && (
        <motion.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: durationMs / 1000, ease: 'easeInOut' }}
          style={{ transformOrigin: 'left' }}
          className="pointer-events-none absolute inset-0 bg-white/25"
        />
      )}
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'idle' && (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="relative z-10 inline-flex items-center gap-1.5"
          >
            {icon}
            {label}
          </motion.span>
        )}
        {phase === 'working' && (
          <motion.span
            key="working"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            className="relative z-10 inline-flex items-center gap-1.5"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Working...
          </motion.span>
        )}
        {phase === 'done' && (
          <motion.span
            key="done"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ type: 'spring', stiffness: 500, damping: 22 }}
            className="relative z-10 inline-flex items-center gap-1.5"
          >
            <Check className="h-3.5 w-3.5 stroke-[3]" />
            {doneLabel}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

/* ==========================================================================
   7. ORIGIN-AWARE MENU — Scales cleanly out from its trigger anchor corner
   ========================================================================== */
export function OriginAwareMenu({
  trigger,
  items,
  align = 'right',
}: {
  trigger: ReactNode;
  items: Array<{
    label: string;
    icon?: ReactNode;
    hint?: string;
    onClick: () => void;
    danger?: boolean;
  }>;
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.82, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: -4 }}
            transition={{ type: 'spring', stiffness: 520, damping: 30 }}
            style={{ transformOrigin: align === 'right' ? 'top right' : 'top left' }}
            className={`absolute top-10 z-50 min-w-[196px] rounded-2xl border border-border/90 bg-surface/95 p-1.5 shadow-xl backdrop-blur-2xl ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            {items.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  item.onClick();
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                  item.danger
                    ? 'text-danger hover:bg-danger/10'
                    : 'text-text hover:bg-surface-2'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {item.icon}
                  {item.label}
                </span>
                {item.hint && <span className="font-mono text-[10px] text-muted">{item.hint}</span>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ==========================================================================
   8. SEARCH EXPAND — Compact icon pill that springs open into a search input
   ========================================================================== */
export function SearchExpand({
  value,
  onChange,
  placeholder = 'Search...',
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const [expanded, setExpanded] = useState(Boolean(value));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (expanded) inputRef.current?.focus();
  }, [expanded]);

  return (
    <motion.div
      layout
      animate={{ width: expanded || value ? 220 : 36 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className="flex h-9 items-center overflow-hidden rounded-full border border-border/85 bg-surface/80 backdrop-blur-xl transition-colors focus-within:border-accent/65"
    >
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-label="Search"
        className="flex h-9 w-9 shrink-0 items-center justify-center text-muted transition hover:text-text"
      >
        <Search className="h-3.5 w-3.5" />
      </button>
      {(expanded || value) && (
        <>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={() => {
              if (!value.trim()) setExpanded(false);
            }}
            placeholder={placeholder}
            className="min-w-0 flex-1 bg-transparent pr-1 text-xs text-text placeholder:text-muted focus:outline-none"
          />
          {value && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange('');
                inputRef.current?.focus();
              }}
              className="mr-2 rounded-full p-0.5 text-muted hover:text-text"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </>
      )}
    </motion.div>
  );
}

/* ==========================================================================
   9. VELOCITY TILT — Subtle 3D spring tilt reacting to pointer movement
   ========================================================================== */
export function VelocityTiltCard({
  children,
  className = '',
  maxTilt = 7,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  onClick?: () => void;
}) {
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 260, damping: 20, mass: 0.6 });
  const sry = useSpring(ry, { stiffness: 260, damping: 20, mass: 0.6 });
  const sheenX = useTransform(sry, [-maxTilt, maxTilt], ['0%', '100%']);
  const sheenY = useTransform(srx, [maxTilt, -maxTilt], ['0%', '100%']);

  const handleMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    ry.set(px * maxTilt * 2);
    rx.set(-py * maxTilt * 2);
  };

  const reset = () => {
    rx.set(0);
    ry.set(0);
  };

  return (
    <div style={{ perspective: 900 }} className="h-full">
      <motion.div
        onMouseMove={handleMove}
        onMouseLeave={reset}
        onClick={onClick}
        style={{
          rotateX: srx,
          rotateY: sry,
          transformStyle: 'preserve-3d',
        }}
        className={`relative h-full overflow-hidden rounded-[1.25rem] ${className}`}
      >
        <motion.div
          style={{
            background: useTransform(
              [sheenX, sheenY],
              ([x, y]) =>
                `radial-gradient(240px circle at ${x} ${y}, rgba(var(--glow-rgb), 0.14), transparent 70%)`
            ),
          }}
          className="pointer-events-none absolute inset-0 z-0"
        />
        <div className="relative z-10 h-full">{children}</div>
      </motion.div>
    </div>
  );
}

/* ==========================================================================
   10. LIQUID HEART — Heart SVG that fills like liquid with mini splash drops
   ========================================================================== */
export function LiquidHeartButton({
  liked,
  onToggle,
  color = '#f43f5e',
  size = 18,
  title = 'Favorite',
}: {
  liked: boolean;
  onToggle: () => void;
  color?: string;
  size?: number;
  title?: string;
}) {
  const [burstKey, setBurstKey] = useState(0);
  const clipId = `heart-clip-${useRef(Math.random().toString(36).slice(2, 8)).current}`;

  const handleClick = (e: ReactMouseEvent) => {
    e.stopPropagation();
    if (!liked) setBurstKey((k) => k + 1);
    onToggle();
  };

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      whileTap={{ scale: 0.78 }}
      animate={liked ? { scale: [1, 1.24, 1] } : { scale: 1 }}
      transition={{ type: 'spring', stiffness: 480, damping: 18 }}
      title={title}
      aria-label={title}
      className="relative inline-flex items-center justify-center rounded-full p-1 transition hover:bg-surface-2"
    >
      {/* Radial micro splash drops */}
      <AnimatePresence>
        {burstKey > 0 && liked && (
          <motion.span
            key={burstKey}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55 }}
            className="pointer-events-none absolute inset-0"
          >
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <motion.span
                key={deg}
                initial={{ x: 0, y: 0, scale: 1 }}
                animate={{
                  x: Math.cos((deg * Math.PI) / 180) * 14,
                  y: Math.sin((deg * Math.PI) / 180) * 14,
                  scale: 0,
                }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ backgroundColor: color }}
              />
            ))}
          </motion.span>
        )}
      </AnimatePresence>

      <svg width={size} height={size} viewBox="0 0 24 24" className="overflow-visible">
        <defs>
          <clipPath id={clipId}>
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </clipPath>
        </defs>

        {/* Liquid rising fill */}
        <g clipPath={`url(#${clipId})`}>
          <motion.rect
            x="0"
            width="24"
            height="24"
            fill={color}
            initial={false}
            animate={{ y: liked ? 0 : 24 }}
            transition={{ type: 'spring', stiffness: 180, damping: 20 }}
          />
          {liked && (
            <motion.ellipse
              cx="12"
              cy="4"
              rx="14"
              ry="3"
              fill="#fff"
              opacity="0.28"
              animate={{ cx: [8, 16, 8] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </g>

        {/* Heart outline */}
        <path
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          fill="none"
          stroke={liked ? color : 'currentColor'}
          strokeWidth="1.9"
          className={liked ? '' : 'text-muted'}
        />
      </svg>
    </motion.button>
  );
}
