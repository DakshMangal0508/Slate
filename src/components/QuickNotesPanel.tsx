import { ArrowUpRight, Plus, StickyNote } from 'lucide-react';
import { useState } from 'react';
import type { QuickNote } from '../types/planner';
import { LiquidHeartButton } from './MicroInteractions';

interface QuickNotesPanelProps {
  notes: QuickNote[];
  onAddNote: (body: string) => void;
  onTogglePin: (id: string) => void;
  onConvertToTask: (id: string) => void;
  onOpenAllNotes: () => void;
}

export function QuickNotesPanel({
  notes,
  onAddNote,
  onTogglePin,
  onConvertToTask,
  onOpenAllNotes,
}: QuickNotesPanelProps) {
  const [draft, setDraft] = useState('');

  const visibleNotes = notes
    .filter((n) => !n.deletedAt && !n.isArchived)
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    })
    .slice(0, 4);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onAddNote(trimmed);
    setDraft('');
  };

  return (
    <section className="theme-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <StickyNote className="h-4 w-4 text-warn" />
          <h3 className="text-sm font-semibold">Quick Notes</h3>
        </div>
        <button
          type="button"
          onClick={onOpenAllNotes}
          className="text-[11px] font-medium text-accent hover:underline"
        >
          View all
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mb-3 flex gap-1.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Jot a thought or idea..."
          className="input-field py-1.5 text-xs"
        />
        <button
          type="submit"
          className="rounded-xl bg-surface-2 px-2.5 text-text transition hover:bg-accent hover:text-accent-fg"
          aria-label="Save quick note"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      <div className="space-y-2">
        {visibleNotes.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted">
            Your scratchpad is empty. Capture ideas without losing focus.
          </p>
        ) : (
          visibleNotes.map((note) => (
            <div
              key={note.id}
              className="group rounded-xl border border-border/80 bg-bg p-2.5 text-xs"
            >
              {note.title && (
                <div className="mb-0.5 font-semibold text-text">{note.title}</div>
              )}
              <p className="line-clamp-2 whitespace-pre-wrap text-muted">{note.body}</p>
              <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-1.5">
                <LiquidHeartButton
                  liked={note.isPinned}
                  onToggle={() => onTogglePin(note.id)}
                  title={note.isPinned ? 'Unfavorite' : 'Favorite'}
                  size={14}
                />
                <button
                  type="button"
                  onClick={() => onConvertToTask(note.id)}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-muted transition hover:text-accent"
                >
                  To task <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
