'use client';

import { useState, type ReactNode } from 'react';
import type { CallRules } from '@/lib/callingApi';
import { Card, FieldError, pickClass } from './bits';

const DAYS: [string, string][] = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
type NumberRule = 'tries_per_day' | 'stop_after_tries' | 'longest_call_minutes' | 'calls_at_once';
type Transfer = { name: string; phone: string };

/** One question on the left, its answer on the right. */
function Row({ label, children, errors = [] }: { label: string; children: ReactNode; errors?: (string | null)[] }) {
  return (
    <div className="grid gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[190px_1fr]" role="group" aria-label={label}>
      <span className="text-sm font-medium text-slate-900 sm:pt-1.5">{label}</span>
      <div className="min-w-0 text-sm text-slate-700">
        {children}
        {errors.filter(Boolean).map((e) => <FieldError key={e}>{e}</FieldError>)}
      </div>
    </div>
  );
}
const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card><h2 className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-900">{title}</h2><div className="divide-y divide-slate-100">{children}</div></Card>
);

export default function RulesEditor({ rules, startsOn, transfer, onRules, onStart, onTransfer, errorAt }: {
  rules: CallRules; startsOn: string | null; transfer: Transfer[];
  onRules: (patch: Partial<CallRules>) => void; onStart: (day: string | null) => void; onTransfer: (next: Transfer[]) => void;
  errorAt: (field: string) => string | null;
}) {
  const spans = rules.hours.length ? rules.hours : ['-'];
  const setTime = (i: number, end: 0 | 1, value: string) => onRules({
    hours: spans.map((s, n) => { const p = s.split('-'); if (n === i) p[end] = value; return p.join('-'); }),
  });
  const [onDay, setOnDay] = useState(Boolean(startsOn));
  const [people, setPeople] = useState(Math.max(1, transfer.filter((t) => t.name || t.phone).length));
  const number = (key: NumberRule, label: string, min: number, max: number) => (
    <input type="number" aria-label={label} min={min} max={max} className={`${pickClass} w-16 text-center`} value={Number.isNaN(rules[key]) ? '' : rules[key]} onChange={(e) => onRules({ [key]: e.target.valueAsNumber })} />
  );
  const link = 'text-sm text-[#0086d0] hover:underline';
  const line = 'flex flex-wrap items-center gap-x-2 gap-y-2';
  return (
    <>
      <Section title="When Keya calls">
        <Row label="Days" errors={[errorAt('rules.days')]}>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map(([d, l]) => {
              const on = rules.days.includes(d);
              return <button key={d} type="button" aria-pressed={on} onClick={() => onRules({ days: on ? rules.days.filter((x) => x !== d) : [...rules.days, d] })} className={`w-12 rounded-lg border py-1.5 text-sm font-medium transition ${on ? 'border-[#009ef7] bg-sky-50 text-[#0086d0]' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-400'}`}>{l}</button>;
            })}
          </div>
        </Row>
        <Row label="Time" errors={[errorAt('rules.hours.0'), errorAt('rules.hours.1'), errorAt('rules.hours')]}>
          <div className="space-y-2">
            {spans.map((s, i) => {
              const [a = '', b = ''] = s.split('-');
              const which = i ? 'Second time' : 'First time';
              return (
                <div key={i} className={line}>
                  <input type="time" min="09:00" max="20:00" className={pickClass} aria-label={`${which} from`} value={a} onChange={(e) => setTime(i, 0, e.target.value)} />
                  <span className="text-slate-500">to</span>
                  <input type="time" min="09:00" max="20:00" className={pickClass} aria-label={`${which} until`} value={b} onChange={(e) => setTime(i, 1, e.target.value)} />
                  {i ? <button type="button" className={link} onClick={() => onRules({ hours: spans.slice(0, 1) })}>Remove</button>
                    : spans.length < 2 ? <button type="button" className={link} onClick={() => onRules({ hours: [...spans, '16:00-19:00'] })}>Add a second time</button> : <span className="text-slate-500">Between 9 am and 8 pm</span>}
                </div>
              );
            })}
          </div>
        </Row>
        <Row label="Start" errors={[errorAt('starts_on'), onDay && !startsOn ? 'Choose the date' : null]}>
          <div className={line}>
            <label className="flex items-center gap-2 py-1.5"><input type="radio" name="calling-start" checked={!onDay} onChange={() => { setOnDay(false); onStart(null); }} />As soon as it is approved</label>
            <label className="flex items-center gap-2 py-1.5 sm:ml-4"><input type="radio" name="calling-start" checked={onDay} onChange={() => setOnDay(true)} />On a date</label>
            {onDay ? <input type="date" className={pickClass} aria-label="Start date" value={startsOn ?? ''} onChange={(e) => onStart(e.target.value || null)} /> : null}
          </div>
        </Row>
      </Section>

      <Section title="If something does not go as planned">
        <Row label="Nobody picks up" errors={[errorAt('rules.tries_per_day'), errorAt('rules.stop_after_tries')]}>
          <div className={line}>Try {number('tries_per_day', 'Tries a day', 1, 5)} times a day, and stop after {number('stop_after_tries', 'Tries in all', 1, 20)} tries</div>
        </Row>
        <Row label="They hang up halfway">
          <select className={`${pickClass} max-w-full`} aria-label="They hang up halfway" value={rules.after_hang_up} onChange={(e) => onRules({ after_hang_up: e.target.value as CallRules['after_hang_up'] })}><option value="again">Call once more the next day, only for what is missing</option><option value="team">Give them to the team</option></select>
        </Row>
        <Row label="They ask for a person" errors={[0, 1, 2].map((i) => errorAt(`transfer.${i}`))}>
          <div className="space-y-2">
            {transfer.slice(0, people).map((t, i) => (
              <div key={i} className={line}>
                <input className={`${pickClass} w-full sm:w-48`} placeholder="Name" aria-label={`Team member ${i + 1}`} value={t.name} onChange={(e) => onTransfer(transfer.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)))} />
                <input className={`${pickClass} w-full sm:w-48`} placeholder="Phone number" inputMode="tel" aria-label={`Phone of team member ${i + 1}`} value={t.phone} onChange={(e) => onTransfer(transfer.map((x, n) => (n === i ? { ...x, phone: e.target.value } : x)))} />
                {people > 1 ? <button type="button" className={link} onClick={() => { onTransfer([...transfer.filter((_, n) => n !== i), { name: '', phone: '' }]); setPeople(people - 1); }}>Remove</button> : null}
              </div>
            ))}
            {people < transfer.length ? <button type="button" className={link} onClick={() => setPeople(people + 1)}>Add another</button> : null}
            {transfer.some((t) => t.phone) ? null : <p className="text-slate-500">Left empty, Keya makes a to-do for the team</p>}
          </div>
        </Row>
      </Section>

      <Section title="Limits">
        <Row label="Longest call" errors={[errorAt('rules.longest_call_minutes')]}><div className={line}>{number('longest_call_minutes', 'Longest call in minutes', 2, 15)} minutes</div></Row>
        <Row label="At the same time" errors={[errorAt('rules.calls_at_once')]}><div className={line}>{number('calls_at_once', 'Calls at the same time', 1, 43)} calls</div></Row>
      </Section>
    </>
  );
}
