'use client';

import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { tableBodyClass, tableCellClass, tableEmptyClass, tableHeadClass, tableHeadRowClass, tableRowClass, tableRowInteractiveClass } from '@/components/ui/tableStyles';
import { callingApi, LOGS_PAGE, type CallLog, type LogState } from '@/lib/callingApi';
import { CallingPage, Card, errorText, Note, NOT_TALKED, pickClass, Pill, when, type Tone } from './bits';
import CallWindow, { type Opened } from './CallWindow';

const STATES: [LogState, string, Tone][] = [['live', 'Live', 'sky'], ['queued', 'Queued', 'gray'], ['success', 'Success', 'green'], ['failed', 'Failed', 'red']];

const TALKED: Record<string, string> = {
  talked: 'Talked', call_back: 'Asked to be called later', wants_person: 'Wants someone from the team', refused: 'Does not want to be called',
  declined: 'Not taking part', wrong_person: 'Wrong number',
};
const OURS: Record<string, string> = { 'brain failed': "Keya's voice stopped", 'service stopped': 'Our service stopped during the call' };

/** In plain words, and below it what the phone network or our service reported. "Normal Hangup" explains nothing. */
function why(c: CallLog): [string, string] {
  if (!c.result && !c.error) return ['', ''];
  const words = NOT_TALKED[c.result ?? ''] ?? TALKED[c.result ?? ''] ?? (c.state === 'failed' ? 'Not reached' : '');
  const error = c.error && !/^normal hangup$/i.test(c.error) ? c.error : '';
  return [words, [c.result === 'our_fault' ? OURS[c.ended_by ?? ''] : '', error].filter(Boolean).join(': ')];
}

/** Every call of this project: who, for which campaign, when, and why it failed. The cost is with each campaign, on purpose. */
export default function LogsView({ slug }: { slug: string }) {
  const [state, setState] = useState<LogState | ''>('');
  const [campaign, setCampaign] = useState('');
  const [offset, setOffset] = useState(0);
  const [opened, setOpened] = useState<Opened | null>(null);
  const { data, error, isLoading } = useQuery({
    queryKey: ['calling', slug, 'logs', state, campaign, offset], queryFn: () => callingApi.logs(slug, state, campaign, offset), placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.counts.live ? 3_000 : 10_000),
  });
  const counts = data?.counts;
  const all = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;
  const total = state ? counts?.[state] ?? 0 : all;
  return (
    <CallingPage title="Logs" actions={
      <select className={`${pickClass} w-72 max-w-full`} aria-label="Campaign" value={campaign} onChange={(e) => { setCampaign(e.target.value); setOffset(0); }}>
        <option value="">All campaigns ({data?.campaigns.reduce((n, c) => n + c.calls, 0) ?? 0})</option>
        {data?.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.calls})</option>)}
      </select>}>
      {error ? <Note tone="red">{errorText(error)}</Note> : null}
      <Card>
        <div className="flex flex-wrap gap-1 border-b border-gray-100 p-3" role="group" aria-label="Which calls">
          {([['', 'All'], ...STATES] as [LogState | '', string][]).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={state === key} onClick={() => { setState(key); setOffset(0); }}
              className={`px-3 py-1.5 text-sm font-medium ${state === key ? 'bg-sky-50 text-[#0086d0] ring-1 ring-[#009ef7]/30' : 'text-gray-600 hover:bg-gray-50'}`}>
              {label} <span className="ml-1 tabular-nums text-gray-500">{key ? counts?.[key] ?? 0 : all}</span>
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] table-fixed border-collapse text-left">
            <colgroup><col className="w-[24%]" /><col className="w-[22%]" /><col className="w-[130px]" /><col className="w-[110px]" /><col /></colgroup>
            <thead><tr className={tableHeadRowClass}>{['Person', 'Campaign', 'Time', 'Status', 'Reason'].map((h) => <th key={h} className={tableHeadClass}>{h}</th>)}</tr></thead>
            <tbody className={tableBodyClass}>
              {data?.calls.map((c) => {
                const [, label, tone] = c.ended ? [null, 'Call ended', 'amber' as const] : STATES.find(([s]) => s === c.state)!;
                const [reason, detail] = why(c);
                const name = c.name || c.phone || '–';
                const open = c.person_id ? () => setOpened({ campaignId: c.campaign_id, personId: c.person_id!, name }) : undefined;
                return (
                  <tr key={c.id} className={open ? tableRowInteractiveClass : tableRowClass} onClick={open}>
                    <td className={tableCellClass}>
                      {open ? <button type="button" className="block max-w-full truncate text-left text-sm font-medium text-gray-900 hover:text-[#0086d0] hover:underline">{name}</button>
                        : <span className="block truncate text-sm font-medium text-gray-900">{name}</span>}
                      {c.name && c.phone ? <span className="block tabular-nums text-gray-500">{c.phone}</span> : null}
                    </td>
                    <td className={tableCellClass} title={c.campaign}>{c.campaign}</td>
                    <td className={`${tableCellClass} tabular-nums`}>{c.state === 'live' ? 'Now' : when(c.at) || 'Paused'}</td>
                    <td className={tableCellClass}><Pill tone={tone}>{c.state === 'live' && !c.ended ? <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current align-middle" aria-hidden /> : null}{label}</Pill></td>
                    <td className={`${tableCellClass} whitespace-normal break-words`}>
                      {reason ? <span className={`block text-sm ${c.state === 'failed' ? 'text-gray-900' : 'text-gray-600'}`}>{reason}</span> : null}
                      {detail ? <span className="block text-gray-500">{detail}</span> : null}
                    </td>
                  </tr>
                );
              })}
              {!data?.calls.length ? <tr><td colSpan={5} className={tableEmptyClass}>{isLoading ? 'Loading…' : 'No calls here yet.'}</td></tr> : null}
            </tbody>
          </table>
        </div>
        {total > LOGS_PAGE ? (
          <div className="flex items-center gap-2 border-t border-gray-100 px-4 py-3 text-xs text-gray-500">
            <span className="mr-2">Showing {offset + 1}–{Math.min(offset + LOGS_PAGE, total)} of {total}</span>
            <button type="button" className="btn-secondary px-3 py-1 text-xs" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - LOGS_PAGE))}>Previous</button>
            <button type="button" className="btn-secondary px-3 py-1 text-xs" disabled={offset + LOGS_PAGE >= total} onClick={() => setOffset(offset + LOGS_PAGE)}>Next</button>
          </div>
        ) : null}
      </Card>
      {opened ? <CallWindow key={opened.personId} slug={slug} {...opened} onClose={() => setOpened(null)} /> : null}
    </CallingPage>
  );
}
