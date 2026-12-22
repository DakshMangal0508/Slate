import { motion } from 'motion/react';
import { useId } from 'react';

interface SlateLogoProps {
  size?: number;
  variant?: 'color' | 'mono' | 'on-accent';
  /**
   * 'static'   — no motion (default, crisp everywhere)
   * 'entrance' — staggered terrace glide + focal orb pop
   * 'loading'  — calm ascending wave breath for loading screens
   * 'hover'    — subtle interactive nudge on parent hover (via CSS group or whileHover)
   */
  motionMode?: 'static' | 'entrance' | 'loading' | 'hover';
  className?: string;
}

/**
 * Slate's flagship brand mark — "Stepped Terraces".
 * Three rising Bauhaus slate terraces paired with a single focal orb.
 */
export function SlateLogo({
  size = 24,
  variant = 'color',
  motionMode = 'static',
  className = '',
}: SlateLogoProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `slate-terrace-${uid}`;

  const isMono = variant === 'mono' || variant === 'on-accent';
  const botFill = isMono ? 'currentColor' : 'rgb(var(--color-text))';
  const midFill = isMono ? 'currentColor' : 'rgb(var(--color-text))';
  const topFill = isMono ? 'currentColor' : `url(#${gradId})`;
  const dotFill = isMono ? 'currentColor' : `url(#${gradId})`;

  const botOpacity = variant === 'on-accent' ? 0.38 : isMono ? 0.34 : 0.24;
  const midOpacity = variant === 'on-accent' ? 0.72 : isMono ? 0.68 : 0.72;

  if (motionMode === 'static') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label="Slate"
      >
        {!isMono && (
          <defs>
            <linearGradient id={gradId} x1="10" y1="12" x2="54" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="rgb(var(--color-accent))" />
              <stop offset="100%" stopColor="rgb(var(--color-accent-2))" />
            </linearGradient>
          </defs>
        )}
        <rect x="10" y="39" width="44" height="13" rx="4" fill={botFill} fillOpacity={botOpacity} />
        <rect x="10" y="25.5" width="31" height="13" rx="4" fill={midFill} fillOpacity={midOpacity} />
        <rect x="10" y="12" width="18" height="13" rx="4" fill={topFill} />
        <circle cx="48" cy="18.5" r="5.5" fill={dotFill} />
      </svg>
    );
  }

  if (motionMode === 'hover') {
    return (
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label="Slate"
        initial="rest"
        whileHover="hover"
      >
        {!isMono && (
          <defs>
            <linearGradient id={gradId} x1="10" y1="12" x2="54" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="rgb(var(--color-accent))" />
              <stop offset="100%" stopColor="rgb(var(--color-accent-2))" />
            </linearGradient>
          </defs>
        )}
        <motion.rect
          x="10"
          y="39"
          width="44"
          height="13"
          rx="4"
          fill={botFill}
          fillOpacity={botOpacity}
          variants={{ rest: { x: 0 }, hover: { x: 1.5 } }}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        />
        <motion.rect
          x="10"
          y="25.5"
          width="31"
          height="13"
          rx="4"
          fill={midFill}
          fillOpacity={midOpacity}
          variants={{ rest: { x: 0 }, hover: { x: 3.5 } }}
          transition={{ type: 'spring', stiffness: 420, damping: 22, delay: 0.03 }}
        />
        <motion.rect
          x="10"
          y="12"
          width="18"
          height="13"
          rx="4"
          fill={topFill}
          variants={{ rest: { x: 0 }, hover: { x: 5.5 } }}
          transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.06 }}
        />
        <motion.circle
          cx="48"
          cy="18.5"
          r="5.5"
          fill={dotFill}
          variants={{ rest: { scale: 1, y: 0 }, hover: { scale: 1.18, y: -1.5 } }}
          style={{ transformOrigin: '48px 18.5px' }}
          transition={{ type: 'spring', stiffness: 460, damping: 18, delay: 0.08 }}
        />
      </motion.svg>
    );
  }

  if (motionMode === 'loading') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label="Slate loading"
      >
        {!isMono && (
          <defs>
            <linearGradient id={gradId} x1="10" y1="12" x2="54" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="rgb(var(--color-accent))" />
              <stop offset="100%" stopColor="rgb(var(--color-accent-2))" />
            </linearGradient>
          </defs>
        )}
        <motion.rect
          x="10"
          y="39"
          width="44"
          height="13"
          rx="4"
          fill={botFill}
          initial={{ opacity: botOpacity * 0.65, scaleX: 0.92 }}
          animate={{ opacity: [botOpacity * 0.65, botOpacity * 1.45, botOpacity * 0.65], scaleX: [0.92, 1, 0.92] }}
          style={{ transformOrigin: '10px 45.5px' }}
          transition={{ duration: 1.65, repeat: Infinity, ease: 'easeInOut', delay: 0 }}
        />
        <motion.rect
          x="10"
          y="25.5"
          width="31"
          height="13"
          rx="4"
          fill={midFill}
          initial={{ opacity: midOpacity * 0.7, scaleX: 0.9 }}
          animate={{ opacity: [midOpacity * 0.7, 1, midOpacity * 0.7], scaleX: [0.9, 1.04, 0.9] }}
          style={{ transformOrigin: '10px 32px' }}
          transition={{ duration: 1.65, repeat: Infinity, ease: 'easeInOut', delay: 0.22 }}
        />
        <motion.rect
          x="10"
          y="12"
          width="18"
          height="13"
          rx="4"
          fill={topFill}
          initial={{ opacity: 0.75, scaleX: 0.88 }}
          animate={{ opacity: [0.75, 1, 0.75], scaleX: [0.88, 1.08, 0.88] }}
          style={{ transformOrigin: '10px 18.5px' }}
          transition={{ duration: 1.65, repeat: Infinity, ease: 'easeInOut', delay: 0.44 }}
        />
        <motion.circle
          cx="48"
          cy="18.5"
          r="5.5"
          fill={dotFill}
          initial={{ scale: 0.82, y: 2 }}
          animate={{ scale: [0.82, 1.16, 0.82], y: [2, -2.5, 2] }}
          style={{ transformOrigin: '48px 18.5px' }}
          transition={{ duration: 1.65, repeat: Infinity, ease: 'easeInOut', delay: 0.56 }}
        />
      </svg>
    );
  }

  // entrance
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Slate"
    >
      {!isMono && (
        <defs>
          <linearGradient id={gradId} x1="10" y1="12" x2="54" y2="25" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgb(var(--color-accent))" />
            <stop offset="100%" stopColor="rgb(var(--color-accent-2))" />
          </linearGradient>
        </defs>
      )}
      <motion.rect
        x="10"
        y="39"
        width="44"
        height="13"
        rx="4"
        fill={botFill}
        fillOpacity={botOpacity}
        initial={{ opacity: 0, x: -12, scaleX: 0.6 }}
        animate={{ opacity: 1, x: 0, scaleX: 1 }}
        style={{ transformOrigin: '10px 45.5px' }}
        transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.08 }}
      />
      <motion.rect
        x="10"
        y="25.5"
        width="31"
        height="13"
        rx="4"
        fill={midFill}
        fillOpacity={midOpacity}
        initial={{ opacity: 0, x: -10, scaleX: 0.55 }}
        animate={{ opacity: 1, x: 0, scaleX: 1 }}
        style={{ transformOrigin: '10px 32px' }}
        transition={{ type: 'spring', stiffness: 340, damping: 23, delay: 0.18 }}
      />
      <motion.rect
        x="10"
        y="12"
        width="18"
        height="13"
        rx="4"
        fill={topFill}
        initial={{ opacity: 0, x: -8, scaleX: 0.5 }}
        animate={{ opacity: 1, x: 0, scaleX: 1 }}
        style={{ transformOrigin: '10px 18.5px' }}
        transition={{ type: 'spring', stiffness: 360, damping: 22, delay: 0.28 }}
      />
      <motion.circle
        cx="48"
        cy="18.5"
        r="5.5"
        fill={dotFill}
        initial={{ opacity: 0, scale: 0, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        style={{ transformOrigin: '48px 18.5px' }}
        transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.4 }}
      />
    </svg>
  );
}
