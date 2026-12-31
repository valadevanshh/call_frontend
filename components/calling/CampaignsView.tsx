'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { SegmentedToggle } from '@/components/ui/SegmentedToggle';
import {
  desktopTableClass, mobileListClass, tableBodyClass, tableCellClass, tableEmptyClass, tableHeadClass, tableHeadRowClass, tableRowInteractiveClass,
} from '@/components/ui/tableStyles';
import { useProjectModulePermission } from '@/hooks/useProjectModulePermission';
import { projectPath } from '@/lib/app-routes';
import { callingApi, rupees, type Campaign, type CallField } from '@/lib/callingApi';
import { CallingPage, Card, hindiLang, LoadError, MainButton, Pill, Problem, Progress, STATUS } from './bits';
import { useSend } from './useSend';
import { DepartmentBadge, DepartmentPills, inDepartment } from './departments';

export function typeWords(f: CallField): string {
  if (f.options?.length) return f.options.join(', ');
  return { text: 'Text', number: 'Number', date: 'Date', time: 'Time', yes_no: 'Yes or no', one: 'One choice', many: 'Several choices' }[f.type];
}

/** One default campaign. The questions open on hover, and on a click for phones and keyboards. */
export function DefaultCard({ item, action, busy }: { item: Campaign; action?: { label: string; run: () => void }; busy?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="group relative flex flex-col rounded-xl border border-t-[3px] border-slate-200 border-t-[#009ef7] bg-white p-4 shadow-sm hover:z-10"
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      {item.department ? <div className="mb-2"><DepartmentBadge department={item.department} /></div> : null}
      <h3 lang={hindiLang(item.name)} className="break-words text-sm font-semibold text-slate-900">{item.name}</h3>
      {item.description ? <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.description}</p> : null}
      <p className="mt-0.5 text-xs text-slate-500">{item.agent_label ?? 'No agent yet'}</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 text-sm font-medium text-[#0086d0]">
          {item.fields.length} questions <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        </button>
        {action ? <MainButton className="px-3 py-1.5 text-xs" disabled={busy} onClick={action.run} aria-label={`${action.label}: ${item.name}`}>{action.label}</MainButton> : null}
      </div>
      <div className={`${open ? 'block' : 'hidden'} max-sm:mt-3 sm:absolute sm:-left-px sm:-right-px sm:top-full sm:rounded-b-xl sm:border sm:border-t-0 sm:border-slate-200 sm:bg-white sm:p-4 sm:pt-0 sm:shadow-xl sm:group-hover:block`}>
        <h4 className="border-t border-slate-100 pt-3 text-xs font-semibold text-slate-900">What Keya asks</h4>
        <ol className="mt-2 list-decimal space-y-2 pl-4 text-xs">
          {item.fields.map((f) => (
            <li key={f.key ?? f.label}>
              <span lang={hindiLang(f.label)} className="font-medium text-slate-900">{f.label}</span>
              {f.required ? null : <span className="text-slate-500"> (optional)</span>}
              <span className="block text-slate-500">{typeWords(f)}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

type Filter = 'all' | 'running' | 'waiting' | 'draft' | 'finished';
const inFilter: Record<Filter, (c: Campaign) => boolean> = {
  all: () => true,
  running: (c) => ['approved', 'running', 'paused'].includes(c.status),
  waiting: (c) => c.status === 'waiting_approval',
  draft: (c) => c.status === 'draft',
  finished: (c) => ['finished', 'cancelled'].includes(c.status),
};
const FILTERS: [Filter, string][] = [['all', 'All'], ['running', 'Running'], ['waiting', 'Waiting for approval'], ['draft', 'Drafts'], ['finished', 'Finished']];

export default function CampaignsView({ slug, onOpen }: { slug: string; onOpen: (id: string) => void }) {
  const queries = useQueryClient();
  const canWrite = useProjectModulePermission(slug, 'calling', 'write');
  const [filter, setFilter] = useState<Filter>('all');
  const [department, setDepartment] = useState('All');
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['calling', slug], queryFn: () => callingApi.overview(slug), refetchInterval: 15_000,
  });
  const create = useSend({
    mutationFn: (body: { name?: string; copy_of?: string }) => callingApi.create(slug, body),
    onSuccess: ({ campaign }) => {
      void queries.invalidateQueries({ queryKey: ['calling', slug] });
      onOpen(campaign.id);
    },
  });
  const campaigns = useMemo(() => data?.campaigns ?? [], [data]);
  const shown = campaigns.filter(inFilter[filter]);
  return (
    <CallingPage title="Calling campaigns" actions={data ? <>
      <Link href={projectPath(slug, 'communications/calling/todo')} className="rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-white hover:text-[#0086d0]">To-do <b className="font-semibold text-slate-900">{data.tasks}</b></Link>
      <Link href={projectPath(slug, 'communications/calling/wallet')} className="rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-white hover:text-[#0086d0]">Wallet <b className="font-semibold text-slate-900">{data.balance_paise == null ? 'none' : rupees(data.balance_paise)}</b></Link>
    </> : null}>
      <Problem of={[create]} all />
      {error ? (
        <Card className="p-4">
          <LoadError error={error} onRetry={() => void refetch()} />
        </Card>
      ) : null}
      {canWrite && !(error && !data) ? (
        <section aria-labelledby="calling-defaults" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="calling-defaults" className="text-base font-semibold text-slate-900">Default campaigns</h2>
            <button type="button" className="btn-secondary" disabled={create.isPending} onClick={() => create.mutate({ name: 'New campaign' })}>
              {create.isPending && !create.variables?.copy_of ? 'Opening…' : 'Make your own'}
            </button>
          </div>
          <DepartmentPills items={data?.defaults ?? []} value={department} onChange={setDepartment} label="Filter default campaigns by department" />
          <div className="grid grid-cols-1 items-stretch gap-3 max-sm:items-start sm:grid-cols-2 xl:grid-cols-4">
            {(data?.defaults ?? []).filter((d) => inDepartment(d, department)).map((d) => (
              <DefaultCard key={d.id} item={d} busy={create.isPending} action={{ label: create.isPending && create.variables?.copy_of === d.id ? 'Opening…' : 'Use this', run: () => create.mutate({ copy_of: d.id }) }} />
            ))}
          </div>
          {isLoading ? <Card className="p-6 text-sm text-slate-500" role="status">Loading default campaigns…</Card> : null}
          {!isLoading && data && !(data.defaults ?? []).filter((d) => inDepartment(d, department)).length ? (
            <Card className="p-6 text-sm text-slate-500">No default campaigns in this department yet.</Card>
          ) : null}
        </section>
      ) : null}

      {error && !data ? null : <section aria-labelledby="calling-own" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="calling-own" className="text-base font-semibold text-slate-900">Your campaigns</h2>
          <div className="max-w-full">
            <SegmentedToggle aria-label="Which campaigns" value={filter} onChange={setFilter} nowrap
              options={FILTERS.map(([value, label]) => ({ value, label: <span className="whitespace-nowrap">{label}</span> }))} />
          </div>
        </div>
        <div className={mobileListClass}>
          {shown.map((c) => (
            <button key={c.id} type="button" aria-label={`Open ${c.name}`} className="flex w-full flex-col gap-3 px-4 py-3.5 text-left hover:bg-sky-50/60" onClick={() => onOpen(c.id)}>
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span lang={hindiLang(c.name)} className="block truncate text-sm font-semibold text-slate-900">{c.name}</span>
                  <span className="text-sm text-slate-500">{c.agent_label ?? 'No agent yet'}</span>
                </span>
                <Pill tone={STATUS[c.status][1]}>{STATUS[c.status][0]}</Pill>
              </span>
              <span className="flex items-center justify-between gap-3 text-sm">
                <Progress campaign={c} />
                <span className="shrink-0 tabular-nums text-slate-700">{c.spent_paise ? rupees(c.spent_paise) : '–'}</span>
              </span>
            </button>
          ))}
          {!shown.length ? <p className={tableEmptyClass}>{isLoading ? 'Loading…' : error ? 'Campaigns could not be loaded.' : 'No campaigns here yet.'}</p> : null}
        </div>
        <Card className={`${desktopTableClass} overflow-x-auto`}>
          <table className="w-full min-w-[720px] table-fixed border-collapse text-left">
            <thead><tr className={tableHeadRowClass}>
              {[['Campaign', '32%'], ['Status', '20%'], ['Finished', '34%'], ['Spent', '14%']].map(([h, w]) => (
                <th key={h} style={{ width: w }} className={`${tableHeadClass} ${h === 'Spent' ? 'text-right' : ''}`}>{h}</th>
              ))}
            </tr></thead>
            <tbody className={tableBodyClass}>
              {shown.map((c) => (
                <tr key={c.id} className={tableRowInteractiveClass} tabIndex={0} role="button" aria-label={`Open ${c.name}`} onClick={() => onOpen(c.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen(c.id))}>
                  <td className={tableCellClass}><span lang={hindiLang(c.name)} className="block truncate text-sm font-semibold text-slate-900">{c.name}</span><span className="text-slate-500">{c.agent_label ?? 'No agent yet'}</span></td>
                  <td className={tableCellClass}><Pill tone={STATUS[c.status][1]}>{STATUS[c.status][0]}</Pill></td>
                  <td className={tableCellClass}><Progress campaign={c} /></td>
                  <td className={`${tableCellClass} text-right tabular-nums`}>{c.spent_paise ? rupees(c.spent_paise) : '–'}</td>
                </tr>
              ))}
              {!shown.length ? <tr><td colSpan={4} className={tableEmptyClass}>{isLoading ? 'Loading…' : error ? 'Campaigns could not be loaded.' : 'No campaigns here yet.'}</td></tr> : null}
            </tbody>
          </table>
        </Card>
      </section>}
    </CallingPage>
  );
}
