import {
  BookMarked,
  CheckCircle2,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { Book, BookStatus } from '../types/planner';
import {
  HoldToConfirmButton,
  PillGlideGroup,
  VelocityTiltCard,
} from './MicroInteractions';
import { SpotlightCard } from './SpotlightCard';

interface BookshelfViewProps {
  books: Book[];
  onAddBook: (input: {
    title: string;
    author: string;
    totalPages: number;
    status: BookStatus;
    coverFrom: string;
    coverTo: string;
    note?: string;
  }) => void;
  onUpdateBook: (id: string, patch: Partial<Book>) => void;
  onAdjustPages: (id: string, delta: number) => void;
  onSetActiveBook: (id: string) => void;
  onDeleteBook: (id: string) => void;
}

const COVER_PALETTES: Array<[string, string]> = [
  ['#0f172a', '#34d399'],
  ['#1e1b4b', '#a78bfa'],
  ['#3b2410', '#f59e0b'],
  ['#172554', '#38bdf8'],
  ['#3f1d14', '#fb923c'],
  ['#143326', '#86efac'],
];

export function BookshelfView({
  books,
  onAddBook,
  onUpdateBook,
  onAdjustPages,
  onSetActiveBook,
  onDeleteBook,
}: BookshelfViewProps) {
  const [filter, setFilter] = useState<'all' | BookStatus>('all');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalPages, setTotalPages] = useState('280');
  const [status, setStatus] = useState<BookStatus>('reading');
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [note, setNote] = useState('');

  const visible = books.filter((b) => (filter === 'all' ? true : b.status === filter));
  const finishedCount = books.filter((b) => b.status === 'finished').length;
  const readingCount = books.filter((b) => b.status === 'reading').length;
  const totalPagesLogged = books.reduce((s, b) => s + b.pagesRead, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const [coverFrom, coverTo] = COVER_PALETTES[paletteIdx];
    onAddBook({
      title: title.trim(),
      author: author.trim() || 'Unknown author',
      totalPages: Math.max(10, Number(totalPages) || 250),
      status,
      coverFrom,
      coverTo,
      note: note.trim() || undefined,
    });
    setTitle('');
    setAuthor('');
    setNote('');
  };

  return (
    <div className="space-y-5 overflow-y-auto pb-8">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">
            Reading Library
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">
            Your <span className="italic text-accent">Bookshelf</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="floating-dock hidden items-center gap-3 rounded-full px-3.5 py-1.5 text-xs sm:flex">
            <span className="text-muted">
              Reading <strong className="tabular text-text">{readingCount}</strong>
            </span>
            <span className="h-3 w-px bg-border/60" />
            <span className="text-muted">
              Finished <strong className="tabular text-success">{finishedCount}</strong>
            </span>
            <span className="h-3 w-px bg-border/60" />
            <span className="text-muted">
              Pages <strong className="tabular text-accent">{totalPagesLogged}</strong>
            </span>
          </div>

          <PillGlideGroup
            id="shelf-filter"
            value={filter}
            onChange={setFilter}
            className="rounded-full"
            options={[
              { value: 'all', label: 'All' },
              { value: 'reading', label: 'Reading' },
              { value: 'finished', label: 'Finished' },
              { value: 'queued', label: 'Queue' },
            ]}
          />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Book cards grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
          {visible.length === 0 ? (
            <SpotlightCard className="col-span-full py-12 text-center text-sm text-muted">
              No books in this shelf yet. Add one on the right!
            </SpotlightCard>
          ) : (
            visible.map((book) => {
              const pct = Math.min(
                100,
                Math.round((book.pagesRead / Math.max(1, book.totalPages)) * 100)
              );
              return (
                <VelocityTiltCard key={book.id} maxTilt={5}>
                  <SpotlightCard className="flex h-full flex-col justify-between gap-4 p-4">
                    <div className="flex gap-3.5">
                      {/* Gradient Book Cover */}
                      <div
                        className="relative flex h-32 w-22 w-[86px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-white/25 p-2.5 text-white shadow-lg"
                        style={{
                          background: `linear-gradient(155deg, ${book.coverFrom} 15%, ${book.coverTo} 100%)`,
                        }}
                      >
                        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-black/25" />
                        <BookMarked className="h-3.5 w-3.5 opacity-80" />
                        <div>
                          <div className="line-clamp-2 font-serif text-[12px] font-semibold leading-tight drop-shadow">
                            {book.title}
                          </div>
                          <div className="mt-0.5 truncate text-[9px] opacity-80">
                            {book.author}
                          </div>
                        </div>
                      </div>

                      {/* Metadata */}
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                book.status === 'finished'
                                  ? 'bg-success/15 text-success'
                                  : book.status === 'reading'
                                  ? 'bg-accent-soft text-accent'
                                  : 'bg-surface-2/80 text-muted'
                              }`}
                            >
                              {book.isActive ? 'Active on Today' : book.status}
                            </span>
                            <HoldToConfirmButton
                              onConfirm={() => onDeleteBook(book.id)}
                              confirmLabel="Hold"
                              durationMs={750}
                              title="Hold to remove book"
                              className="inline-flex items-center gap-0.5 rounded-lg border border-danger/20 px-1.5 py-0.5 text-[10px] text-danger hover:border-danger/50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </HoldToConfirmButton>
                          </div>
                          <h3 className="mt-1.5 truncate font-serif text-lg font-semibold leading-snug text-text">
                            {book.title}
                          </h3>
                          <p className="truncate text-xs text-muted">{book.author}</p>
                        </div>

                        {/* Star rating */}
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => onUpdateBook(book.id, { rating: star })}
                              className="transition hover:scale-125"
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  (book.rating ?? 0) >= star
                                    ? 'fill-warn text-warn'
                                    : 'text-muted/40'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {book.note && (
                      <p className="surface-well rounded-xl px-3 py-2 text-[11px] italic text-muted">
                        &ldquo;{book.note}&rdquo;
                      </p>
                    )}

                    {/* Progress bar + page steppers */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="tabular font-medium text-muted">
                          {book.pagesRead} / {book.totalPages} pages
                        </span>
                        <span className="tabular font-bold text-accent">{pct}%</span>
                      </div>
                      <div className="surface-well h-2 overflow-hidden rounded-full">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            background: `linear-gradient(90deg, ${book.coverTo}, ${book.coverFrom})`,
                          }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1">
                          {[-5, 1, 5, 10].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => onAdjustPages(book.id, d)}
                              className="tabular rounded-lg border border-border/50 bg-bg/45 px-2 py-1 text-[11px] font-semibold text-text transition hover:border-accent/50 hover:bg-accent-soft hover:text-accent active:scale-95"
                            >
                              {d > 0 ? `+${d}` : d}
                            </button>
                          ))}
                        </div>

                        {book.status !== 'finished' ? (
                          <button
                            type="button"
                            onClick={() => onSetActiveBook(book.id)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition ${
                              book.isActive
                                ? 'bg-accent text-accent-fg'
                                : 'bg-surface-2/80 text-text hover:bg-accent-soft hover:text-accent'
                            }`}
                          >
                            <Sparkles className="h-3 w-3" />
                            {book.isActive ? 'Linked to Today' : 'Track on Today'}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-success">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                          </span>
                        )}
                      </div>
                    </div>
                  </SpotlightCard>
                </VelocityTiltCard>
              );
            })
          )}
        </div>

        {/* Add Book form */}
        <SpotlightCard className="h-fit p-5 lg:col-span-4">
          <h2 className="mb-3 text-sm font-semibold">Add a Book</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Book title..."
              className="input-field text-xs"
            />
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author..."
              className="input-field text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-medium text-muted">
                  Total pages
                </label>
                <input
                  type="number"
                  min={10}
                  value={totalPages}
                  onChange={(e) => setTotalPages(e.target.value)}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-muted">
                  Shelf
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BookStatus)}
                  className="input-field text-xs"
                >
                  <option value="reading">Reading</option>
                  <option value="queued">Queue</option>
                  <option value="finished">Finished</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-medium text-muted">
                Cover palette
              </label>
              <div className="flex items-center gap-2">
                {COVER_PALETTES.map(([from, to], idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPaletteIdx(idx)}
                    className={`h-7 w-7 rounded-lg border-2 transition ${
                      paletteIdx === idx ? 'scale-110 border-text' : 'border-transparent opacity-80'
                    }`}
                    style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                  />
                ))}
              </div>
            </div>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Key takeaway or why you picked it up..."
              className="input-field resize-none text-xs"
            />
            <button type="submit" className="btn-primary w-full text-xs">
              <Plus className="h-3.5 w-3.5" /> Add to Bookshelf
            </button>
          </form>
        </SpotlightCard>
      </div>
    </div>
  );
}
