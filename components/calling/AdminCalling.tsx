'use client';

import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ConfirmDialog from '@/components/ConfirmDialog';
import Modal from '@/components/Modal';
import { desktopTableClass, mobileListClass, tableActionCellClass, tableBodyClass, tableCellClass, tableEmptyClass, tableHeadClass, tableHeadRowClass, tableRowClass } from '@/components/ui/tableStyles';
import { callingApi, rupees, type AdminOverview, type Agent, type AgentStyle, type CallField, type Campaign, type WaitingCampaign } from '@/lib/callingApi';
import StyleFields, { LanguageFields, languagesFor, START_STYLE, styleWords } from './AgentForm';
import { CallingPage, Card, Field, FieldError, fieldError, hindiLang, inputClass, LoadError, MainButton, Note, Pill, Problem, when, type Tone } from './bits';
import { Setup } from './CampaignDetail';
import { DefaultCard } from './CampaignsView';
import { DepartmentPills, STANDARD_DEPARTMENTS, departmentOf, departmentsIn, inDepartment } from './departments';
import FieldsEditor from './FieldsEditor';
import SampleButton from './SampleButton';
import { useSend } from './useSend';
import VoicePicker, { offeredVoices, sameVoice, voiceWords, type VoiceChoice } from './VoicePicker';

export type Section = 'approvals' | 'agents' | 'defaults' | 'money';
export const SECTIONS: [Section, string][] = [
  ['approvals', 'Approvals'], ['agents', 'Agents'], ['defaults', 'Default campaigns'], ['money', 'Services and money'],
];
const KEY = ['calling-admin'];

function useAct<T>(fn: (v: T) => Promise<unknown>, done: () => void = () => {}) {
  const queries = useQueryClient();
  return useSend({ mutationFn: fn, onSuccess: done, onSettled: () => void queries.invalidateQueries({ queryKey: KEY }) });
}

/** Puts a section's main button on the same line as the tabs. */
type Bar = (action?: ReactNode) => ReactNode;

function Approvals({ items }: { items: WaitingCampaign[] }) {
  const [reading, setReading] = useState<Campaign | null>(null);
  const [back, setBack] = useState<Campaign | null>(null);
  const [note, setNote] = useState('');
  const approve = useAct((id: string) => callingApi.decide(id, true), () => setReading(null));
  const sendBack = useAct((id: string) => callingApi.decide(id, false, note), () => { setBack(null); setNote(''); });
  if (!items.length) return <Card className="p-6 text-sm text-slate-500">Nothing is waiting for you.</Card>;
  return (
    <div className="space-y-5">
      <Problem of={[approve]} all />
      {items.map((c) => {
        const short = (c.call_balance_paise ?? 0) < c.needed_paise;
        return (
          <Card key={c.id} className="space-y-4 p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div className="min-w-0 xl:max-w-sm"><h2 lang={hindiLang(c.name)} className="break-words font-semibold text-slate-900">{c.name}{c.restart ? <span className="ml-2 align-middle"><Pill tone="amber">Was on hold</Pill></span> : null}</h2><p className="mt-0.5 text-sm text-slate-500">{c.project_name}{c.submitted_by_name ? `, sent by ${c.submitted_by_name}` : ''}</p></div>
              <div className="flex flex-wrap gap-2 xl:order-last xl:shrink-0">
                <button type="button" className="btn-secondary" aria-label={`Read ${c.name}`} onClick={() => setReading(c)}>Read</button>
                <button type="button" className="btn-secondary" aria-label={`${c.restart ? 'Keep on hold' : 'Send back'}: ${c.name}`} onClick={() => { sendBack.reset(); setNote(''); setBack(c); }}>{c.restart ? 'Keep on hold' : 'Send back'}</button>
                <MainButton disabled={approve.isPending} aria-label={`Approve ${c.name}`} onClick={() => approve.mutate(c.id)}>Approve</MainButton>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              {[['People', c.people], ['Agent', c.agent_label ?? '–'], ['Likely cost', rupees(c.needed_paise)], ['Wallet', c.call_balance_paise == null ? 'None' : rupees(c.call_balance_paise)]].map(([k, v]) => (
                <div key={String(k)} className="min-w-0"><dt className="text-xs text-slate-500">{k}</dt><dd className="mt-0.5 break-words font-medium tabular-nums text-slate-900">{v}</dd></div>
              ))}
            </dl>
            {short ? <Note tone="amber">The wallet does not cover everyone. Calls will pause when it runs low.</Note> : null}
          </Card>
        );
      })}
      <Modal open={Boolean(reading)} onClose={() => setReading(null)} title={reading?.name ?? ''} size="xl">{reading ? <Setup campaign={reading} /> : null}</Modal>
      <Modal open={Boolean(back)} onClose={() => setBack(null)} title={`${back?.restart ? 'Keep on hold' : 'Send back'}: ${back?.name ?? ''}`}>
        <Field label={back?.restart ? 'Why does it stay on hold?' : 'What should they change?'} error={fieldError('note', sendBack)}><textarea className={`${inputClass} min-h-[110px]`} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Field>
        <Problem of={[sendBack]} />
        <div className="mt-4 flex justify-end"><MainButton disabled={!note.trim() || sendBack.isPending} onClick={() => back && sendBack.mutate(back.id)}>{back?.restart ? 'Keep on hold' : 'Send back'}</MainButton></div>
      </Modal>
    </div>
  );
}

