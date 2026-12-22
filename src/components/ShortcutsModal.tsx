import { Keyboard, X } from 'lucide-react';
import { motion } from 'motion/react';

interface ShortcutsModalProps {
  open: boolean;
  isDesktop?: boolean;
  onClose: () => void;
}

const GROUPS: Array<{
  title: string;
  items: Array<{ keys: string[]; label: string }>;
}> = [
  {
    title: 'Navigation',
    items: [
      { keys: ['1'], label: 'Today' },
      { keys: ['2'], label: 'Week' },
      { keys: ['3'], label: '2027 Map' },
      { keys: ['4'], label: 'Streaks' },
      { keys: ['5'], label: 'Journal' },
      { keys: ['6'], label: 'Shelf' },
      { keys: ['7'], label: 'Notes' },
      { keys: ['8'], label: 'Flows' },
      { keys: ['9'], label: 'Settings' },
      { keys: ['T'], label: 'Jump to today' },
    ],
  },
  {
    title: 'Actions',
    items: [
      { keys: ['Ctrl / ⌘', 'K'], label: 'Quick Capture' },
      { keys: ['F'], label: 'Start Focus Timer' },
      { keys: ['C'], label: 'Close Day ritual' },
      { keys: ['?'], label: 'Toggle this overlay' },
      { keys: ['Esc'], label: 'Close modal' },
    ],
  },
];

export function ShortcutsModal({ open, isDesktop = false, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  const groups = isDesktop
    ? [
        GROUPS[0],
        {
          ...GROUPS[1],
          items: [
            { keys: ['Ctrl', 'Shift', 'Space'], label: 'Quick Capture (global)' },
            ...GROUPS[1].items,
          ],
        },
      ]
    : GROUPS;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        className="bento-card w-full max-w-lg p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-text">Keyboard shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="rounded-lg p-1 text-muted transition hover:bg-surface-2 hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {groups.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {group.title}
              </h3>
              <ul className="space-y-1.5">
                {group.items.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-text/90">{item.label}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="surface-well rounded-md border border-border/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-4 border-t border-border/50 pt-3 text-[11px] text-muted">
          Single-key shortcuts pause automatically while typing in an input or editor.
        </p>
      </motion.div>
    </div>
  );
}
