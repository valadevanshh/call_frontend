'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Headphones } from 'lucide-react';
import Modal from '@/components/Modal';
import { SegmentedToggle } from '@/components/ui/SegmentedToggle';
import { desktopTableClass, mobileListInsetClass, tableBodyClass, tableEmptyClass, tableHeadClass, tableHeadRowClass } from '@/components/ui/tableStyles';
import { useProjectModulePermission } from '@/hooks/useProjectModulePermission';
import { callingApi, type TodoPerson, type TodoPoint } from '@/lib/callingApi';
import { CallingPage, Card, hindiLang, LoadError, MainButton, pickClass, Pill, Problem, when } from './bits';
import CallWindow, { type Opened } from './CallWindow';

const KIND = { call: 'Call', send: 'Send', check: 'Check', arrange: 'Arrange' } as const;
const key = (p: Pick<TodoPoint, 'task' | 'id'>) => `${p.task}/${p.id}`;
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

type Tick = { items: TodoPoint[]; name: string };
type Named = { id: string; name: string };

/** Only what belongs to one campaign: the same person can be in several. */
const only = (people: TodoPerson[], campaign: string) => (campaign ? people.flatMap((p) => {
  const items = p.items.filter((i) => i.campaign_id === campaign);
  return items.length ? [{ ...p, items, urgent: items.some((i) => i.urgent), why: p.campaigns[0]?.id === campaign ? p.why : '', campaigns: p.campaigns.filter((c) => c.id === campaign) }] : [];
}) : people);

/** One entry for each person, with everything the team has to do for them. What is done moves to the log and stays there. */
export default function TodoView({ slug }: { slug: string }) {
  const queries = useQueryClient();
  const [past, setPast] = useState(false);
  const [campaign, setCampaign] = useState<Named | null>(null);
  const [moving, setMoving] = useState<string[]>([]);
  const [asked, setAsked] = useState<Tick | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const canWrite = useProjectModulePermission(slug, 'calling', 'write');
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['calling', slug, 'tasks', past], queryFn: () => callingApi.tasks(slug, past), refetchInterval: 20_000 });
  const tick = useMutation({
    mutationFn: ({ items }: Tick) => callingApi.tickTasks(slug, items),
    onMutate: ({ items }) => setMoving((m) => [...m, ...items.map(key)]),
    onSettled: async (_, __, { items }) => {
      await queries.invalidateQueries({ queryKey: ['calling', slug] });
      const settled = items.map(key);
      setMoving((m) => m.filter((k) => !settled.includes(k)));
    },
  });
  const all = data?.people ?? [];
  const campaigns = new Map<string, Named>(all.flatMap((p) => p.campaigns).map((c) => [c.id, c]));
  if (campaign) campaigns.set(campaign.id, campaign); // still chosen when nothing of it is left
  const people = only(all, campaign?.id ?? '');
  const count = people.reduce((n, p) => n + p.items.length, 0);
  const amount = (id: string) => only(all, id).reduce((n, p) => n + p.items.length, 0);

  return (
    <CallingPage title="To-do" note={count ? (past ? `${many(count, 'thing', 'things')} done` : `${many(people.length, 'person', 'people')}, ${many(count, 'thing', 'things')} to do`) : null}
      actions={<>
        <select className={`${pickClass} w-full sm:w-72`} aria-label="Campaign" value={campaign?.id ?? ''} onChange={(e) => setCampaign(campaigns.get(e.target.value) ?? null)}>
          <option value="">All campaigns{data ? ` (${amount('')})` : ''}</option>
          {[...campaigns.values()].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name} ({amount(c.id)})</option>)}
        </select>
        <SegmentedToggle aria-label="Which items" value={past ? 'done' : 'open'} onChange={(v) => setPast(v === 'done')} options={[{ value: 'open', label: 'To do' }, { value: 'done', label: 'Done' }]} />
      </>}>
      <Problem of={[tick]} all />
      {error ? <LoadError error={error} onRetry={() => void refetch()} /> : null}
      {error && !data ? null : <Card>
        {!people.length ? <p className={tableEmptyClass}>{isLoading ? 'Loading…' : error ? 'The to-do list could not be loaded.' : past ? 'Nothing done yet.' : 'Nothing left to do.'}</p>
          : past ? <DoneLog people={people} onOpen={setOpened} /> : (
            <ul className="divide-y divide-slate-100">
              {people.map((p) => <Person key={p.phone ?? p.items[0]!.task} person={p} moving={moving} onOpen={setOpened} onTick={canWrite ? (items) => setAsked({ items, name: p.name }) : null} />)}
            </ul>
          )}
      </Card>}
      {asked ? (
        <Modal open onClose={() => setAsked(null)} title="Mark as done?">
          <div className="space-y-5 text-sm">
            <div>
              <p lang={hindiLang(asked.name)} className="font-semibold text-slate-900">{asked.name}</p>
              <ul className="mt-2 space-y-1.5 text-slate-700">{asked.items.map((i) => <li key={key(i)}><Words point={i} /></li>)}</ul>
            </div>
            <p className="text-slate-600">This cannot be undone. The log shows your name and the time.</p>
            <div className="flex justify-end gap-3">
              <button type="button" className="btn-secondary" onClick={() => setAsked(null)}>Cancel</button>
              <MainButton onClick={() => { tick.mutate(asked); setAsked(null); }}>Mark as done</MainButton>
            </div>
          </div>
        </Modal>
      ) : null}
      {opened ? <CallWindow key={opened.personId} slug={slug} {...opened} onClose={() => setOpened(null)} /> : null}
    </CallingPage>
  );
}

