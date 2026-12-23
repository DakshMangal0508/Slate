export type ThemeId =
  | 'midnight-mint'
  | 'offwhite-cobalt'
  | 'charcoal-amber'
  | 'alabaster-forest'
  | 'obsidian-violet'
  | 'sand-terracotta';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  mode: 'light' | 'dark';
  swatches: [string, string, string, string];
  shaderColors: [string, string, string, string];
  horizonColors: [string, string, string, string];
  accentHex: string;
  accent2Hex: string;
  waterHex: string;
  tierLabel: string;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'midnight-mint',
    name: 'Midnight & Electric Mint',
    tagline: 'Sleek dark mode for developer tools, dashboards, or SaaS apps',
    mode: 'dark',
    swatches: ['#0F172A', '#17223B', '#34D399', '#38BDF8'],
    shaderColors: ['#0F172A', '#162742', '#0D3B3E', '#34D399'],
    horizonColors: ['#0F172A', '#153147', '#13504B', '#34D399'],
    accentHex: '#34D399',
    accent2Hex: '#38BDF8',
    waterHex: '#38BDF8',
    tierLabel: 'Dark · SaaS',
  },
  {
    id: 'offwhite-cobalt',
    name: 'Off-White & Cobalt',
    tagline: 'Clean, trustworthy light mode for productivity tools and fintech',
    mode: 'light',
    swatches: ['#F8FAFC', '#FFFFFF', '#2563EB', '#0EA5E9'],
    shaderColors: ['#F8FAFC', '#DBEAFE', '#E0F2FE', '#93C5FD'],
    horizonColors: ['#BFDBFE', '#DBEAFE', '#EFF6FF', '#F8FAFC'],
    accentHex: '#2563EB',
    accent2Hex: '#0EA5E9',
    waterHex: '#0284C7',
    tierLabel: 'Light · Crisp',
  },
  {
    id: 'charcoal-amber',
    name: 'Charcoal & Warm Amber',
    tagline: 'Modern, focused dark theme for creative workspaces',
    mode: 'dark',
    swatches: ['#18181B', '#232329', '#F59E0B', '#F97316'],
    shaderColors: ['#18181B', '#272420', '#452C14', '#F59E0B'],
    horizonColors: ['#18181B', '#332718', '#5C3D18', '#F59E0B'],
    accentHex: '#F59E0B',
    accent2Hex: '#FB923C',
    waterHex: '#38BDF8',
    tierLabel: 'Dark · Studio',
  },
  {
    id: 'alabaster-forest',
    name: 'Alabaster & Forest',
    tagline: 'Calm, editorial light UI for wellness and reading apps',
    mode: 'light',
    swatches: ['#FAF9F6', '#FFFFFF', '#166534', '#4D7C0F'],
    shaderColors: ['#FAF9F6', '#E4EFE6', '#DCE9DE', '#86EFAC'],
    horizonColors: ['#CBE2D1', '#E2EEE5', '#F3F6F0', '#FAF9F6'],
    accentHex: '#166534',
    accent2Hex: '#4D7C0F',
    waterHex: '#0E7490',
    tierLabel: 'Light · Calm',
  },
  {
    id: 'obsidian-violet',
    name: 'Obsidian & Violet',
    tagline: 'High-contrast, futuristic feel for AI products and OS UIs',
    mode: 'dark',
    swatches: ['#111827', '#1B2436', '#A78BFA', '#60A5FA'],
    shaderColors: ['#111827', '#1E1B4B', '#3B2870', '#A78BFA'],
    horizonColors: ['#111827', '#2E235C', '#563C9E', '#A78BFA'],
    accentHex: '#A78BFA',
    accent2Hex: '#60A5FA',
    waterHex: '#7DD3FC',
    tierLabel: 'Dark · Future',
  },
  {
    id: 'sand-terracotta',
    name: 'Sand & Terracotta',
    tagline: 'Warm, approachable interface for calm daily rituals',
    mode: 'light',
    swatches: ['#FDF8F6', '#FFFFFF', '#C2410C', '#EA580C'],
    shaderColors: ['#FDF8F6', '#FBEAE2', '#F7D8C8', '#FDBA74'],
    horizonColors: ['#F9CCB6', '#FBE4D8', '#FDF1EB', '#FDF8F6'],
    accentHex: '#C2410C',
    accent2Hex: '#EA580C',
    waterHex: '#0284C7',
    tierLabel: 'Light · Warm',
  },
];

export function getThemeDef(themeId: ThemeId): ThemeDefinition {
  return THEMES.find((t) => t.id === themeId) ?? THEMES[0];
}

export function applyTheme(themeId: ThemeId) {
  const theme = getThemeDef(themeId);
  document.documentElement.dataset.theme = theme.id;
  document.documentElement.style.colorScheme = theme.mode;
}

let activeTransitionSeq = 0;
let activeOverlayEl: HTMLDivElement | null = null;
let switchTimer: number | null = null;
let cleanupTimer: number | null = null;

function clearActiveTransition() {
  if (switchTimer !== null) {
    window.clearTimeout(switchTimer);
    switchTimer = null;
  }
  if (cleanupTimer !== null) {
    window.clearTimeout(cleanupTimer);
    cleanupTimer = null;
  }
  if (activeOverlayEl) {
    activeOverlayEl.remove();
    activeOverlayEl = null;
  }
  document.documentElement.classList.remove('theme-transitioning');
}

/**
 * Architectural Stepped Terraces theme transition:
 * Five staggered horizontal glass-slate plates tinted in the target theme
 * sweep across the screen, swap the theme cleanly underneath while masked,
 * then glide away to reveal the new palette.
 */