type AgentDraft = { id: string | null; label: string; personality: string; best_for: string; style: AgentStyle } & VoiceChoice;
function Agents({ data, bar }: { data: AdminOverview; bar: Bar }) {
  const [draft, setDraft] = useState<AgentDraft | null>(null);
  const voices = offeredVoices(data.services);
  const speaksOf = (of: VoiceChoice) => voices.find((v) => sameVoice(v, of))?.speaks ?? ['hindi', 'english'];
  const first = voices.find((v) => v.provider === 'openai' && !v.gone) ?? voices.find((v) => !v.gone);
  const save = useAct(({ id, ...body }: AgentDraft) => callingApi.saveAgent(id, body), () => setDraft(null));
  const turn = useAct((a: Agent) => callingApi.saveAgent(a.id, { is_active: !a.is_active }), () => {});
  const set = (patch: Partial<AgentDraft>) => { save.reset(); setDraft((d) => (d ? { ...d, ...patch } : d)); };
  return (
    <div className="space-y-5">
      {bar(<MainButton onClick={() => { save.reset(); setDraft({ id: null, label: '', personality: '', best_for: '', provider: first?.provider ?? '', model: first?.model ?? '', voice: first?.voice ?? '', style: START_STYLE }); }}>New agent</MainButton>)}
      <Problem of={[turn]} all />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.agents.map((a) => (
          <Card key={a.id} className={`flex flex-col p-5 text-sm ${a.is_active ? '' : 'bg-slate-50'}`}>
            <div className="flex items-start justify-between gap-2"><h2 className="min-w-0 break-words font-semibold text-slate-900">{a.label}</h2><span className="flex shrink-0 items-center gap-2">{a.is_active ? null : <Pill>Off</Pill>}<SampleButton agent={a} /></span></div>
            <p className="mb-4 mt-1 break-words text-slate-600">{a.personality}</p>
            <dl className="mt-auto grid grid-cols-[64px_1fr] gap-y-1.5 border-t border-slate-100 pt-4">
              <dt className="text-slate-500">Voice</dt><dd className="text-slate-900">{voiceWords(voices, a)}</dd>
              <dt className="text-slate-500">Speaks</dt><dd className="space-y-0.5 text-slate-900">{styleWords(a.style).split(' · ').map((line) => <span key={line} className="block break-words">{line}</span>)}</dd>
            </dl>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="btn-secondary" aria-label={`Edit ${a.label}`} onClick={() => { save.reset(); setDraft({ id: a.id, label: a.label, personality: a.personality, best_for: a.best_for, provider: a.provider, model: a.model, voice: a.voice, style: a.style }); }}>Edit</button>
              <button type="button" className="btn-secondary" disabled={turn.isPending} aria-label={`${a.is_active ? 'Turn off' : 'Turn on'} ${a.label}`} onClick={() => turn.mutate(a)}>{a.is_active ? 'Turn off' : 'Turn on'}</button>
            </div>
          </Card>
        ))}
      </div>
      <Modal open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.id ? 'Edit agent' : 'New agent'} size="xl" fullScreenOnMobile>
        {draft ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" error={fieldError('label', save)}><input className={inputClass} value={draft.label} maxLength={60} onChange={(e) => set({ label: e.target.value })} /></Field>
              <Field label="Best for" error={fieldError('best_for', save)}><input className={inputClass} value={draft.best_for} maxLength={120} onChange={(e) => set({ best_for: e.target.value })} /></Field>
            </div>
            {voices.length ? <VoicePicker key={draft.id ?? 'new'} voices={voices} value={draft}
              onChange={(v) => set({ ...v, style: { ...draft.style, ...languagesFor(draft.style, speaksOf(v)) } })} /> : null}
            <FieldError>{fieldError('voice', save)}</FieldError>
            <Field label="Personality" error={fieldError('personality', save)}><textarea className={`${inputClass} min-h-[64px]`} value={draft.personality} maxLength={400} onChange={(e) => set({ personality: e.target.value })} /></Field>
            <LanguageFields style={draft.style} speaks={speaksOf(draft)} onChange={(patch) => set({ style: { ...draft.style, ...patch } })} errorAt={(f) => fieldError(f, save)} />
            <StyleFields style={draft.style} onChange={(patch) => set({ style: { ...draft.style, ...patch } })} errorAt={(f) => fieldError(f, save)} />
            {!voices.length ? <Note tone="amber">No voice company is connected yet, so there is no voice to choose.</Note> : null}
            <Problem of={[save]} />
            <div className="flex justify-end"><MainButton disabled={!draft.label.trim() || !draft.personality.trim() || !draft.voice || !draft.style.languages.length || save.isPending} onClick={() => save.mutate(draft)}>{save.isPending ? 'Saving…' : 'Save'}</MainButton></div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

type Draft = { id: string | null; name: string; department: string; customDepartment: boolean; agent_id: string | null; prompt: string; fields: CallField[] };
const CUSTOM = '__custom__';
function Defaults({ data, bar }: { data: AdminOverview; bar: Bar }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const save = useAct((d: Draft) => callingApi.saveDefault(d.id, {
    name: d.name, department: d.department.trim() || null, agent_id: d.agent_id, prompt: d.prompt,
    fields: d.fields.map((f) => ({ ...f, options: f.options?.map((o) => o.trim()).filter(Boolean) })),
  }), () => setDraft(null));
  const needs = draft ? [!draft.name.trim() && 'a name', draft.prompt.trim().length < 20 && 'what Keya should know and say', !draft.fields.length && 'at least one question'].filter(Boolean) : [];
  const [asking, setAsking] = useState(false);
  const remove = useAct((id: string) => callingApi.removeDefault(id), () => setDraft(null));
  const set = (patch: Partial<Draft>) => { save.reset(); setDraft((d) => (d ? { ...d, ...patch } : d)); };
  const [department, setDepartment] = useState('All');
  const groups = departmentsIn(data.defaults).filter((g) => inDepartment({ department: g === 'Other' ? '' : g }, department));
  const known = [...STANDARD_DEPARTMENTS, ...departmentsIn(data.defaults).filter((d) => d !== 'Other' && !STANDARD_DEPARTMENTS.includes(d))];
  const edit = (d: Campaign): Draft => {
    const dept = departmentOf(d);
    return { id: d.id, name: d.name, department: dept, customDepartment: Boolean(dept) && !known.includes(dept), agent_id: d.agent_id, prompt: d.prompt, fields: d.fields };
  };
  return (
    <div className="space-y-5">
      {bar(<MainButton onClick={() => { save.reset(); setDraft({ id: null, name: '', department: department !== 'All' && department !== 'Other' ? department : '', customDepartment: false, agent_id: data.agents.find((a) => a.is_active)?.id ?? null, prompt: '', fields: [] }); }}>New default</MainButton>)}
      <DepartmentPills items={data.defaults} value={department} onChange={setDepartment} label="Filter default campaigns by department" />
      {groups.map((g) => (
        <section key={g} aria-label={`${g} templates`} className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">{g} <span className="font-normal text-slate-500">({data.defaults.filter((d) => inDepartment(d, g)).length})</span></h2>
          <div className="grid gap-4 max-sm:items-start sm:grid-cols-2 xl:grid-cols-4">
            {data.defaults.filter((d) => inDepartment(d, g)).map((d) => <DefaultCard key={d.id} item={d} action={{ label: 'Edit', run: () => { save.reset(); remove.reset(); setDraft(edit(d)); } }} />)}
          </div>
        </section>
      ))}
      {!data.defaults.length ? <Card className="p-6 text-sm text-slate-500">No default campaigns yet.</Card> : null}
      <Modal open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.id ? 'Edit default campaign' : 'New default campaign'} size="xl" fullScreenOnMobile>
        {draft ? (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name" error={fieldError('name', save)}><input className={inputClass} value={draft.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></Field>
              <Field label="Department" hint="Helps teams find this template" error={fieldError('department', save)}>
                <select className={inputClass} aria-label="Department" value={draft.customDepartment ? CUSTOM : draft.department}
                  onChange={(e) => (e.target.value === CUSTOM ? set({ customDepartment: true, department: '' }) : set({ customDepartment: false, department: e.target.value }))}>
                  <option value="">No department</option>
                  {known.map((d) => <option key={d} value={d}>{d}</option>)}
                  <option value={CUSTOM}>Other department…</option>
                </select>
                {draft.customDepartment ? <input className={`${inputClass} mt-2`} aria-label="Custom department" placeholder="e.g. Procurement" maxLength={60} value={draft.department} onChange={(e) => set({ department: e.target.value })} /> : null}
              </Field>
              <Field label="Agent"><select className={inputClass} value={draft.agent_id ?? ''} onChange={(e) => set({ agent_id: e.target.value || null })}>{data.agents.filter((a) => a.is_active || a.id === draft.agent_id).map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></Field>
            </div>
            <Field label="What Keya should know and say" hint="{name} and {number} are filled in" error={fieldError('prompt', save)}><textarea className={`${inputClass} min-h-[180px]`} value={draft.prompt} onChange={(e) => set({ prompt: e.target.value })} /></Field>
            <Card><h3 className="border-b border-slate-100 p-3 text-sm font-semibold text-slate-900">Questions</h3><FieldsEditor fields={draft.fields} onChange={(fields) => set({ fields })} errorAt={(f) => fieldError(f, save)} /></Card>
            {needs.length ? <p className="text-sm text-slate-500">Still needed: {needs.join(', ')}.</p> : null}
            <Problem of={[save, remove]} />
            <div className="flex flex-wrap justify-between gap-2">
              {draft.id ? <button type="button" className="btn-secondary" disabled={remove.isPending} onClick={() => setAsking(true)}>Delete this default</button> : <span />}
              <MainButton disabled={needs.length > 0 || save.isPending} onClick={() => save.mutate(draft)}>{save.isPending ? 'Saving…' : 'Save'}</MainButton></div>
          </div>
        ) : null}
      </Modal>
      <ConfirmDialog open={asking} onClose={() => setAsking(false)} onConfirm={() => draft?.id && remove.mutate(draft.id)} title={`Delete ${draft?.name ?? ''}?`}
        message="Teams can no longer start from it. Campaigns already made from it stay as they are." confirmLabel="Delete default" />
    </div>
  );
}

const SERVICE: Record<string, [string, Tone]> = { ready: ['Working', 'green'], failing: ['Not working', 'red'], unchecked: ['Not checked', 'gray'], off: ['Off', 'gray'] };
const head = (cells: string[], rightLast = false) => <thead><tr className={tableHeadRowClass}>{cells.map((h, i) => <th key={h || i} className={`${tableHeadClass} ${rightLast && i === cells.length - 1 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>;

function Money({ data }: { data: AdminOverview }) {
  const have = data.wallets.filter((w) => w.balance_paise != null);
  const without = data.wallets.filter((w) => w.balance_paise == null);
  const [to, setTo] = useState<{ id: string; name: string | null; was?: number } | null>(null); // no name: the project is still to be chosen; was: its balance is being edited
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const close = () => { setTo(null); setAmount(''); setNote(''); };
  const add = useAct((v: { id: string; paise: number; was?: number }) =>
    v.was === undefined ? callingApi.addMoney(v.id, v.paise, note) : callingApi.setBalance(v.id, v.paise, v.was, note), close);
  const paise = amount.trim() && Number.isInteger(Number(amount)) ? Number(amount) * 100 : null;
  const editing = to?.was !== undefined;
  const ready = Boolean(to?.id) && paise !== null && (editing ? paise >= 0 : paise > 0);
  // The list refreshes by itself: always compare with the balance now shown there.
  const nowPaise = data.wallets.find((w) => w.project_id === to?.id)?.balance_paise ?? 0;
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h2 className="font-semibold text-slate-900">Companies</h2>
        <div className={mobileListClass}>
          {data.services.map((s) => (
            <div key={s.id} className="px-4 py-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{s.label}</p>
                  <p className="text-sm text-slate-500">{s.secret_last4 ? `Key ending ${s.secret_last4}` : 'No key'}</p>
                </div>
                <Pill tone={SERVICE[s.status]?.[1]}>{SERVICE[s.status]?.[0]}</Pill>
              </div>
              <p className="mt-2 text-sm text-slate-600">{s.catalog.map((m) => `${m.label}${m.voices.length ? ` (${m.voices.length} ${m.voices.length === 1 ? 'voice' : 'voices'})` : ''}`).join('; ') || 'No models yet'}</p>
              <p className="mt-1 text-sm tabular-nums text-slate-700">{s.balance?.amount == null ? 'Balance not shared by this company' : `${s.balance.currency === 'USD' ? '$' : ''}${s.balance.amount.toFixed(2)}`}</p>
            </div>
          ))}
          {!data.services.length ? <p className={tableEmptyClass}>No company is connected yet.</p> : null}
        </div>
        <Card className={`${desktopTableClass} overflow-x-auto`}><table className="w-full min-w-[720px] table-fixed text-left">
          <colgroup><col className="w-[22%]" /><col /><col className="w-[26%]" /><col className="w-[9.5rem]" /></colgroup>
          {head(['Company', 'Models and voices', 'Balance', 'Status'])}
          <tbody className={tableBodyClass}>
            {data.services.map((s) => (
              <tr key={s.id} className={tableRowClass}>
                <td className={tableCellClass}><span className="block text-sm font-semibold text-slate-900">{s.label}</span><span className="text-slate-500">{s.secret_last4 ? `Key ending ${s.secret_last4}` : 'No key'}</span></td>
                <td className={`${tableCellClass} whitespace-normal`}>{s.catalog.map((m) => `${m.label}${m.voices.length ? ` (${m.voices.length} ${m.voices.length === 1 ? 'voice' : 'voices'})` : ''}`).join('; ') || '–'}</td>
                <td className={`${tableCellClass} whitespace-normal tabular-nums`}>{s.balance?.amount == null ? 'Not shared by this company' : <><span className="block text-sm font-semibold text-slate-900">{`${s.balance.currency === 'USD' ? '$' : ''}${s.balance.amount.toFixed(2)}`}</span><span className="text-slate-500">{when(s.checked_at)}</span></>}</td>
                <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-700 first:pl-4 last:pr-4" title={s.status_note ?? ''}><Pill tone={SERVICE[s.status]?.[1]}>{SERVICE[s.status]?.[0]}</Pill></td>
              </tr>
            ))}
            {!data.services.length ? <tr><td colSpan={4} className={tableEmptyClass}>No company is connected yet.</td></tr> : null}
          </tbody></table></Card>
      </section>
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-900">Project wallets</h2>
          <MainButton disabled={!without.length} onClick={() => { add.reset(); setTo({ id: '', name: null }); }}>Add wallet</MainButton>
        </div>
        <div className={mobileListClass}>
          {have.map((w) => (
            <div key={w.project_id} className="space-y-3 px-4 py-3.5">
              <div>
                <p className="truncate text-sm font-medium text-slate-900">{w.name}</p>
                <p className="mt-1 text-sm text-slate-600">Spent {rupees(w.spent_paise)} · Balance {rupees(w.balance_paise ?? 0)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary px-3 py-1 text-xs" aria-label={`Edit the balance of ${w.name}`} onClick={() => { add.reset(); setAmount(String(Math.floor((w.balance_paise ?? 0) / 100))); setTo({ id: w.project_id, name: w.name, was: w.balance_paise ?? 0 }); }}>Edit</button>
                <button type="button" className="btn-secondary px-3 py-1 text-xs" aria-label={`Add money to ${w.name}`} onClick={() => { add.reset(); setTo({ id: w.project_id, name: w.name }); }}>Add money</button>
              </div>
            </div>
          ))}
          {!have.length ? <p className={tableEmptyClass}>No project has a wallet.</p> : null}
        </div>
        <Card className={`${desktopTableClass} overflow-x-auto`}><table className="w-full min-w-[720px] table-fixed text-left">
          <colgroup><col /><col className="w-[18%]" /><col className="w-[18%]" /><col className="w-[220px]" /></colgroup>
          {head(['Project', 'Spent so far', 'Balance', ''], true)}
          <tbody className={tableBodyClass}>
            {have.map((w) => (
              <tr key={w.project_id} className={tableRowClass}>
                <td className={tableCellClass} title={w.name}><span className="text-sm font-medium text-slate-900">{w.name}</span></td>
                <td className={`${tableCellClass} tabular-nums`}>{rupees(w.spent_paise)}</td>
                <td className={`${tableCellClass} tabular-nums`}>{rupees(w.balance_paise ?? 0)}</td>
                <td className={tableActionCellClass}><span className="inline-flex gap-2"><button type="button" className="btn-secondary px-3 py-1 text-xs" aria-label={`Edit the balance of ${w.name}`} onClick={() => { add.reset(); setAmount(String(Math.floor((w.balance_paise ?? 0) / 100))); setTo({ id: w.project_id, name: w.name, was: w.balance_paise ?? 0 }); }}>Edit</button>
                  <button type="button" className="btn-secondary px-3 py-1 text-xs" aria-label={`Add money to ${w.name}`} onClick={() => { add.reset(); setTo({ id: w.project_id, name: w.name }); }}>Add money</button></span></td>
              </tr>
            ))}
            {!have.length ? <tr><td colSpan={4} className={tableEmptyClass}>No project has a wallet.</td></tr> : null}
          </tbody></table></Card>
      </section>
      <Modal open={Boolean(to)} onClose={close} title={editing ? `Edit balance: ${to?.name}` : to?.name ? `Add money: ${to.name}` : 'Add wallet'}>
        <div className="space-y-4">
          {to && !to.name ? (
            <Field label="Project"><select className={inputClass} value={to.id} onChange={(e) => { add.reset(); setTo({ id: e.target.value, name: null }); }}>
              <option value="">Choose a project</option>{without.map((w) => <option key={w.project_id} value={w.project_id}>{w.name}</option>)}
            </select></Field>
          ) : null}
          <Field label={editing ? 'New balance in rupees' : 'Amount in rupees'} hint={editing ? `Now ${rupees(nowPaise)}` : 'Whole rupees, at most ₹1,00,000'} error={fieldError('paise', add)}><input className={inputClass} type="number" min={editing ? 0 : 1} step={1} value={amount} onChange={(e) => { add.reset(); setAmount(e.target.value); }} /></Field>
          <Field label="Note" hint="Optional"><input className={inputClass} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></Field>
          <Problem of={[add]} />
          <div className="flex justify-end"><MainButton disabled={!ready || add.isPending} onClick={() => to && paise !== null && add.mutate({ id: to.id, paise, was: editing ? nowPaise : undefined })}>{editing ? 'Save' : paise && paise > 0 ? `Add ${rupees(paise)}` : 'Add'}</MainButton></div>
        </div>
      </Modal>
    </div>
  );
}

export default function AdminCalling({ section, onGo }: { section: Section | null; onGo: (s: Section) => void }) {
  const { data, error, refetch } = useQuery({ queryKey: KEY, queryFn: callingApi.admin, refetchInterval: (q) => (q.state.data?.agents.some((a) => a.sample === 'making') ? 5_000 : 30_000) });
  const waiting = data?.campaigns.length ?? 0;
  const failing = data?.services.filter((s) => s.status === 'failing').length ?? 0;
  const badge: Record<Section, [string, Tone]> = {
    approvals: waiting ? [`${waiting} waiting`, 'amber'] : ['Nothing waiting', 'gray'],
    agents: [`${data?.agents.length ?? 0} agents`, 'gray'],
    defaults: [`${data?.defaults.length ?? 0} defaults`, 'gray'],
    money: failing ? [`${failing} not working`, 'red'] : [`${data?.services.length ?? 0} companies`, 'gray'],
  };
  const now = SECTIONS.find(([id]) => id === section);
  const bar: Bar = (action) => (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-b border-slate-200">
      <nav aria-label="Calling" className="-mb-px flex max-w-full flex-wrap gap-x-1">
        {SECTIONS.map(([id, label]) => (
          <button key={id} type="button" aria-current={id === section ? 'page' : undefined} onClick={() => onGo(id)}
            className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium ${id === section ? 'border-[#009ef7] text-[#0086d0]' : 'border-transparent text-slate-500 hover:text-slate-900'}`}>
            {label}{id === 'approvals' && waiting ? ` (${waiting})` : ''}
          </button>
        ))}
      </nav>
      {action ? <div className="pb-2">{action}</div> : null}
    </div>
  );
  const state = error && !data ? <LoadError error={error} onRetry={() => void refetch()} /> : !data ? <p className="text-sm text-slate-500" role="status">Loading admin calling…</p> : null;
  if (!now) {
    return (
      <CallingPage title="Admin calling">
        {state ?? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {SECTIONS.map(([id, label]) => (
              <button key={id} type="button" onClick={() => onGo(id)} className="rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-[#009ef7]">
                <span className="mb-3 block font-semibold text-slate-900">{label}</span><Pill tone={badge[id][1]}>{badge[id][0]}</Pill>
              </button>
            ))}
          </div>
        )}
      </CallingPage>
    );
  }
  return (
    <CallingPage title="Admin calling" bar={data && (section === 'agents' || section === 'defaults') ? <></> : bar()}>
      {error && data ? <LoadError error={error} onRetry={() => void refetch()} /> : null}
      {!data ? state : section === 'approvals' ? <Approvals items={data.campaigns} /> : section === 'agents' ? <Agents data={data} bar={bar} /> : section === 'defaults' ? <Defaults data={data} bar={bar} /> : <Money data={data} />}
    </CallingPage>
  );
}