const Words = ({ point: i }: { point: TodoPoint }) => {
  const kind = i.kind ? KIND[i.kind] : '';
  const alreadyNamed = kind && i.text.toLowerCase().startsWith(kind.toLowerCase());
  return <span lang={hindiLang(i.text)}>{kind && !alreadyNamed ? <b className="font-semibold">{kind} </b> : null}{i.text}</span>;
};

/** Who did what and when, the newest first. */
function DoneLog({ people, onOpen }: { people: TodoPerson[]; onOpen: (o: Opened) => void }) {
  const lines = people.flatMap((p) => p.items.map((i) => ({ i, p, c: p.campaigns.find((c) => c.id === i.campaign_id)! }))).sort((a, b) => (b.i.done_at ?? '').localeCompare(a.i.done_at ?? ''));
  const cell = 'px-2 py-3 align-top first:pl-4 last:pr-4';
  return (
    <>
      <div className={mobileListInsetClass}>
        {lines.map(({ i, p, c }) => (
          <div key={key(i)} className="px-4 py-3.5">
            <p className="text-sm text-slate-900"><Words point={i} /></p>
            <button type="button" lang={hindiLang(p.name)} className="mt-1 break-words text-left text-sm font-medium text-slate-900 hover:text-[#0086d0] hover:underline" onClick={() => onOpen({ campaignId: c.id, personId: c.person_id, name: p.name })}>{p.name}</button>
            <p className="mt-1 text-xs text-slate-500">{c.name} · {when(i.done_at)} · {i.done_by ?? 'User removed'}</p>
          </div>
        ))}
      </div>
      <div className={`${desktopTableClass} overflow-x-auto`}>
        <table className="w-full min-w-[720px] table-fixed border-collapse text-left text-sm">
          <colgroup><col className="w-[150px]" /><col className="w-[170px]" /><col /><col className="w-[260px]" /></colgroup>
          <thead><tr className={tableHeadRowClass}>{['Done on', 'Done by', 'What', 'Person'].map((h) => <th key={h} className={tableHeadClass}>{h}</th>)}</tr></thead>
          <tbody className={tableBodyClass}>
            {lines.map(({ i, p, c }) => (
              <tr key={key(i)}>
                <td className={`${cell} tabular-nums text-slate-600`}>{when(i.done_at)}</td>
                <td className={`${cell} break-words font-medium text-slate-900`}>{i.done_by ?? <span className="font-normal text-slate-500">User removed</span>}</td>
                <td className={`${cell} break-words text-slate-900`}><Words point={i} /></td>
                <td className={cell}>
                  <button type="button" lang={hindiLang(p.name)} className="break-words text-left font-medium text-slate-900 hover:text-[#0086d0] hover:underline" onClick={() => onOpen({ campaignId: c.id, personId: c.person_id, name: p.name })}>{p.name}</button>
                  <span className="block truncate text-xs text-slate-500" title={c.name}>{c.name}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Person({ person: p, moving, onOpen, onTick }: { person: TodoPerson; moving: string[]; onOpen: (o: Opened) => void; onTick: ((items: TodoPoint[]) => void) | null }) {
  const left = p.items.filter((i) => !moving.includes(key(i)));
  const open = (c = p.campaigns[0]!) => onOpen({ campaignId: c.id, personId: c.person_id, name: p.name });
  return (
    <li onClick={(e) => { if (!(e.target as HTMLElement).closest('a, button, label')) open(); }}
      className="grid cursor-pointer gap-x-8 gap-y-3 px-4 py-4 text-sm transition-colors hover:bg-slate-50 md:grid-cols-[220px_minmax(0,1fr)_auto] sm:px-5">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2"><h2 className="min-w-0 font-semibold text-slate-900"><button type="button" lang={hindiLang(p.name)} className="break-words text-left hover:text-[#0086d0] hover:underline" onClick={() => open()}>{p.name}</button></h2>{p.urgent ? <Pill tone="red">Now</Pill> : null}</div>
        {p.other_names.length ? <p className="text-xs text-slate-500">Also {p.other_names.map((name, i) => <span key={name}>{i ? ', ' : ''}<span lang={hindiLang(name)}>{name}</span></span>)}</p> : null}
        {p.phone ? <a href={`tel:${p.phone}`} className="block w-fit tabular-nums text-[#0086d0] hover:underline">{p.phone}</a> : null}
        {p.campaigns.map((c) => <button key={c.id} type="button" onClick={() => open(c)} className="flex max-w-full items-center gap-1.5 text-xs text-slate-500 hover:text-[#0086d0]" title={`Listen to the call: ${c.name}`}><Headphones className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="truncate">{c.name}</span></button>)}
        <p className="text-xs text-slate-500">{when(p.at)}</p>
      </div>
      <div className="min-w-0">
        <ul className="space-y-1">
          {p.items.map((i) => {
            const checked = moving.includes(key(i));
            const campaign = p.campaigns.length > 1 ? p.campaigns.find((c) => c.id === i.campaign_id)?.name : null;
            const words = (
              <span className={`min-w-0 break-words ${checked ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                <Words point={i} />
                {campaign ? <span className="text-xs text-slate-500"> · {campaign}</span> : null}
              </span>
            );
            return (
              <li key={key(i)}>
                {onTick ? (
                  <label className="flex cursor-pointer items-start gap-3 py-1">
                    <input type="checkbox" checked={checked} disabled={checked} onChange={() => onTick([i])} className="mt-0.5 h-4 w-4 shrink-0 accent-[#009ef7]" />
                    {words}
                  </label>
                ) : <div className="py-1">{words}</div>}
              </li>
            );
          })}
        </ul>
        {p.why ? <p lang={hindiLang(p.why)} className="mt-2 max-w-[80ch] text-xs leading-relaxed text-slate-500">{p.why}</p> : null}
      </div>
      {onTick ? <div><button type="button" className="btn-secondary whitespace-nowrap px-3 py-1 text-xs" disabled={!left.length} onClick={() => onTick(left)} aria-label={`Everything for ${p.name} is done`}>All done</button></div> : null}
    </li>
  );
}
