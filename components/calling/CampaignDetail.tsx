'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ConfirmDialog from '@/components/ConfirmDialog';
import { SegmentedToggle } from '@/components/ui/SegmentedToggle';
import { desktopTableClass, mobileListInsetClass, tableBodyClass, tableCellClass, tableEmptyClass, tableHeadClass, tableHeadHindiClass, tableHeadRowClass, tableRowInteractiveClass } from '@/components/ui/tableStyles';
import { useProjectModulePermission } from '@/hooks/useProjectModulePermission';
import { tableColumnResizeHandleClass, useResizableTableColumns } from '@/hooks/useResizableTableColumns';
import { answerText, callingApi, rupees, type Campaign, type CampaignPage, type CampaignPerson, type CallField, type PeopleGroup } from '@/lib/callingApi';
import { callingTimes, dayWords, CallingPage, Card, hindiLang, LoadError, MainButton, Note, PERSON_STATE, personState, pickClass, Pill, Problem, STATUS } from './bits';
import { typeWords } from './CampaignsView';
import { stopListening } from './listening';
import { ListenButton, useIsListening } from './LiveListen';
import PersonDialog from './PersonDialog';
import { useSend } from './useSend';

const SIZES = [10, 25, 50];

/** One column for each question of the campaign, so the table always fits what was asked. */
function Results({ slug, campaign }: { slug: string; campaign: Campaign }) {
  const [size, setSize] = useState(10);
  const [offset, setOffset] = useState(0);
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<PeopleGroup | ''>('');
  const [open, setOpen] = useState<CampaignPerson | null>(null);
  useEffect(() => {
    const t = setTimeout(() => { setSearch(typed); setOffset(0); }, 300);
    return () => clearTimeout(t);
  }, [typed]);
  const fields: CallField[] = campaign.fields;
  const weights = [1.5, 1.5, ...fields.map((f) => (f.type === 'yes_no' || f.type === 'one' ? 1 : 1.25))];
  const sum = weights.reduce((a, b) => a + b, 0);
  const { tableRef, columnWidths, startColumnResize } = useResizableTableColumns(weights.map((w) => (w / sum) * 100));
  const listening = useIsListening();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['calling', slug, 'people', campaign.id, size, offset, search, group],
    queryFn: () => callingApi.people(slug, campaign.id, { limit: size, offset, search, group }),
    placeholderData: (old) => old, refetchInterval: listening || campaign.status === 'running' || campaign.status === 'approved' ? 10_000 : false,
  });
  const total = data?.total ?? 0;
  useEffect(() => stopListening, []); // left the page
  const heads = ['Person', 'Status', ...fields.map((f) => f.label)];
  return (
    <div className="space-y-3">
      {error && !data ? <LoadError error={error} onRetry={() => void refetch()} /> : null}
      {error && !data ? null : <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-3">
          <select className={pickClass} aria-label="Status" value={group} onChange={(e) => { setGroup(e.target.value as PeopleGroup | ''); setOffset(0); }}>
            <option value="">All ({campaign.people})</option>
            {Object.entries(PERSON_STATE).map(([id, [label]]) => <option key={id} value={id}>{label} ({data?.groups[id as PeopleGroup] ?? 0})</option>)}
          </select>
          <input className={`${pickClass} w-full sm:w-48`} placeholder="Search a name" aria-label="Search a name" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>
        <div className={mobileListInsetClass}>
          {data?.people.map((p) => {
            const [label, tone] = personState(p.state);
            return (
              <div key={p.id} className="flex w-full flex-col gap-2 px-4 py-3.5 text-left hover:bg-sky-50/60">
                <span className="flex items-start justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <button type="button" lang={hindiLang(p.name)} className="truncate text-left text-sm font-semibold text-slate-900 hover:text-[#0086d0]" onClick={() => setOpen(p)}>{p.name}</button>
                    {p.state === 'on_call' ? <ListenButton slug={slug} campaignId={campaign.id} personId={p.id} name={p.name} onOpen={() => setOpen(p)} /> : null}
                  </span>
                  <Pill tone={tone}>{label}</Pill>
                </span>
                {fields.length ? (
                  <button type="button" className="grid w-full gap-1 text-left" onClick={() => setOpen(p)} aria-label={`Open answers for ${p.name}`}>
                    {fields.map((f) => {
                      const a = p.answers[f.key ?? ''];
                      const text = answerText(a);
                      return (
                        <span key={f.key} className="flex items-baseline justify-between gap-3 text-sm">
                          <span lang={hindiLang(f.label)} className="min-w-0 text-slate-500">{f.label}</span>
                          <span lang={hindiLang(text)} className={`shrink-0 text-right ${a?.status === 'unsure' ? 'text-amber-700' : 'text-slate-800'}`}>{text || '–'}</span>
                        </span>
                      );
                    })}
                  </button>
                ) : (
                  <button type="button" className="text-left text-sm text-slate-500" onClick={() => setOpen(p)}>Open details</button>
                )}
              </div>
            );
          })}
          {!data?.people.length ? <p className={tableEmptyClass}>{isLoading ? 'Loading…' : error ? 'People could not be loaded.' : 'Nobody found.'}</p> : null}
        </div>
        <div className={`${desktopTableClass} overflow-x-auto`}>
          <table ref={tableRef} className="w-full table-fixed border-collapse text-left" style={{ minWidth: heads.length * 112 }}>
            <colgroup>{heads.map((h, i) => <col key={h} style={{ width: `${columnWidths[i] ?? 10}%` }} />)}</colgroup>
            <thead><tr className={tableHeadRowClass}>{heads.map((h, i) => (
              <th key={h} className={hindiLang(h) ? tableHeadHindiClass : tableHeadClass} title={h}><span lang={hindiLang(h)} className="block whitespace-normal break-words leading-snug">{h}</span>{i < heads.length - 1 ? <span role="presentation" className={tableColumnResizeHandleClass} onMouseDown={(e) => startColumnResize(i, e)} /> : null}</th>
            ))}</tr></thead>
            <tbody className={tableBodyClass}>
              {data?.people.map((p) => {
                const [label, tone] = personState(p.state);
                return (
                  <tr key={p.id} className={tableRowInteractiveClass} tabIndex={0} role="button" aria-label={`Open ${p.name}`} onClick={() => setOpen(p)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen(p))}>
                    <td className={`${tableCellClass} font-semibold text-slate-900`} title={p.name}>
                      {p.state === 'on_call' ? <span className="flex items-center gap-2"><button type="button" lang={hindiLang(p.name)} className="truncate text-left hover:text-[#0086d0]" onClick={(e) => { e.stopPropagation(); setOpen(p); }}>{p.name}</button><ListenButton slug={slug} campaignId={campaign.id} personId={p.id} name={p.name} onOpen={() => setOpen(p)} /></span> : <button type="button" lang={hindiLang(p.name)} className="block max-w-full truncate text-left hover:text-[#0086d0]" onClick={(e) => { e.stopPropagation(); setOpen(p); }}>{p.name}</button>}
                    </td>
                    <td className={tableCellClass}><Pill tone={tone}>{label}</Pill></td>
                    {fields.map((f) => {
                      const a = p.answers[f.key ?? ''];
                      const text = answerText(a);
                      return <td key={f.key} lang={hindiLang(text)} title={text} className={`${tableCellClass} ${a?.status === 'unsure' ? 'text-amber-700' : ''}`}>{text || '–'}</td>;
                    })}
                  </tr>
                );
              })}
              {!data?.people.length ? <tr><td colSpan={heads.length} className={tableEmptyClass}>{isLoading ? 'Loading…' : error ? 'People could not be loaded.' : 'Nobody found.'}</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <span>Showing {total ? offset + 1 : 0}–{Math.min(offset + size, total)} of {total}</span>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5">Rows <select className={`${pickClass} py-1`} value={size} onChange={(e) => { setSize(Number(e.target.value)); setOffset(0); }}>{SIZES.map((n) => <option key={n}>{n}</option>)}</select></label>
            <button type="button" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - size))} className="btn-secondary px-3 py-1 text-xs">Previous</button>
            <button type="button" disabled={offset + size >= total} onClick={() => setOffset(offset + size)} className="btn-secondary px-3 py-1 text-xs">Next</button>
          </div>
        </div>
        {open ? <PersonDialog key={open.id} slug={slug} campaign={campaign} person={open} onClose={() => { stopListening(); setOpen(null); }} /> : null}
      </Card>}
    </div>
  );
}

