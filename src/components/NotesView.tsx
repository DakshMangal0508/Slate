import {
  Archive,
  ArrowUpRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { formatTimeShort } from '../lib/date';
import type { QuickNote } from '../types/planner';
import {
  HoldToConfirmButton,
  LiquidHeartButton,
  PillGlideGroup,
  SearchExpand,
} from './MicroInteractions';

interface NotesViewProps {
  notes: QuickNote[];
  onAddNote: (title: string, body: string) => void;
  onTogglePin: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onConvertToTask: (id: string) => void;
}

export function NotesView({
  notes,
  onAddNote,
  onTogglePin,
  onToggleArchive,
  onDeleteNote,
  onConvertToTask,
}: NotesViewProps) {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const filtered = notes
    .filter((n) => !n.deletedAt && n.isArchived === showArchived)
    .filter((n) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() && !title.trim()) return;
    onAddNote(title.trim(), body.trim());
    setTitle('');
    setBody('');
  };

  return (
    <div className="space-y-5 overflow-y-auto pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight">Quick Notes</h1>
          <p className="mt-0.5 text-sm text-muted">
            Fast scratchpad for thoughts, links, and rough ideas—turn any note into a task in one click.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SearchExpand
            value={search}
            onChange={setSearch}
            placeholder="Search notes..."
          />
          <PillGlideGroup
            id="notes-filter"
            value={showArchived ? 'archived' : 'active'}
            onChange={(val) => setShowArchived(val === 'archived')}
            className="rounded-full"
            options={[
              { value: 'active', label: 'Active' },
              { value: 'archived', label: <><Archive className="h-3 w-3" /> Archive</> },
            ]}
          />
        </div>
      </header>

      {!showArchived && (
        <form onSubmit={handleCreate} className="theme-card space-y-2.5 p-4">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Optional note title..."
            className="w-full bg-transparent text-sm font-semibold text-text placeholder:text-muted focus:outline-none"
          />
          <textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write anything down..."
            className="w-full resize-none bg-transparent text-sm text-text placeholder:text-muted focus:outline-none"
          />
          <div className="flex justify-end border-t border-border/60 pt-2.5">
            <button type="submit" className="btn-primary text-xs">
              <Plus className="h-3.5 w-3.5" /> Save Note
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="theme-card py-14 text-center text-sm text-muted">
          No {showArchived ? 'archived' : 'active'} notes match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((note) => (
            <article key={note.id} className="theme-card flex flex-col justify-between p-4">
              <div>
                <div className="mb-1.5 flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-text">
                    {note.title || 'Untitled Note'}
                  </h3>
                  <LiquidHeartButton
                    liked={note.isPinned}
                    onToggle={() => onTogglePin(note.id)}
                    title={note.isPinned ? 'Unfavorite note' : 'Favorite note'}
                    size={16}
                  />
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted">
                  {note.body}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-2.5 text-[11px]">
                <span className="text-muted">{formatTimeShort(note.updatedAt)}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onConvertToTask(note.id)}
                    className="inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-muted transition hover:bg-surface-2 hover:text-accent"
                    title="Convert to Today task"
                  >
                    Task <ArrowUpRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleArchive(note.id)}
                    className="rounded p-1 text-muted transition hover:bg-surface-2"
                    title={note.isArchived ? 'Unarchive' : 'Archive'}
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                  <HoldToConfirmButton
                    onConfirm={() => onDeleteNote(note.id)}
                    confirmLabel="Hold..."
                    durationMs={750}
                    title="Hold to delete note"
                    className="inline-flex items-center gap-0.5 rounded-lg border border-danger/20 px-1.5 py-1 text-[10px] font-medium text-danger hover:border-danger/50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </HoldToConfirmButton>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
