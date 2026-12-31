'use client';

import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { CallingError, type Campaign, type CampaignStatus } from '@/lib/callingApi';

/** Small shared pieces of the calling pages. Colours are the ones used by the WhatsApp and email logs. */

const TONES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  red: 'bg-red-50 text-red-700 ring-red-100',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
  gray: 'bg-slate-50 text-slate-600 ring-slate-200',
} as const;
export type Tone = keyof typeof TONES;

/** Mark Hindi text so the Devanagari face and shaping apply. */
export const hindiLang = (text?: string | null) => (text && /[\u0900-\u097F]/.test(text) ? 'hi' : undefined);

export function Pill({ tone = 'gray', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export const STATUS: Record<CampaignStatus, [string, Tone]> = {
  draft: ['Draft', 'gray'],
  waiting_approval: ['Waiting for approval', 'amber'],
  approved: ['Approved', 'sky'],
  running: ['Running', 'green'],
  paused: ['Paused', 'amber'],
  finished: ['Finished', 'sky'],
  cancelled: ['Cancelled', 'gray'],
};

/** Also the choices of the status filter, in this order. */
export const PERSON_STATE: Record<string, [string, Tone]> = {
  waiting: ['Not called yet', 'gray'],
  retry: ['Tries again', 'sky'],
  more: ['Calls again', 'sky'],
  waits: ['Waiting for something', 'amber'],
  on_call: ['On a call now', 'green'],
  finished: ['Finished', 'green'],
  to_check: ['To check', 'amber'],
  with_team: ['Team calls', 'amber'],
  gave_up: ['No answer', 'gray'],
  refused: ['Asked not to be called', 'red'],
  wrong_number: ['Wrong number', 'red'],
};

/** "ended": the line is closed and the answers are being read. It lasts seconds, so it is no filter of its own. */
export const personState = (state: string): [string, Tone] => (state === 'ended' ? ['Call ended', 'amber'] : PERSON_STATE[state] ?? [state, 'gray']);
/** Why a call did not become a talk. */
export const NOT_TALKED: Record<string, string> = {
  no_answer: 'Nobody picked up', busy: 'Busy', machine: 'Voicemail', no_talk: 'Nobody spoke', our_fault: 'Technical problem',
};
/** The call goes on, or is not saved yet. */
export const isBusy = (state?: string) => state === 'on_call' || state === 'ended';

/** Page chrome for calling screens. The app shell already scrolls, so this only pads the content. */
/** `bar` sits under the title, for pages whose tabs sit in a bar. */
export function CallingPage({ title, note, actions, back, bar, children }: {
  title: string; bar?: ReactNode; note?: ReactNode; actions?: ReactNode; back?: { label: string; go: () => void }; children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col gap-5 p-4 sm:p-6 lg:p-8">
      {bar ? <>
        <h1 lang={hindiLang(title)} className="break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {bar}
      </> : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {back ? <button type="button" onClick={back.go} className="mb-1 inline-flex items-center gap-1 rounded-md text-sm text-slate-500 hover:text-[#0086d0]"><ChevronLeft className="h-4 w-4" aria-hidden />{back.label}</button> : null}
            <h1 lang={hindiLang(title)} className="break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
            {note ? <div className="mt-1 text-sm text-slate-500">{note}</div> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      )}
      {children}
    </div>
  );
}

export function Card({ children, className = '', role }: { children: ReactNode; className?: string; role?: string }) {
  return <div role={role} className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</div>;
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Card className="px-4 py-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-xl font-bold tabular-nums text-slate-900">{value}</div>
    </Card>
  );
}

export function Note({ tone = 'sky', children }: { tone?: Tone; children: ReactNode }) {
  return <div role={tone === 'red' ? 'alert' : undefined} className={`rounded-lg px-4 py-2.5 text-sm ring-1 ${TONES[tone]}`}>{children}</div>;
}

export function MainButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={`btn-primary ${props.className ?? ''}`}
    />
  );
}

export function Progress({ campaign: c }: { campaign: Campaign }) {
  if (!c.people) return <span className="text-slate-500">No people yet</span>;
  return (
    <span className="flex items-center gap-3">
      <span className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-slate-200 sm:w-32" aria-hidden><span className="block h-full rounded-full bg-emerald-500" style={{ width: `${(c.finished / c.people) * 100}%` }} /></span>
      <span className="whitespace-nowrap tabular-nums text-slate-700">{c.finished} of {c.people}</span>
    </span>
  );
}

/** Without a width, for filters that sit next to each other. */
export const pickClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-500 focus:border-[#009ef7] focus:outline-none focus:ring-2 focus:ring-[#009ef7]/20';
export const inputClass = `w-full ${pickClass}`;

/** The message right under what is wrong. */
export function FieldError({ children }: { children?: ReactNode }) {
  return children ? <span role="alert" className="mt-1 block text-xs font-normal text-red-600">{children}</span> : null;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <label className={`block text-sm font-medium text-slate-800 ${error ? '[&_input]:border-red-400 [&_select]:border-red-400 [&_textarea]:border-red-400' : ''}`}>
      {label}
      {hint ? <span className="ml-2 text-xs font-normal text-slate-500">{hint}</span> : null}
      <span className="mt-1 block font-normal">{children}</span>
      <FieldError>{error}</FieldError>
    </label>
  );
}

type Failed = { error: Error | null };
/** What went wrong with one field, or null. */
export const fieldError = (field: string, ...of: Failed[]) =>
  of.map((m) => m.error).find((e) => e instanceof CallingError && e.field === field)?.message ?? null;

/** What went wrong and belongs to no field. Stays until the next try. */
export function Problem({ of, all = false }: { of: Failed[]; all?: boolean }) {
  const error = of.find((m) => m.error && (all || !(m.error instanceof CallingError && m.error.field)))?.error;
  return error ? <div role="alert"><Note tone="red">{errorText(error)}</Note></div> : null;
}

/** A failed page load, with a way to try the same request again. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1"><Note tone="red">{errorText(error)}</Note></div>
      {onRetry ? <button type="button" className="btn-secondary" onClick={onRetry}>Try again</button> : null}
    </div>
  );
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'That did not work. Try again');

export const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

const clock = (time: string) => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};
/** "10 am to 1 pm and 4 pm to 7 pm" */
export const callingTimes = (hours: string[]) => hours.map((h) => h.split('-').map(clock).join(' to ')).join(' and ');

const WEEK: [string, string][] = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
/** "Mon to Sat", or each day when they are not next to each other. */
export function dayWords(days: string[]): string {
  const on = WEEK.flatMap(([d], i) => (days.includes(d) ? [i] : []));
  if (on.length === 7) return 'every day';
  if (on.length > 2 && on.at(-1)! - on[0]! === on.length - 1) return `${WEEK[on[0]!]![1]} to ${WEEK[on.at(-1)!]![1]}`;
  return on.map((i) => WEEK[i]![1]).join(', ');
}