export function Setup({ campaign: c }: { campaign: Campaign }) {
  return (
    <Card className="grid gap-6 p-4 text-sm lg:grid-cols-2">
      <div><h2 className="mb-1 font-semibold text-slate-900">What Keya knows and says</h2><p lang={hindiLang(c.prompt)} className="whitespace-pre-wrap text-slate-700">{c.prompt || 'Nothing written yet.'}</p></div>
      <div className="space-y-4">
        <div>
          <h2 className="mb-2 font-semibold text-slate-900">Questions</h2>
          <ol className="list-decimal space-y-2 pl-5">
            {c.fields.map((f) => (
              <li key={f.key}>
                <span lang={hindiLang(f.label)} className="font-medium text-slate-900">{f.label}</span>
                {f.required ? null : <span className="text-slate-500"> (optional)</span>}
                <span className="mt-0.5 block text-slate-500">{typeWords(f)}</span>
              </li>
            ))}
          </ol>
        </div>
        <dl className="grid grid-cols-1 gap-y-2 sm:grid-cols-[7.5rem_1fr] sm:gap-x-3 sm:gap-y-1.5">
          <dt className="text-slate-500">Agent</dt><dd className="break-words">{c.agent_label ?? '–'}</dd>
          <dt className="text-slate-500">Calling times</dt><dd className="break-words">{callingTimes(c.rules.hours)}, {dayWords(c.rules.days)}</dd>
          <dt className="text-slate-500">Tries</dt><dd>{c.rules.tries_per_day} a day, stop after {c.rules.stop_after_tries}</dd>
          <dt className="text-slate-500">Longest call</dt><dd>{c.rules.longest_call_minutes} minutes</dd>
          <dt className="text-slate-500">Team phones</dt><dd className="break-words">{c.transfer.filter((t) => t.name || t.phone).map((t) => t.name || t.phone).join(', ') || 'None: makes a to-do item'}</dd>
        </dl>
      </div>
    </Card>
  );
}

