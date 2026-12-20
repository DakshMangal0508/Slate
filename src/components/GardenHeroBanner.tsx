import { motion } from 'motion/react';
import { formatLongDate, getGreeting } from '../lib/date';
import type { ThemeDefinition } from '../lib/themes';
import { MagneticButton } from './MicroInteractions';

interface GardenHeroBannerProps {
  displayName: string;
  dateStr: string;
  isToday: boolean;
  habitsCompleted: number;
  habitsTotal: number;
  theme: ThemeDefinition;
  intention: string;
  onEditIntention: (value: string) => void;
  onOpenCloseDay: () => void;
  dayClosed: boolean;
}

const FLOWER_SLOTS = [
  { x: '7%', h: 36, color: '#f7b199', size: 11 },
  { x: '15%', h: 28, color: '#c6a7ff', size: 10 },
  { x: '24%', h: 42, color: '#f0b35e', size: 12 },
  { x: '34%', h: 30, color: '#7ad0ff', size: 10 },
  { x: '45%', h: 38, color: '#f9a8d4', size: 11 },
  { x: '56%', h: 32, color: '#86efac', size: 10 },
  { x: '67%', h: 40, color: '#fde047', size: 12 },
  { x: '77%', h: 29, color: '#c6a7ff', size: 10 },
  { x: '86%', h: 37, color: '#f7b199', size: 11 },
  { x: '93%', h: 31, color: '#7ad0ff', size: 10 },
];

/**
 * Reel 1-inspired living sky horizon banner powered by Paper Shaders MeshGradient,
 * where flowers actually bloom along the meadow as you complete today's habits.
 */
export function GardenHeroBanner({
  displayName,
  dateStr,
  isToday,
  habitsCompleted,
  habitsTotal,
  theme,
  intention,
  onEditIntention,
  onOpenCloseDay,
  dayClosed,
}: GardenHeroBannerProps) {
  const bloomTarget = Math.min(
    FLOWER_SLOTS.length,
    habitsTotal > 0 ? Math.round((habitsCompleted / habitsTotal) * FLOWER_SLOTS.length) : 0
  );
  const heroShadow =
    theme.mode === 'light'
      ? '0 22px 46px -18px rgba(98, 0, 255, 0.28)'
      : '0 24px 52px -16px rgba(98, 0, 255, 0.42)';

  return (
    <div
      className="relative overflow-hidden rounded-[1.5rem] border border-white/15"
      style={{
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.28), ${heroShadow}`,
      }}
    >
      {/* Frosted glass window straight onto the full-page StaticMeshGradient sky */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(15,10,32,0.14) 0%, rgba(15,10,32,0.48) 100%)',
          backdropFilter: 'blur(4px)',
          WebkitBackdropFilter: 'blur(4px)',
        }}
      />

      {/* Soft glowing orb */}
      <motion.div
        animate={{ y: [0, -6, 0], opacity: [0.65, 0.9, 0.65] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute right-12 top-5 h-16 w-16 rounded-full blur-sm"
        style={{
          background:
            'radial-gradient(circle, #fff8e1 0%, #ffad0a88 55%, transparent 78%)',
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 px-6 pb-11 pt-5">
        <div className="max-w-xl">
          <div className="mb-1 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/25 px-2.5 py-0.5 text-[11px] font-medium text-white/95 backdrop-blur-md">
            <span>{formatLongDate(dateStr)}</span>
            <span className="opacity-55">·</span>
            <span>
              {habitsCompleted} of {habitsTotal} in bloom
            </span>
          </div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-white drop-shadow-sm">
            {isToday ? `${getGreeting()}, ` : ''}
            <span className="italic text-[#ffe0a3]">
              {isToday ? displayName : formatLongDate(dateStr)}
            </span>
          </h1>
          <input
            value={intention}
            onChange={(e) => onEditIntention(e.target.value)}
            placeholder="Write one calm intention for today..."
            className="mt-2 w-full max-w-md rounded-xl border border-white/25 bg-black/25 px-3 py-1.5 text-xs text-white placeholder:text-white/65 backdrop-blur-md transition focus:border-white/50 focus:outline-none"
          />
        </div>

        <MagneticButton
          onClick={onOpenCloseDay}
          strength={0.25}
          className="rounded-full border border-white/30 bg-white/20 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/30"
        >
          {dayClosed ? 'Edit evening reflection ✨' : 'Close today ritual →'}
        </MagneticButton>
      </div>

      {/* Meadow ridge + animated blooming flowers */}
      <div className="pointer-events-none relative h-8 w-full">
        <svg
          viewBox="0 0 1200 40"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 h-full w-full"
        >
          <path
            d="M0,22 Q180,6 380,20 T780,16 T1200,24 L1200,40 L0,40 Z"
            fill="rgba(22, 12, 44, 0.55)"
          />
          <path
            d="M0,28 Q260,16 540,26 T1040,22 T1200,30 L1200,40 L0,40 Z"
            fill="rgba(12, 8, 28, 0.85)"
          />
        </svg>

        {FLOWER_SLOTS.map((f, idx) => {
          const bloomed = idx < bloomTarget;
          return (
            <motion.div
              key={idx}
              className="absolute bottom-2 flex flex-col items-center"
              style={{ left: f.x }}
              initial={false}
              animate={{
                scale: bloomed ? 1 : 0.45,
                opacity: bloomed ? 1 : 0.28,
                y: bloomed ? 0 : 8,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 18, delay: idx * 0.03 }}
            >
              <motion.svg
                width={f.size * 2}
                height={f.size * 2}
                viewBox="-12 -12 24 24"
                animate={bloomed ? { rotate: [-4, 4, -4] } : { rotate: 0 }}
                transition={{ duration: 4 + (idx % 3), repeat: Infinity, ease: 'easeInOut' }}
              >
                {[0, 72, 144, 216, 288].map((angle) => (
                  <circle
                    key={angle}
                    cx={Math.cos((angle * Math.PI) / 180) * 5.2}
                    cy={Math.sin((angle * Math.PI) / 180) * 5.2}
                    r={4.2}
                    fill={bloomed ? f.color : '#8892b0'}
                  />
                ))}
                <circle r={3} fill={bloomed ? '#fff7d6' : '#475569'} />
              </motion.svg>
              <div
                className="w-[2px] rounded-full"
                style={{
                  height: `${Math.round(f.h * 0.55)}px`,
                  background: '#4ea37a',
                }}
              />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
