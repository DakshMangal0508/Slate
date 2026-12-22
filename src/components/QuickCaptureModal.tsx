import { motion } from 'motion/react';
import { Droplets, StickyNote, Target, X } from 'lucide-react';
import { useState } from 'react';
import { formatWater } from '../lib/date';
import type { WaterUnit } from '../types/planner';
import { PillGlideGroup, SquashToggle } from './MicroInteractions';

type CaptureMode = 'task' | 'note' | 'water';

interface QuickCaptureModalProps {
  open: boolean;
  waterUnit: WaterUnit;
  presetsMl: number[];
  onClose: () => void;
  onAddTask: (title: string, isTopThree: boolean) => void;
  onAddNote: (body: string) => void;
  onAddWater: (amountMl: number) => void;
}

export function QuickCaptureModal({
  open,
  waterUnit,
  presetsMl,
  onClose,
  onAddTask,
  onAddNote,
  onAddWater,
}: QuickCaptureModalProps) {
  const [mode, setMode] = useState<CaptureMode>('task');
  const [text, setText] = useState('');
  const [isTopThree, setIsTopThree] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (mode === 'task') {
      onAddTask(text.trim(), isTopThree);
    } else if (mode === 'note') {
      onAddNote(text.trim());
    }
    setText('');
    setIsTopThree(false);
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4 pt-24 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        className="theme-card w-full max-w-md overflow-hidden shadow-soft"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <PillGlideGroup
            id="quick-capture-mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'task', label: <><Target className="h-3.5 w-3.5" /> Task</> },
              { value: 'note', label: <><StickyNote className="h-3.5 w-3.5" /> Note</> },
              { value: 'water', label: <><Droplets className="h-3.5 w-3.5" /> Water</> },
            ]}
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted hover:bg-surface-2 hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
          {mode === 'water' ? (
            <div className="flex gap-2">
              {presetsMl.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => {
                    onAddWater(amount);
                    onClose();
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-water/30 bg-water/10 py-3 text-sm font-semibold text-water transition hover:bg-water/20"
                >
                  <Droplets className="h-4 w-4" /> +{formatWater(amount, waterUnit)}
                </button>
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  mode === 'task'
                    ? 'What needs to happen today?'
                    : 'Capture a quick note...'
                }
                className="input-field"
              />
              <div className="flex items-center justify-between">
                {mode === 'task' ? (
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <SquashToggle
                      checked={isTopThree}
                      onChange={setIsTopThree}
                      label="Pin to Top 3"
                      size="sm"
                    />
                    <span>Pin to Top 3</span>
                  </div>
                ) : (
                  <span className="text-xs text-muted">Saves to Quick Notes</span>
                )}
                <button type="submit" className="btn-primary text-xs">
                  Save {mode === 'task' ? 'Task' : 'Note'}
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
