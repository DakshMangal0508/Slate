import { motion } from 'motion/react';
import { useId } from 'react';

interface SlateLogoProps {
  size?: number;
  variant?: 'color' | 'mono' | 'on-accent';
  /**
   * Override neutral ink color (for rendering color mark on inverted surfaces).
   */
  inkColor?: string;
  /**
   * 'static'    — crisp vector mark, no motion
   * 'entrance'  — fast staggered terrace lock-in + orb pop
   * 'loading'   — full architectural blueprint drafting animation (loops smoothly)
   * 'blueprint' — full architectural blueprint drafting animation (plays once & holds)
   * 'hover'     — subtle interactive nudge on hover
   */
  motionMode?: 'static' | 'entrance' | 'loading' | 'blueprint' | 'hover';
  className?: string;
}

/**
 * Slate's flagship brand mark — "Stepped Terraces".
 * Three rising Bauhaus slate terraces paired with a single focal orb.
 */
export function SlateLogo({
  size = 24,
  variant = 'color',
  inkColor,
  motionMode = 'static',
  className = '',
}: SlateLogoProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `slate-terrace-${uid}`;
  const clipId = `slate-sheen-${uid}`;

  const isMono = variant === 'mono' || variant === 'on-accent';
  const neutralInk = inkColor ?? 'rgb(var(--color-text))';
  const botFill = isMono ? 'currentColor' : neutralInk;
  const midFill = isMono ? 'currentColor' : neutralInk;
  const topFill = isMono ? 'currentColor' : `url(#${gradId})`;
  const dotFill = isMono ? 'currentColor' : `url(#${gradId})`;
  const guideStroke = isMono ? 'currentColor' : neutralInk;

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
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          transition={{ type: 'spring', stiffness: 460, damping: 18, delay: 0.08 }}
        />
      </motion.svg>
    );
  }

  // Original architectural blueprint drafting choreography (extended -28..92 viewBox
  // so dotted datum lines radiate cleanly beyond the terraces without clipping).
  if (motionMode === 'loading' || motionMode === 'blueprint') {
    const isLoop = motionMode === 'loading';
    const dur = 3.6;
    const repeat = isLoop ? Infinity : 0;

    return (
      <svg
        width={size}
        height={size}
        viewBox="-26 -16 116 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`overflow-visible ${className}`}
        role="img"
        aria-label="Slate"
      >
        <defs>
          {!isMono && (
            <linearGradient id={gradId} x1="10" y1="12" x2="54" y2="25" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="rgb(var(--color-accent))" />
              <stop offset="100%" stopColor="rgb(var(--color-accent-2))" />
            </linearGradient>
          )}
          <clipPath id={clipId}>
            <rect x="10" y="12" width="18" height="13" rx="4" />
          </clipPath>
        </defs>

        {/* Beat 1: Orthogonal blueprint datum lines (horizontal step edges + vertical risers) */}
        <g stroke={guideStroke} strokeWidth="0.6" strokeDasharray="1.6 2.2" strokeLinecap="round">
          {[
            { d: 'M -22 12 L 86 12', delay: 0 },
            { d: 'M -22 25.25 L 86 25.25', delay: 0.06 },
            { d: 'M -22 38.75 L 86 38.75', delay: 0.12 },
            { d: 'M -22 52 L 86 52', delay: 0.18 },
            { d: 'M 10 -12 L 10 76', delay: 0.1 },
            { d: 'M 28 -12 L 28 76', delay: 0.16 },
            { d: 'M 41 -12 L 41 76', delay: 0.22 },
            { d: 'M 54 -12 L 54 76', delay: 0.28 },
          ].map((line, idx) => (
            <motion.path
              key={idx}
              d={line.d}
              initial={{ pathLength: 0, opacity: 0 }}
              animate={
                isLoop
                  ? {
                      pathLength: [0, 1, 1, 1, 0],
                      opacity: [0, 0.34, 0.34, 0.12, 0],
                    }
                  : {
                      pathLength: [0, 1, 1],
                      opacity: [0, 0.36, 0.16],
                    }
              }
              transition={{
                duration: isLoop ? dur : 2.2,
                times: isLoop ? [0, 0.22, 0.52, 0.84, 1] : [0, 0.35, 1],
                delay: isLoop ? line.delay * 0.25 : line.delay,
                ease: [0.4, 0, 0.2, 1],
                repeat,
              }}
            />
          ))}

          {/* Target crosshair circle around the focal orb */}
          <motion.circle
            cx="48"
            cy="18.5"
            r="9.5"
            strokeWidth="0.65"
            strokeDasharray="1.8 2.2"
            initial={{ pathLength: 0, opacity: 0, scale: 0.7 }}
            animate={
              isLoop
                ? {
                    pathLength: [0, 1, 1, 0],
                    opacity: [0, 0.45, 0.18, 0],
                    scale: [0.75, 1, 1.05, 0.9],
                  }
                : {
                    pathLength: [0, 1, 1],
                    opacity: [0, 0.45, 0.22],
                    scale: [0.75, 1, 1],
                  }
            }
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            transition={{
              duration: isLoop ? dur : 2.2,
              times: isLoop ? [0, 0.28, 0.78, 1] : [0, 0.4, 1],
              ease: [0.4, 0, 0.2, 1],
              repeat,
            }}
          />
        </g>

        {/* Beat 2: Counter-directional terrace assembly locking onto the blueprint */}
        <motion.rect
          x="10"
          y="39"
          width="44"
          height="13"
          rx="4"
          fill={botFill}
          initial={{ x: 24, opacity: 0, scaleX: 0.72 }}
          animate={
            isLoop
              ? {
                  x: [24, 0, 0, 0, -14],
                  opacity: [0, botOpacity, botOpacity, botOpacity, 0],
                  scaleX: [0.72, 1, 1, 1, 0.85],
                }
              : { x: 0, opacity: botOpacity, scaleX: 1 }
          }
          style={{ transformBox: 'fill-box', transformOrigin: 'left center' }}
          transition={
            isLoop
              ? { duration: dur, times: [0.1, 0.34, 0.76, 0.88, 1], ease: [0.22, 1, 0.36, 1], repeat }
              : { type: 'spring', stiffness: 280, damping: 24, delay: 0.28 }
          }
        />

        <motion.rect
          x="10"
          y="25.5"
          width="31"
          height="13"
          rx="4"
          fill={midFill}
          initial={{ x: -20, opacity: 0, scaleX: 0.68 }}
          animate={
            isLoop
              ? {
                  x: [-20, 0, 0, 0, 14],
                  opacity: [0, midOpacity, midOpacity, midOpacity, 0],
                  scaleX: [0.68, 1, 1, 1, 0.84],
                }
              : { x: 0, opacity: midOpacity, scaleX: 1 }
          }
          style={{ transformBox: 'fill-box', transformOrigin: 'left center' }}
          transition={
            isLoop
              ? { duration: dur, times: [0.16, 0.4, 0.76, 0.88, 1], ease: [0.22, 1, 0.36, 1], repeat }
              : { type: 'spring', stiffness: 300, damping: 23, delay: 0.4 }
          }
        />

        <motion.rect
          x="10"
          y="12"
          width="18"
          height="13"
          rx="4"
          fill={topFill}
          initial={{ y: -12, opacity: 0, scale: 0.78 }}
          animate={
            isLoop
              ? {
                  y: [-12, 0, 0, 0, -6],
                  opacity: [0, 1, 1, 1, 0],
                  scale: [0.78, 1, 1, 1, 0.88],
                }
              : { y: 0, opacity: 1, scale: 1 }
          }
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          transition={
            isLoop
              ? { duration: dur, times: [0.22, 0.44, 0.76, 0.88, 1], ease: [0.22, 1, 0.36, 1], repeat }
              : { type: 'spring', stiffness: 340, damping: 22, delay: 0.52 }
          }
        />

        {/* Beat 3: Diagonal light sheen sweep across the top accent terrace */}
        {!isMono && (
          <g clipPath={`url(#${clipId})`}>
            <motion.rect
              x="-6"
              y="8"
              width="7"
              height="22"
              transform="rotate(24 0 18)"
              fill="#FFFFFF"
              fillOpacity="0.48"
              initial={{ x: -10 }}
              animate={
                isLoop
                  ? { x: [-10, -10, 38, 38] }
                  : { x: [-10, 38] }
              }
              transition={
                isLoop
                  ? { duration: dur, times: [0, 0.48, 0.66, 1], ease: 'easeInOut', repeat }
                  : { duration: 0.65, delay: 0.92, ease: 'easeInOut' }
              }
            />
          </g>
        )}

        {/* Focal sun orb drops onto its crosshair target + subtle settle ripple */}
        <motion.circle
          cx="48"
          cy="18.5"
          r="5.5"
          stroke={isMono ? 'currentColor' : 'rgb(var(--color-accent-2))'}
          strokeWidth="1.1"
          fill="none"
          initial={{ scale: 1, opacity: 0 }}
          animate={
            isLoop
              ? { scale: [1, 1, 2.35, 2.5], opacity: [0, 0, 0.55, 0] }
              : { scale: [1, 2.35], opacity: [0.6, 0] }
          }
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          transition={
            isLoop
              ? { duration: dur, times: [0, 0.44, 0.68, 0.72], ease: 'easeOut', repeat }
              : { duration: 0.75, delay: 0.85, ease: 'easeOut' }
          }
        />

        <motion.circle
          cx="48"
          cy="18.5"
          r="5.5"
          fill={dotFill}
          initial={{ y: -14, scale: 0, opacity: 0 }}
          animate={
            isLoop
              ? {
                  y: [-14, 0, 0, 0, 6],
                  scale: [0, 1.12, 1, 1, 0],
                  opacity: [0, 1, 1, 1, 0],
                }
              : { y: 0, scale: 1, opacity: 1 }
          }
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          transition={
            isLoop
              ? { duration: dur, times: [0.28, 0.48, 0.56, 0.86, 1], ease: [0.22, 1, 0.36, 1], repeat }
              : { type: 'spring', stiffness: 420, damping: 16, delay: 0.68 }
          }
        />
      </svg>
    );
  }

  // entrance (fast, crisp lockup reveal)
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
        initial={{ opacity: 0, x: 14, scaleX: 0.68 }}
        animate={{ opacity: 1, x: 0, scaleX: 1 }}
        style={{ transformBox: 'fill-box', transformOrigin: 'left center' }}
        transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.06 }}
      />
      <motion.rect
        x="10"
        y="25.5"
        width="31"
        height="13"
        rx="4"
        fill={midFill}
        fillOpacity={midOpacity}
        initial={{ opacity: 0, x: -12, scaleX: 0.6 }}
        animate={{ opacity: 1, x: 0, scaleX: 1 }}
        style={{ transformBox: 'fill-box', transformOrigin: 'left center' }}
        transition={{ type: 'spring', stiffness: 340, damping: 23, delay: 0.16 }}
      />
      <motion.rect
        x="10"
        y="12"
        width="18"
        height="13"
        rx="4"
        fill={topFill}
        initial={{ opacity: 0, y: -10, scale: 0.72 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        transition={{ type: 'spring', stiffness: 360, damping: 22, delay: 0.26 }}
      />
      <motion.circle
        cx="48"
        cy="18.5"
        r="5.5"
        fill={dotFill}
        initial={{ opacity: 0, scale: 0, y: -10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.36 }}
      />
    </svg>
  );
}
