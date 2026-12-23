import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useState } from 'react';

interface DayStartClockPickerProps {
  /** 24-hour value (0..23) */
  value: number;
  onChange: (hour24: number) => void;
  ariaLabel?: string;
  compact?: boolean;
}

function to12Hour(hour24: number): { hour12: number; period: 'AM' | 'PM' } {
  const normalized = ((Math.floor(hour24) % 24) + 24) % 24;
  return {
    period: normalized >= 12 ? 'PM' : 'AM',
    hour12: normalized % 12 === 0 ? 12 : normalized % 12,
  };
}

function to24Hour(hour12: number, period: 'AM' | 'PM'): number {
  const clamped = Math.min(12, Math.max(1, Math.floor(hour12)));
  if (period === 'AM') return clamped === 12 ? 0 : clamped;
  return clamped === 12 ? 12 : clamped + 12;
}

export function DayStartClockPicker({
  value,
  onChange,
  ariaLabel = 'Day start time',
  compact = false,
}: DayStartClockPickerProps) {
  const { hour12, period } = to12Hour(value);
  const [draft, setDraft] = useState(() => String(hour12).padStart(2, '0'));

  useEffect(() => {
    setDraft(String(hour12).padStart(2, '0'));
  }, [hour12]);

  const step = (delta: number) => {
    const next = ((Math.floor(value) + delta) % 24 + 24) % 24;
    onChange(next);
  };

  const setPeriod = (nextPeriod: 'AM' | 'PM') => {
    if (nextPeriod === period) return;
    onChange(to24Hour(hour12, nextPeriod));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
    setDraft(digits);
    if (!digits) return;
    const parsed = Number(digits);
    if (parsed >= 1 && parsed <= 12) {
      onChange(to24Hour(parsed, period));
    } else if (parsed === 0 && digits.length === 2) {
      onChange(to24Hour(12, period));
    }
  };

  const handleBlur = () => {
    setDraft(String(hour12).padStart(2, '0'));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      step(-1);
    }
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-bg/75 shadow-inner backdrop-blur-md transition focus-within:border-accent/60 focus-within:ring-2 focus-within:ring-accent/20 ${
        compact ? 'px-2.5 py-1.5' : 'w-full px-2.5 py-1.5'
      }`}
    >
      <div className="flex items-center gap-1.5">
        <div className="flex flex-col -space-y-0.5">
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Increase hour"
            className="rounded px-0.5 text-muted transition hover:bg-surface-2 hover:text-text"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Decrease hour"
            className="rounded px-0.5 text-muted transition hover:bg-surface-2 hover:text-text"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>

        <div className="flex items-baseline font-mono tabular-nums tracking-wider">
          <input
            type="text"
            inputMode="numeric"
            value={draft}
            onChange={handleInputChange}
            onBlur={handleBlur}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={handleKeyDown}
            aria-label="Hour"
            className="w-7 rounded-md bg-surface/70 py-0.5 text-center text-sm font-semibold text-text focus:bg-accent-soft/50 focus:outline-none"
          />
          <span className="px-0.5 text-sm font-semibold text-muted">:</span>
          <span className="text-sm font-semibold text-muted/85">00</span>
        </div>
      </div>

      <div className="flex items-center rounded-lg border border-border/60 bg-surface/65 p-0.5 text-[10px] font-bold">
        {(['AM', 'PM'] as const).map((p) => {
          const active = period === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              aria-pressed={active}
              className={`rounded-md px-2 py-1 transition ${
                active
                  ? 'bg-accent text-accent-fg shadow-sm'
                  : 'text-muted hover:text-text'
              }`}
            >
              {p}
            </button>
          );
        })}
      </div>
    </div>
  );
}
