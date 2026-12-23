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

let lastPointer: { x: number; y: number; at: number } | null = null;
let pointerTrackingBound = false;
let activeTransitionSeq = 0;

function ensurePointerTracking() {
  if (pointerTrackingBound || typeof window === 'undefined') return;
  pointerTrackingBound = true;
  window.addEventListener(
    'pointerdown',
    (e) => {
      lastPointer = { x: e.clientX, y: e.clientY, at: Date.now() };
    },
    { capture: true, passive: true }
  );
}

ensurePointerTracking();

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

/**
 * Transitions the active theme using a radial circular View Transition ripple
 * originating from the user's most recent click/tap point.
 * Falls back cleanly when View Transitions are unsupported or reduced motion is enabled.
 */
export function runWithThemeTransition(themeId: ThemeId, applyStateUpdate: () => void) {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    applyStateUpdate();
    return;
  }

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => ViewTransitionLike;
  };

  if (prefersReduced || typeof doc.startViewTransition !== 'function') {
    applyTheme(themeId);
    applyStateUpdate();
    return;
  }

  const now = Date.now();
  const usePointer = lastPointer && now - lastPointer.at < 1500;
  const x = usePointer ? lastPointer!.x : window.innerWidth / 2;
  const y = usePointer ? lastPointer!.y : window.innerHeight / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const seq = ++activeTransitionSeq;
  const root = document.documentElement;
  root.classList.add('theme-transitioning');

  try {
    const transition = doc.startViewTransition(() => {
      applyTheme(themeId);
      applyStateUpdate();
    });

    transition.ready
      .then(() => {
        if (seq !== activeTransitionSeq) return;
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 580,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {});

    transition.finished
      .finally(() => {
        if (seq === activeTransitionSeq) {
          root.classList.remove('theme-transitioning');
        }
      })
      .catch(() => {});
  } catch {
    if (seq === activeTransitionSeq) {
      root.classList.remove('theme-transitioning');
    }
    applyTheme(themeId);
    applyStateUpdate();
  }
}