export default function CampaignDetail({ slug, page, onBack }: { slug: string; page: CampaignPage; onBack: () => void }) {
  const queries = useQueryClient();
  const canWrite = useProjectModulePermission(slug, 'calling', 'write');
  const [tab, setTab] = useState<'results' | 'setup'>(page.campaign.people > page.campaign.waiting || page.campaign.spent_paise ? 'results' : 'setup');
  const [asking, setAsking] = useState(false);
  const [starting, setStarting] = useState(false);
  const c = page.campaign;
  const act = useSend({
    mutationFn: (action: 'pause' | 'resume' | 'reopen') => callingApi.act(slug, c.id, action),
    onSuccess: (fresh) => { queries.setQueryData(['calling', slug, 'campaign', c.id], fresh); void queries.invalidateQueries({ queryKey: ['calling', slug] }); },
  });
  const excel = useSend({ mutationFn: () => callingApi.excel(slug, c.id, c.name) });
  const left = c.waiting + c.on_call;
  const balance = page.balance_paise ?? 0;
  const live = ['approved', 'running'].includes(c.status);
  const short = (live || c.status === 'paused') && balance <= c.needed_paise;
  return (
    <CallingPage title={c.name} back={{ label: 'Campaigns', go: onBack }}
      actions={<>
        {canWrite && live ? <button type="button" className="btn-secondary" disabled={act.isPending} onClick={() => act.mutate('pause')}>Pause</button> : null}
        {canWrite && c.status === 'paused' ? <button type="button" className="btn-secondary" disabled={act.isPending} onClick={() => (page.can_approve ? setStarting(true) : act.mutate('resume'))}>{page.can_approve ? 'Resume calls' : 'Ask to resume'}</button> : null}
        {canWrite && ['waiting_approval', 'approved', 'paused'].includes(c.status) ? <button type="button" className="btn-secondary" disabled={act.isPending} onClick={() => setAsking(true)}>Edit</button> : null}
        {page.can_download ? <MainButton disabled={excel.isPending || (c.people === c.waiting && !c.spent_paise)} onClick={() => excel.mutate()}>{excel.isPending ? 'Making it…' : 'Download Excel'}</MainButton> : null}
      </>}>
      <Problem of={[act, excel]} all />
      {c.status_note && c.status !== 'waiting_approval' ? <Note tone="amber">{c.status_note}</Note> : null}
      {c.status === 'paused' ? <Note tone="amber">On hold: nobody is called, not even at a time they asked for. A super admin has to approve the restart.</Note> : null}
      {c.restart ? <Note tone="amber">Still on hold. It starts again when a super admin approves.</Note> : null}
      {short ? <Note tone="amber">The wallet covers about {Math.max(0, Math.floor((balance - 10_000) / c.paise_per_person))} of the {left} people left. Ask a super admin to add {rupees(c.needed_paise - balance + 10_000)}.</Note> : null}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <SegmentedToggle aria-label="What to show" value={tab} onChange={setTab} options={[{ value: 'results', label: 'Results' }, { value: 'setup', label: 'Prompt and rules' }]} />
        <span className="flex items-center gap-4 text-sm text-slate-500">
          {c.spent_paise ? <span>Spent <b className="font-semibold tabular-nums text-slate-900">{rupees(c.spent_paise)}</b></span> : null}
          <Pill tone={STATUS[c.status][1]}>{STATUS[c.status][0]}</Pill>
        </span>
      </div>
      {tab === 'results' ? <Results key={c.fields.length} slug={slug} campaign={c} /> : <Setup campaign={c} />}
      <ConfirmDialog open={starting} onClose={() => setStarting(false)} onConfirm={() => act.mutate('resume')} danger={false} title="Start the calls again?" confirmLabel="Resume calls"
        message={`As a super admin you approve this yourself. Keya starts calling the ${c.waiting} ${c.waiting === 1 ? 'person' : 'people'} left at the next calling hour.`} />
      <ConfirmDialog open={asking} onClose={() => setAsking(false)} onConfirm={() => act.mutate('reopen')} danger={false} title="Change this campaign?" confirmLabel="Take back to draft"
        message="Calling stops and the campaign becomes a draft again. After your change, a super admin has to approve it once more." />
    </CallingPage>
  );
}
