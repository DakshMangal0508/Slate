import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface DayStartClockPickerProps {
  /** 24-hour value (0..23) */
  value: number;
  /** Minute value (0..59) */
  minute?: number;
  onChange: (hour24: number) => void;
  onChangeMinute?: (minute: number) => void;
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

function clampMinute(m: number): number {
  if (!Number.isFinite(m)) return 0;
  return Math.min(59, Math.max(0, Math.floor(m)));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function DayStartClockPicker({
  value,
  minute = 0,
  onChange,
  onChangeMinute,
  ariaLabel = 'Day start time',
  compact = false,
}: DayStartClockPickerProps) {
  const { hour12, period } = to12Hour(value);
  const safeMin = clampMinute(minute);

  const [hourDraft, setHourDraft] = useState(() => pad2(hour12));
  const [minDraft, setMinDraft] = useState(() => pad2(safeMin));
  const [activeField, setActiveField] = useState<'hour' | 'minute'>('hour');
  const hourFocusedRef = useRef(false);
  const minFocusedRef = useRef(false);
  const hourInputRef = useRef<HTMLInputElement | null>(null);
  const minInputRef = useRef<HTMLInputElement | null>(null);

  // Only sync external values into drafts when that input is NOT actively being edited
  useEffect(() => {
    if (!hourFocusedRef.current) {
      setHourDraft(pad2(hour12));
    }
  }, [hour12]);

  useEffect(() => {
    if (!minFocusedRef.current) {
      setMinDraft(pad2(safeMin));
    }
  }, [safeMin]);

  const stepHour = (delta: number) => {
    const next24 = ((Math.floor(value) + delta) % 24 + 24) % 24;
    const { hour12: next12 } = to12Hour(next24);
    setHourDraft(pad2(next12));
    onChange(next24);
  };

  const stepMinute = (delta: number) => {
    if (!onChangeMinute) {
      stepHour(delta);
      return;
    }
    const raw = safeMin + delta;
    let nextMin = raw;
    if (raw >= 60) {
      stepHour(Math.floor(raw / 60));
      nextMin = raw % 60;
    } else if (raw < 0) {
      const hourBorrow = Math.ceil(Math.abs(raw) / 60);
      stepHour(-hourBorrow);
      nextMin = ((raw % 60) + 60) % 60;
    }
    setMinDraft(pad2(nextMin));
    onChangeMinute(nextMin);
  };

  const stepActive = (delta: number) => {
    if (activeField === 'minute' && onChangeMinute) {
      stepMinute(delta);
    } else {
      stepHour(delta);
    }
  };

  const setPeriod = (nextPeriod: 'AM' | 'PM') => {
    if (nextPeriod === period) return;
    onChange(to24Hour(hour12, nextPeriod));
  };

  const handleHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
    setHourDraft(digits);
    if (!digits) return;
    const parsed = Number(digits);
    if (parsed >= 1 && parsed <= 12) {
      onChange(to24Hour(parsed, period));
    } else if (parsed === 0 && digits.length === 2) {
      onChange(to24Hour(12, period));
    }
  };

  const handleMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!onChangeMinute) return;
    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
    setMinDraft(digits);
    if (!digits) return;
    const parsed = Number(digits);
    if (parsed >= 0 && parsed <= 59) {
      onChangeMinute(parsed);
    }
  };

  const handleHourBlur = () => {
    hourFocusedRef.current = false;
    setHourDraft(pad2(hour12));
  };

  const handleMinuteBlur = () => {
    minFocusedRef.current = false;
    setMinDraft(pad2(safeMin));
  };

  const handleHourKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepHour(1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepHour(-1);
    } else if ((e.key === ':' || e.key === 'ArrowRight') && onChangeMinute) {
      if (e.key === ':' || e.currentTarget.selectionStart === e.currentTarget.value.length) {
        e.preventDefault();
        minInputRef.current?.focus();
      }
    }
  };

  const handleMinuteKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const amount = e.shiftKey ? 5 : 1;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepMinute(amount);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepMinute(-amount);
    } else if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0) {
      e.preventDefault();
      hourInputRef.current?.focus();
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
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => stepActive(1)}
            aria-label={activeField === 'minute' ? 'Increase minute' : 'Increase hour'}
            className="rounded px-0.5 text-muted transition hover:bg-surface-2 hover:text-text"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => stepActive(-1)}
            aria-label={activeField === 'minute' ? 'Decrease minute' : 'Decrease hour'}
            className="rounded px-0.5 text-muted transition hover:bg-surface-2 hover:text-text"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>

        <div className="flex items-baseline font-mono tabular-nums tracking-wider">
          <input
            ref={hourInputRef}
            type="text"
            inputMode="numeric"
            value={hourDraft}
            onChange={handleHourChange}
            onBlur={handleHourBlur}
            onFocus={(e) => {
              hourFocusedRef.current = true;
              setActiveField('hour');
              e.currentTarget.select();
            }}
            onKeyDown={handleHourKeyDown}
            aria-label="Hour"
            className={`w-7 rounded-md py-0.5 text-center text-sm font-semibold text-text transition focus:bg-accent-soft/50 focus:outline-none ${
              activeField === 'hour' ? 'bg-surface/90' : 'bg-surface/55'
            }`}
          />
          <span className="px-0.5 text-sm font-semibold text-muted">:</span>
          {onChangeMinute ? (
            <input
              ref={minInputRef}
              type="text"
              inputMode="numeric"
              value={minDraft}
              onChange={handleMinuteChange}
              onBlur={handleMinuteBlur}
              onFocus={(e) => {
                minFocusedRef.current = true;
                setActiveField('minute');
                e.currentTarget.select();
              }}
              onKeyDown={handleMinuteKeyDown}
              aria-label="Minute"
              className={`w-7 rounded-md py-0.5 text-center text-sm font-semibold text-text transition focus:bg-accent-soft/50 focus:outline-none ${
                activeField === 'minute' ? 'bg-surface/90' : 'bg-surface/55'
              }`}
            />
          ) : (
            <span className="text-sm font-semibold text-muted/85">{minDraft}</span>
          )}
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
