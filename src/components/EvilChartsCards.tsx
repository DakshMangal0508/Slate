import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { addDays, formatShortDate } from '../lib/date';
import type { PlannerState } from '../types/planner';
import { SpotlightCard } from './SpotlightCard';

interface ChartsProps {
  state: PlannerState;
  today: string;
  accentHex: string;
  accent2Hex: string;
  waterHex: string;
}

/**
 * EvilCharts-inspired 7-day Sleep & Energy Bar Chart with golden target bars & glowing glass tooltip.
 */
export function SleepEvilChart({ state, today, accentHex, accent2Hex }: ChartsProps) {
  const data = Array.from({ length: 7 }, (_, idx) => {
    const d = addDays(today, -(6 - idx));
    const j = state.journals.find((entry) => entry.localDate === d);
    const hrs = j?.sleepHours ?? 0;
    const label = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
    return { date: formatShortDate(d), label, hours: hrs, target: hrs >= 7 };
  });

  const valid = data.filter((d) => d.hours > 0);
  const avg = valid.length ? valid.reduce((s, d) => s + d.hours, 0) / valid.length : 0;
  const todayHours = data[data.length - 1]?.hours ?? 0;

  return (
    <SpotlightCard className="p-4" spotlightColor={`${accentHex}24`}>
      <div className="mb-2 flex items-start justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Sleep Rhythm
          </div>
          <div className="tabular mt-0.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold">{todayHours ? `${todayHours.toFixed(1)}h` : '—'}</span>
            <span className="text-[11px] text-muted">7-day avg {avg.toFixed(1)}h</span>
          </div>
        </div>
        <span
          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
          style={{ backgroundColor: `${accentHex}22`, color: accentHex }}
        >
          7h goal
        </span>
      </div>

      <div className="h-28 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="sleepGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accentHex} stopOpacity={1} />
                <stop offset="100%" stopColor={accentHex} stopOpacity={0.35} />
              </linearGradient>
              <linearGradient id="sleepMuted" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent2Hex} stopOpacity={0.55} />
                <stop offset="100%" stopColor={accent2Hex} stopOpacity={0.14} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: 'rgb(var(--color-muted))', fontSize: 10 }}
            />
            <YAxis hide domain={[0, 10]} />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)', radius: 8 }}
              contentStyle={{
                backgroundColor: 'rgb(var(--color-surface))',
                border: `1px solid ${accentHex}55`,
                borderRadius: '12px',
                fontSize: '11px',
                boxShadow: `0 8px 24px -8px ${accentHex}44`,
                color: 'rgb(var(--color-text))',
              }}
              formatter={(value) => [`${Number(value ?? 0).toFixed(1)} hrs`, 'Sleep']}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ''}
            />
            <Bar dataKey="hours" radius={[6, 6, 3, 3]} maxBarSize={24}>
              {data.map((entry, index) => (
                <Cell key={index} fill={entry.target ? 'url(#sleepGold)' : 'url(#sleepMuted)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </SpotlightCard>
  );
}

/**
 * EvilCharts-inspired hatched diagonal Area Chart for 7-day Hydration & Focus Hours.
 */
export function MomentumAreaChart({ state, today, waterHex, accentHex }: ChartsProps) {
  const data = Array.from({ length: 7 }, (_, idx) => {
    const d = addDays(today, -(6 - idx));
    const waterL =
      state.waterLogs
        .filter((w) => !w.deletedAt && w.localDate === d)
        .reduce((s, w) => s + w.amountMl, 0) / 1000;
    const focusH =
      state.timeBlocks
        .filter((b) => !b.deletedAt && b.localDate === d && b.isFocusBlock)
        .reduce((s, b) => s + b.durationMin, 0) / 60;
    const label = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' });
    return {
      label,
      date: formatShortDate(d),
      water: Number(waterL.toFixed(2)),
      focus: Number(focusH.toFixed(1)),
    };
  });

  return (
    <SpotlightCard className="p-4" spotlightColor={`${waterHex}22`}>
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Focus &amp; Hydration Curve
          </div>
          <div className="text-xs text-muted">7-day deep work hours vs. water (L)</div>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-muted">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accentHex }} /> Focus
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: waterHex }} /> Water
          </span>
        </div>
      </div>

      <div className="h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
            <defs>
              <linearGradient id="focusAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accentHex} stopOpacity={0.5} />
                <stop offset="100%" stopColor={accentHex} stopOpacity={0.02} />
              </linearGradient>
              <pattern id="waterHatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                <line x1="0" y1="0" x2="0" y2="6" stroke={waterHex} strokeWidth="2" strokeOpacity="0.32" />
              </pattern>
            </defs>
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: 'rgb(var(--color-muted))', fontSize: 10 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: 'rgb(var(--color-muted))', fontSize: 10 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgb(var(--color-surface))',
                border: `1px solid ${waterHex}55`,
                borderRadius: '12px',
                fontSize: '11px',
                color: 'rgb(var(--color-text))',
              }}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ''}
            />
            <Area
              type="monotone"
              dataKey="water"
              name="Water (L)"
              stroke={waterHex}
              strokeWidth={2}
              fill="url(#waterHatch)"
            />
            <Area
              type="monotone"
              dataKey="focus"
              name="Focus (hrs)"
              stroke={accentHex}
              strokeWidth={2.2}
              fill="url(#focusAreaGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </SpotlightCard>
  );
}
