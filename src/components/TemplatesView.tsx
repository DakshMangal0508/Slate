import { CalendarClock, Play, Plus, Repeat, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { formatMinutes } from '../lib/date';
import type { DayTemplate, Priority, RecurringRule } from '../types/planner';
import {
  ProgressMorphButton,
  SquashToggle,
  VelocityTiltCard,
} from './MicroInteractions';

interface TemplatesViewProps {
  templates: DayTemplate[];
  recurringRules: RecurringRule[];
  onApplyTemplate: (template: DayTemplate) => void;
  onAddRecurringRule: (rule: Omit<RecurringRule, 'id' | 'createdAt' | 'isActive'>) => void;
  onToggleRecurringRule: (id: string) => void;
  onDeleteRecurringRule: (id: string) => void;
  onMaterializeRulesToday: () => void;
}

export function TemplatesView({
  templates,
  recurringRules,
  onApplyTemplate,
  onAddRecurringRule,
  onToggleRecurringRule,
  onDeleteRecurringRule,
  onMaterializeRulesToday,
}: TemplatesViewProps) {
  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleType, setRuleType] = useState<'task' | 'time_block'>('task');
  const [ruleFreq, setRuleFreq] = useState<'daily' | 'weekdays' | 'weekly'>('daily');
  const [rulePriority, setRulePriority] = useState<Priority>('medium');
  const [ruleEst, setRuleEst] = useState('30');

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleTitle.trim()) return;
    onAddRecurringRule({
      title: ruleTitle.trim(),
      entityType: ruleType,
      frequency: ruleFreq,
      priority: rulePriority,
      estimatedMinutes: Math.max(15, Number(ruleEst) || 30),
      defaultStartMin: ruleType === 'time_block' ? 540 : undefined,
      daysOfWeek: ruleFreq === 'weekdays' ? [1, 2, 3, 4, 5] : undefined,
    });
    setRuleTitle('');
  };

  return (
    <div className="space-y-6 overflow-y-auto pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight">
            Templates &amp; Recurring
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Reuse your best days and automate repeatable routines without clutter.
          </p>
        </div>
        <ProgressMorphButton
          label="Add today's recurring items"
          doneLabel="Materialized"
          icon={<Repeat className="h-3.5 w-3.5" />}
          onAction={onMaterializeRulesToday}
          className="btn-ghost text-xs"
        />
      </header>

      {/* Day Templates */}
      <section>
        <h2 className="mb-3 text-sm font-semibold">Day Templates</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {templates.map((tpl) => (
            <VelocityTiltCard key={tpl.id} maxTilt={5}>
              <div className="theme-card flex h-full flex-col justify-between p-5">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <h3 className="font-serif text-lg font-semibold">{tpl.name}</h3>
                    <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-muted">
                      {tpl.items.length} items
                    </span>
                  </div>
                  <p className="mb-4 text-xs text-muted">{tpl.description}</p>
                  <div className="space-y-1.5">
                    {tpl.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-lg bg-bg px-3 py-1.5 text-xs"
                      >
                        <span className="flex items-center gap-2 font-medium text-text">
                          <CalendarClock className="h-3.5 w-3.5 text-accent" />
                          {item.title}
                        </span>
                        <span className="text-[10px] text-muted">
                          {item.itemType === 'time_block' && item.startMin !== undefined
                            ? `${formatMinutes(item.startMin)} (${item.durationMin}m)`
                            : 'Task'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <ProgressMorphButton
                  label="Apply to Today"
                  doneLabel="Added to Today"
                  icon={<Play className="h-3.5 w-3.5" />}
                  onAction={() => onApplyTemplate(tpl)}
                  className="btn-primary mt-4 w-full text-xs"
                />
              </div>
            </VelocityTiltCard>
          ))}
        </div>
      </section>

      {/* Recurring Rules */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="theme-card p-5 lg:col-span-8">
          <h2 className="mb-3 text-sm font-semibold">Recurring Rules</h2>
          <div className="space-y-2">
            {recurringRules.map((rule) => (
              <div
                key={rule.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-text">{rule.title}</div>
                  <div className="text-[11px] text-muted">
                    {rule.entityType === 'time_block' ? 'Time block' : 'Task'} · {rule.frequency} ·{' '}
                    {rule.estimatedMinutes}m
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <SquashToggle
                    checked={rule.isActive}
                    onChange={() => onToggleRecurringRule(rule.id)}
                    label={`Toggle ${rule.title}`}
                    size="sm"
                  />
                  <button
                    type="button"
                    onClick={() => onDeleteRecurringRule(rule.id)}
                    className="rounded p-1 text-muted hover:bg-surface-2 hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleCreateRule} className="theme-card flex flex-col gap-3 p-5 lg:col-span-4">
          <h2 className="text-sm font-semibold">New Recurring Rule</h2>
          <input
            value={ruleTitle}
            onChange={(e) => setRuleTitle(e.target.value)}
            placeholder="e.g., Plan tomorrow's Top 3"
            className="input-field text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as 'task' | 'time_block')}
              className="input-field text-xs"
            >
              <option value="task">Task</option>
              <option value="time_block">Time block</option>
            </select>
            <select
              value={ruleFreq}
              onChange={(e) => setRuleFreq(e.target.value as 'daily' | 'weekdays' | 'weekly')}
              className="input-field text-xs"
            >
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={rulePriority}
              onChange={(e) => setRulePriority(e.target.value as Priority)}
              className="input-field text-xs"
            >
              <option value="top">Top 3</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <input
              type="number"
              min={15}
              step={15}
              value={ruleEst}
              onChange={(e) => setRuleEst(e.target.value)}
              className="input-field text-xs"
            />
          </div>
          <button type="submit" className="btn-primary text-xs">
            <Plus className="h-3.5 w-3.5" /> Add Rule
          </button>
        </form>
      </section>
    </div>
  );
}
