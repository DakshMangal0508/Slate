import { useId } from 'react';

interface SlateLogoProps {
  size?: number;
  variant?: 'color' | 'mono' | 'on-accent';
  className?: string;
}

/**
 * Slate's flagship brand mark — "Stepped Terraces".
 * Three rising Bauhaus slate terraces paired with a single focal orb.
 */
export function SlateLogo({
  size = 24,
  variant = 'color',
  className = '',
}: SlateLogoProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `slate-terrace-${uid}`;

  if (variant === 'mono') {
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
        <rect x="10" y="39" width="44" height="13" rx="4" fill="currentColor" fillOpacity="0.34" />
        <rect x="10" y="25.5" width="31" height="13" rx="4" fill="currentColor" fillOpacity="0.68" />
        <rect x="10" y="12" width="18" height="13" rx="4" fill="currentColor" />
        <circle cx="48" cy="18.5" r="5.5" fill="currentColor" />
      </svg>
    );
  }

  if (variant === 'on-accent') {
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
        <rect x="10" y="39" width="44" height="13" rx="4" fill="currentColor" fillOpacity="0.38" />
        <rect x="10" y="25.5" width="31" height="13" rx="4" fill="currentColor" fillOpacity="0.72" />
        <rect x="10" y="12" width="18" height="13" rx="4" fill="currentColor" />
        <circle cx="48" cy="18.5" r="5.5" fill="currentColor" />
      </svg>
    );
  }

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
      <defs>
        <linearGradient id={gradId} x1="10" y1="12" x2="54" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgb(var(--color-accent))" />
          <stop offset="100%" stopColor="rgb(var(--color-accent-2))" />
        </linearGradient>
      </defs>
      <rect
        x="10"
        y="39"
        width="44"
        height="13"
        rx="4"
        fill="rgb(var(--color-text))"
        fillOpacity="0.24"
      />
      <rect
        x="10"
        y="25.5"
        width="31"
        height="13"
        rx="4"
        fill="rgb(var(--color-text))"
        fillOpacity="0.72"
      />
      <rect x="10" y="12" width="18" height="13" rx="4" fill={`url(#${gradId})`} />
      <circle cx="48" cy="18.5" r="5.5" fill={`url(#${gradId})`} />
    </svg>
  );
}
