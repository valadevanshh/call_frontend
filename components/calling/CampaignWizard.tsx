'use client';

import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useProjectModulePermission } from '@/hooks/useProjectModulePermission';
import { callingApi, rupees, type Agent, type CampaignPage, type CallRules } from '@/lib/callingApi';
import { callingTimes, CallingPage, Card, dayWords, Field, FieldError, fieldError, hindiLang, inputClass, MainButton, Note, Problem } from './bits';
import FieldsEditor from './FieldsEditor';
import PeopleStep, { type Pick } from './PeopleStep';
import RulesEditor from './RulesEditor';
import SampleButton from './SampleButton';
import TestTalk from './TestTalk';
import { useSend } from './useSend';

const STEPS = ['Name and questions', 'People', 'Keya and rules', 'Check and send'];

/** Where each thing that is still missing is filled in (texts of missing_before_approval in agenda-backend). Everything else is in step 1. */
const STEP_OF: [string, number][] = [['Choose who', 2], ['Choose how', 3]];

/** What the team still has to fill in: "- Venue: [venue and city]" gives "Venue". Same rule as missing_before_approval in agenda-backend. */
const blanksIn = (prompt: string) => [...new Set(prompt.split('\n').flatMap((line) =>
  [...line.matchAll(/\[[^[\]]+\]/g)].map((m) => /^[-\s]*([^:[]+):\s*$/.exec(line.slice(0, m.index))?.[1] ?? m[0])))];

/** Same look as the email wizard's step bar, with calling's own four steps. */
function StepBar({ step, ready, onGo }: { step: number; ready: boolean[]; onGo: (n: number) => void }) {
  return (
    <nav aria-label="Campaign steps" className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
      <ol className="grid grid-cols-4 gap-1">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const now = n === step;
          // A tick means an earlier step is complete. Later steps stay numbered until the person reaches them.
          const done = n < step && ready[i];
          return (
            <li key={label} className="min-w-0">
              <button type="button" aria-current={now ? 'step' : undefined} aria-label={`Step ${n}: ${label}`} onClick={() => onGo(n)}
                className={`flex w-full min-w-0 items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm font-semibold transition sm:justify-start ${now ? 'bg-[#009ef7] text-white' : done ? 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${now ? 'bg-white/20' : done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}`}>{done ? '✓' : n}</span>
                <span className="hidden min-w-0 text-left text-xs leading-tight sm:block sm:text-sm">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function CampaignWizard({ slug, page, agents, onClose }: { slug: string; page: CampaignPage; agents: Agent[]; onClose: () => void }) {
  const canDelete = useProjectModulePermission(slug, 'calling', 'delete');
  const queries = useQueryClient();
  const c = page.campaign;
  const [step, setStep] = useState(1);
  const [asking, setAsking] = useState(false);
  const [stopped, setStopped] = useState(false); // tried to go on with blanks left in the prompt
  const [pick, setPick] = useState<Pick | null>(null);
  const onPick = useCallback((p: Pick) => setPick(p), []);
  const [form, setForm] = useState({
    name: c.name, spoken_name: c.spoken_name, prompt: c.prompt, fields: c.fields, agent_id: agents.some((a) => a.id === c.agent_id) ? c.agent_id : agents[0]?.id ?? null, rules: c.rules, starts_on: c.starts_on,
    transfer: [0, 1, 2].map((i) => c.transfer[i] ?? { name: '', phone: '' }),
  });
  const set = (patch: Partial<typeof form>) => { save.reset(); setForm((f) => ({ ...f, ...patch })); };
  const rule = (patch: Partial<CallRules>) => set({ rules: { ...form.rules, ...patch } });
  const keep = (fresh: CampaignPage) => {
    queries.setQueryData(['calling', slug, 'campaign', c.id], fresh);
    // The list shows the name, the people and the state too.
    void queries.invalidateQueries({ queryKey: ['calling', slug], exact: true });
  };
  // A message about a field goes away as soon as something is changed.
  const [leftOut, setLeftOut] = useState<{ name: string; state: string; note: string }[]>([]);

  /** Only what this step shows is sent, so an unfinished later step cannot block an earlier one. */
  const parts: Record<number, () => Parameters<typeof callingApi.update>[2]> = {
    1: () => ({ name: form.name, spoken_name: form.spoken_name, prompt: form.prompt, fields: form.fields.map((f) => ({ ...f, options: f.options?.map((o) => o.trim()).filter(Boolean) })) }),
    3: () => ({ agent_id: form.agent_id, rules: form.rules, starts_on: form.starts_on, transfer: form.transfer }),
  };
  const save = useSend({
    mutationFn: async (to: number | 'close') => {
      const body = parts[step]?.();
      if (body) {
        const fresh = await callingApi.update(slug, c.id, body);
        keep(fresh);
        // The backend tidies names and gives new questions their key; keep working with its version.
        if (step === 1) set({ fields: fresh.campaign.fields });
      }
      return to;
    },
    onSuccess: (to) => (to === 'close' ? onClose() : setStep(to)),
  });
  const people = useSend({
    mutationFn: async ({ to, chosen }: { to: number | 'close'; chosen: Pick['chosen'] }) => ({ to, r: await callingApi.setPeople(slug, c.id, chosen) }),
    onSuccess: ({ to, r }) => {
      keep(r);
      setLeftOut(r.left_out);
      setPick(null);
      if (to === 'close') onClose();
      else setStep(to);
    },
  });
  const submit = useSend({
    mutationFn: () => callingApi.act(slug, c.id, 'submit'),
    onSuccess: (r) => {
      keep(r);
      void queries.invalidateQueries({ queryKey: ['calling', slug] });
      onClose();
    },
  });
  const remove = useSend({
    mutationFn: () => callingApi.remove(slug, c.id),
    onSuccess: () => { void queries.invalidateQueries({ queryKey: ['calling', slug] }); onClose(); },
  });
  const blanks = blanksIn(form.prompt);
  const go = (to: number | 'close') => {
    if (to === step) return;
    // A draft can be closed half done, but nobody goes on to the people with "[venue and city]" still in the text.
    if (step === 1 && to !== 'close' && blanks.length) { setStopped(true); return; }
    // Ticked people are saved on the way out, whichever button is used.
    if (step === 2 && pick?.changed) people.mutate({ to, chosen: pick.chosen });
    else save.mutate(to);
  };
  const ready = [
    Boolean(c.name && c.spoken_name) && c.prompt.length >= 20 && !blanksIn(c.prompt).length && c.fields.some((f) => f.required), c.people > 0, Boolean(c.agent_id), false,
  ];
  const at = (field: string) => fieldError(field, save);
  const busy = save.isPending || people.isPending || submit.isPending;
  const budget = page.balance_paise;

  return (
    <CallingPage title={form.name || 'New campaign'} back={{ label: 'Campaigns', go: () => go('close') }} actions={<>{canDelete ? <button type="button" className="btn-secondary" onClick={() => setAsking(true)}>Delete draft</button> : null}<button type="button" className="btn-secondary" disabled={busy} onClick={() => go('close')}>Save and close</button></>}>
      <Problem of={[save, people, submit, remove]} />
      {leftOut.length ? <Note tone="amber">Left out: {leftOut.map((p) => `${p.name || 'No name'} (${({ no_number: 'no phone number', wrong_number: 'wrong number', same_number: `same number as ${p.note}`, asked_not: 'asked not to be called' } as Record<string, string>)[p.state] ?? 'cannot be called'})`).join(', ')}</Note> : null}
      {c.status_note ? <Note tone="amber">Sent back by the super admin: {c.status_note}</Note> : null}
      <div>
        <StepBar step={step} ready={ready} onGo={go} />
        <p className="mt-2 text-sm font-medium text-slate-700 sm:hidden">Step {step} of 4 · {STEPS[step - 1]}</p>
      </div>

      {step === 1 ? (
        <div className="space-y-4">
          <Card className="grid gap-4 p-4 md:grid-cols-2">
            <Field label="Campaign name" error={at('name')}><input className={inputClass} value={form.name} maxLength={120} autoFocus onFocus={(e) => e.target.value === 'New campaign' && e.target.select()} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Event name, as Keya says it" hint="At most 4 words" error={at('spoken_name')}><input lang={hindiLang(form.spoken_name)} className={inputClass} value={form.spoken_name} placeholder="For example: Onco Update" onChange={(e) => set({ spoken_name: e.target.value })} /></Field>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4">
              <Field label="Prompt" error={at('prompt') ?? (stopped && blanks.length ? `Fill in what is in [square brackets]: ${blanks.join(', ')}` : null)}>
                <textarea lang={hindiLang(form.prompt)} className={`${inputClass} min-h-[160px] leading-relaxed sm:min-h-[320px]`} value={form.prompt} maxLength={12000} onChange={(e) => set({ prompt: e.target.value })} />
              </Field>
            </Card>
            <Card>
              <div className="border-b border-slate-100 p-4"><h2 className="text-sm font-semibold text-slate-900">Questions</h2></div>
              <FieldsEditor fields={form.fields} onChange={(fields) => set({ fields })} errorAt={at} />
            </Card>
          </div>
        </div>
      ) : null}

      {step === 2 ? <PeopleStep slug={slug} campaignId={c.id} onPick={onPick} /> : null}

      {step === 3 ? (
        <div className="space-y-4">
          <div>
            <h2 className="mb-2 text-sm font-semibold text-slate-900">How should Keya sound?</h2>
            <div className="grid gap-3 md:grid-cols-3" role="radiogroup" aria-label="How should Keya sound?">
              {agents.map((a) => {
                const on = form.agent_id === a.id;
                return (
                  <div key={a.id} className={`relative rounded-xl border bg-white shadow-sm transition ${on ? 'border-[#009ef7] ring-1 ring-[#009ef7]' : 'border-slate-200 hover:border-slate-400'}`}>
                    <button type="button" role="radio" aria-checked={on} onClick={() => set({ agent_id: a.id })} className="block h-full w-full p-4 pr-14 text-left">
                      <span className="flex items-center gap-2 text-sm font-semibold text-slate-900"><span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${on ? 'border-[#009ef7]' : 'border-slate-300'}`} aria-hidden>{on ? <span className="h-2 w-2 rounded-full bg-[#009ef7]" /> : null}</span>{a.label}</span>
                      <span className="mt-1.5 block text-xs text-slate-600">{a.personality}</span>
                      {a.best_for ? <span className="block text-xs text-slate-500">Best for: {a.best_for}</span> : null}
                    </button>
                    <SampleButton agent={a} slug={slug} className="absolute right-3 top-3" />
                  </div>
                );
              })}
            </div>
            <FieldError>{at('agent_id')}</FieldError>
          </div>
          <RulesEditor rules={form.rules} startsOn={form.starts_on} transfer={form.transfer} errorAt={at}
            onRules={rule} onStart={(starts_on) => set({ starts_on })} onTransfer={(transfer) => set({ transfer })} />
        </div>
      ) : null}

      {step === 4 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Your campaign</h2>
            <dl className="grid grid-cols-1 gap-y-2 text-sm sm:grid-cols-[110px_1fr]">
              <dt className="text-slate-500">Event</dt><dd lang={hindiLang(c.spoken_name)} className="break-words">{c.spoken_name || '–'}</dd>
              <dt className="text-slate-500">People</dt><dd className="tabular-nums">{c.people}</dd>
              <dt className="text-slate-500">Questions</dt><dd className="break-words">{c.fields.length ? c.fields.map((f, i) => <span key={f.key ?? f.label}>{i ? ', ' : ''}<span lang={hindiLang(f.label)}>{f.label}</span></span>) : '–'}</dd>
              <dt className="text-slate-500">Agent</dt><dd>{c.agent_label ?? '–'}</dd>
              <dt className="text-slate-500">Calls</dt><dd className="break-words">{callingTimes(c.rules.hours)}, {dayWords(c.rules.days)}{c.starts_on ? `, from ${new Date(c.starts_on).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}</dd>
              {c.transfer.some((t) => t.name || t.phone) ? <><dt className="text-slate-500">Connects to</dt><dd className="break-words">{c.transfer.filter((t) => t.name || t.phone).map((t) => t.name || t.phone).join(', ')}</dd></> : null}
            </dl>
          </Card>
          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-semibold text-slate-900">Cost</h2>
            <dl className="grid grid-cols-1 gap-y-2 text-sm sm:grid-cols-[110px_1fr]">
              <dt className="text-slate-500">Likely</dt><dd className="font-semibold tabular-nums text-slate-900">{rupees(c.needed_paise)}</dd>
              <dt className="text-slate-500">At most, about</dt><dd className="tabular-nums">{rupees(c.at_most_paise)}</dd>
              <dt className="text-slate-500">Project wallet</dt><dd className="tabular-nums">{budget == null ? 'No wallet yet' : rupees(budget)}</dd>
            </dl>
            <div className="mt-3">{!c.people ? null : budget == null ? <Note tone="amber">A super admin has to create this project&apos;s calling wallet first.</Note> : budget < c.needed_paise ? <Note tone="amber">The wallet will not cover everyone. Ask a super admin to add about {rupees(c.needed_paise - budget)}.</Note> : <Note tone="green">The wallet covers this campaign.</Note>}</div>
            {page.missing.length ? <Note tone="amber"><span className="font-medium">Still missing:</span><ul className="list-disc pl-5">{page.missing.map((m) => <li key={m}><button type="button" className="text-left underline" onClick={() => go(STEP_OF.find(([start]) => m.startsWith(start))?.[1] ?? 1)}>{m}</button></li>)}</ul></Note> : null}
            <MainButton disabled={busy || page.missing.length > 0 || budget == null} onClick={() => submit.mutate()}>{submit.isPending ? 'Sending…' : 'Send for approval'}</MainButton>
          </Card>
          <div className="lg:col-span-2">
            <TestTalk slug={slug} campaignId={c.id} blocked={budget == null ? 'Needs a project wallet' : page.missing.some((m) => !m.startsWith('Choose who')) ? 'First fill in what is missing' : null}
              onEnd={() => void queries.invalidateQueries({ queryKey: ['calling', slug, 'campaign', c.id] })} />
          </div>
        </div>
      ) : null}

      {/* Spacer so the last fields can scroll clear of the sticky Back / Next bar. */}
      <div className="h-16 shrink-0 sm:h-4" aria-hidden />
      {/* Sticky so Back / Next stay reachable on long steps. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-auto flex justify-end gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {step > 1 ? <button type="button" className="btn-secondary" disabled={busy} onClick={() => go(step - 1)}>Back</button> : null}
        {step < 4 ? <MainButton disabled={busy} onClick={() => go(step + 1)}>{busy ? 'Saving…' : step === 2 && pick?.changed && pick.total ? `Save ${pick.total} ${pick.total === 1 ? 'person' : 'people'} and continue` : `Next: ${STEPS[step]}`}</MainButton> : null}
      </div>
      <ConfirmDialog open={asking} onClose={() => setAsking(false)} onConfirm={() => remove.mutate()} title="Delete this draft?" message="The campaign and its list of people are removed. Nobody has been called." confirmLabel="Delete draft" />
    </CallingPage>
  );
}