export function runWithThemeTransition(themeId: ThemeId, applyStateUpdate: () => void) {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    applyStateUpdate();
    return;
  }

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReduced) {
    applyTheme(themeId);
    applyStateUpdate();
    return;
  }

  const theme = getThemeDef(themeId);
  const seq = ++activeTransitionSeq;
  clearActiveTransition();

  const overlay = document.createElement('div');
  overlay.className = 'slate-terrace-transition';
  overlay.setAttribute('aria-hidden', 'true');

  const BAND_COUNT = 5;
  const STAGGER_MS = 60;
  const COVER_MS = 420;
  const HOLD_MS = 130;
  const REVEAL_MS = 480;
  const BAND_SPAN = 100 / BAND_COUNT;

  const bandColors = [
    theme.shaderColors[0],
    theme.shaderColors[1],
    theme.shaderColors[2],
    theme.shaderColors[1],
    theme.shaderColors[0],
  ];

  const isLight = theme.mode === 'light';
  const labelColor = isLight ? '#0F172A' : '#F8FAFC';
  const subColor = isLight ? 'rgba(15, 23, 42, 0.58)' : 'rgba(248, 250, 252, 0.58)';

  const bands: HTMLDivElement[] = [];
  for (let i = 0; i < BAND_COUNT; i++) {
    const band = document.createElement('div');
    band.className = 'slate-terrace-band';
    band.style.top = `calc(${i * BAND_SPAN}% - 1px)`;
    band.style.height = `calc(${BAND_SPAN}% + 2px)`;
    band.style.background = `linear-gradient(105deg, ${bandColors[i]} 0%, ${theme.shaderColors[2]} 68%, ${theme.shaderColors[0]} 100%)`;
    band.style.boxShadow = `inset 0 1px 0 ${isLight ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.08)'}`;

    // Luminous leading edge in the target theme's accent color
    const edge = document.createElement('span');
    edge.className = 'slate-terrace-edge';
    edge.style.background = `linear-gradient(180deg, transparent 0%, ${theme.accentHex} 50%, transparent 100%)`;
    edge.style.boxShadow = `0 0 18px ${theme.accentHex}99`;
    band.appendChild(edge);

    // Subtle trailing edge on the left side when exiting
    const trail = document.createElement('span');
    trail.className = 'slate-terrace-trail';
    trail.style.background = `linear-gradient(180deg, transparent 0%, ${theme.accent2Hex} 50%, transparent 100%)`;
    band.appendChild(trail);

    overlay.appendChild(band);
    bands.push(band);
  }

  // Subtle centered theme name whisper visible while terraces mask the swap
  const caption = document.createElement('div');
  caption.className = 'slate-terrace-caption';
  caption.innerHTML = '';
  const eyebrow = document.createElement('span');
  eyebrow.className = 'slate-terrace-eyebrow';
  eyebrow.textContent = theme.mode === 'light' ? 'LIGHT PALETTE' : 'DARK PALETTE';
  eyebrow.style.color = subColor;
  const title = document.createElement('span');
  title.className = 'slate-terrace-title';
  title.textContent = theme.name;
  title.style.color = labelColor;
  const bar = document.createElement('span');
  bar.className = 'slate-terrace-bar';
  bar.style.backgroundColor = theme.accentHex;
  caption.appendChild(eyebrow);
  caption.appendChild(title);
  caption.appendChild(bar);
  overlay.appendChild(caption);

  document.body.appendChild(overlay);
  activeOverlayEl = overlay;

  const totalCover = (BAND_COUNT - 1) * STAGGER_MS + COVER_MS;

  // Phase 1: Staggered terraces glide in from left to cover the viewport
  bands.forEach((band, i) => {
    band.animate(
      [
        { transform: 'translate3d(-108%, 0, 0)' },
        { transform: 'translate3d(0%, 0, 0)' },
      ],
      {
        duration: COVER_MS,
        delay: i * STAGGER_MS,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      }
    );
  });

  caption.animate(
    [
      { opacity: 0, transform: 'translate3d(-50%, calc(-50% + 10px), 0) scale(0.97)' },
      { opacity: 1, transform: 'translate3d(-50%, -50%, 0) scale(1)', offset: 0.32 },
      { opacity: 1, transform: 'translate3d(-50%, -50%, 0) scale(1)', offset: 0.72 },
      { opacity: 0, transform: 'translate3d(-50%, calc(-50% - 8px), 0) scale(0.98)' },
    ],
    {
      duration: totalCover + HOLD_MS + 180,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    }
  );

  // Swap the real theme underneath while all 5 terraces mask the viewport
  switchTimer = window.setTimeout(() => {
    if (seq !== activeTransitionSeq) return;
    const root = document.documentElement;
    root.classList.add('theme-transitioning');
    applyTheme(themeId);
    applyStateUpdate();

    window.requestAnimationFrame(() => {
      if (seq === activeTransitionSeq) {
        root.classList.remove('theme-transitioning');
      }
    });

    // Phase 2: Terraces glide onward to the right in a stepped cascade
    const revealStartDelay = HOLD_MS;
    bands.forEach((band, i) => {
      band.animate(
        [
          { transform: 'translate3d(0%, 0, 0)' },
          { transform: 'translate3d(108%, 0, 0)' },
        ],
        {
          duration: REVEAL_MS,
          delay: revealStartDelay + i * STAGGER_MS,
          easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
          fill: 'forwards',
        }
      );
    });

    cleanupTimer = window.setTimeout(() => {
      if (seq === activeTransitionSeq) {
        clearActiveTransition();
      }
    }, revealStartDelay + (BAND_COUNT - 1) * STAGGER_MS + REVEAL_MS + 60);
  }, totalCover - 10);
}
