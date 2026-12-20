import { motion } from 'motion/react';
import type { ReactNode } from 'react';

interface FocusOrbProps {
  percent: number;
  size?: number;
  primaryColor: string;
  secondaryColor: string;
  children?: ReactNode;
}

/**
 * OrbUI-inspired animated glowing orb & progress ring centerpiece.
 */
export function FocusOrb({
  percent,
  size = 96,
  primaryColor,
  secondaryColor,
  children,
}: FocusOrbProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      {/* Ambient breathing glow behind orb */}
      <motion.div
        animate={{ scale: [0.92, 1.06, 0.92], opacity: [0.35, 0.65, 0.35] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute inset-2 rounded-full blur-xl"
        style={{
          background: `radial-gradient(circle, ${primaryColor}, ${secondaryColor} 65%, transparent 80%)`,
        }}
      />

      {/* Inner glass orb core */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute inset-[9px] rounded-full border border-white/10"
        style={{
          background: `conic-gradient(from 0deg, ${primaryColor}28, ${secondaryColor}33, transparent 55%, ${primaryColor}22)`,
        }}
      />

      {/* Crisp SVG progress arc */}
      <svg width={size} height={size} className="relative z-10 -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-border/70"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={primaryColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          style={{ filter: `drop-shadow(0 0 6px ${primaryColor}99)` }}
        />
      </svg>

      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}
