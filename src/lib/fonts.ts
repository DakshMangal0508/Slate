import type { FontPairingId } from '../types/planner';

export interface FontPairingDef {
  id: FontPairingId;
  name: string;
  vibe: string;
  displayName: string;
  bodyName: string;
  displayStack: string;
  sansStack: string;
  serifStack: string;
  displayTracking: string;
}

export const FONT_PAIRINGS: FontPairingDef[] = [
  {
    id: 'modern',
    name: 'Jakarta & DM',
    vibe: 'Crisp geometric',
    displayName: 'Plus Jakarta Sans',
    bodyName: 'DM Sans',
    displayStack: '"Plus Jakarta Sans", "DM Sans", ui-sans-serif, system-ui, sans-serif',
    sansStack: '"DM Sans", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    serifStack: '"Fraunces", ui-serif, Georgia, serif',
    displayTracking: '-0.032em',
  },
  {
    id: 'grotesk',
    name: 'Space Grotesk',
    vibe: 'Architectural tech',
    displayName: 'Space Grotesk',
    bodyName: 'DM Sans',
    displayStack: '"Space Grotesk", "DM Sans", ui-sans-serif, system-ui, sans-serif',
    sansStack: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
    serifStack: '"Fraunces", ui-serif, Georgia, serif',
    displayTracking: '-0.035em',
  },
  {
    id: 'bricolage',
    name: 'Bricolage',
    vibe: 'Bold expressive',
    displayName: 'Bricolage Grotesque',
    bodyName: 'Plus Jakarta Sans',
    displayStack: '"Bricolage Grotesque", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    sansStack: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    serifStack: '"Fraunces", ui-serif, Georgia, serif',
    displayTracking: '-0.028em',
  },
  {
    id: 'editorial',
    name: 'Fraunces',
    vibe: 'Warm editorial',
    displayName: 'Fraunces',
    bodyName: 'Manrope',
    displayStack: '"Fraunces", ui-serif, Georgia, serif',
    sansStack: '"Manrope", ui-sans-serif, system-ui, sans-serif',
    serifStack: '"Fraunces", ui-serif, Georgia, serif',
    displayTracking: '-0.022em',
  },
];

export function getFontPairing(id?: FontPairingId): FontPairingDef {
  return FONT_PAIRINGS.find((p) => p.id === id) ?? FONT_PAIRINGS[0];
}

export function applyFontPairing(id?: FontPairingId) {
  if (typeof document === 'undefined') return;
  const p = getFontPairing(id);
  const root = document.documentElement;
  root.style.setProperty('--font-display', p.displayStack);
  root.style.setProperty('--font-sans', p.sansStack);
  root.style.setProperty('--font-serif', p.serifStack);
  root.style.setProperty('--font-mono', '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace');
  root.style.setProperty('--display-tracking', p.displayTracking);
}
