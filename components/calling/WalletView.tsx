'use client';

import { useQuery } from '@tanstack/react-query';
import { desktopTableClass, mobileListClass, tableBodyClass, tableCellClass, tableEmptyClass, tableHeadClass, tableHeadRowClass, tableRowClass } from '@/components/ui/tableStyles';
import { callingApi, rupees } from '@/lib/callingApi';
import { CallingPage, Card, hindiLang, LoadError, Note, Stat, when } from './bits';

export default function WalletView({ slug }: { slug: string }) {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['calling', slug, 'wallet'], queryFn: () => callingApi.wallet(slug) });
  const balance = data?.balance_paise ?? null;
  return (
    <CallingPage title="Wallet">
      {error ? <LoadError error={error} onRetry={() => void refetch()} /> : null}
      {error && !data ? null : <>
      {data && balance === null ? <Note tone="amber">This project has no calling wallet yet. Ask a super admin to create one.</Note> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Balance" value={isLoading ? '…' : balance === null ? '–' : rupees(balance)} />
        <Stat label="Needed to finish running campaigns" value={isLoading ? '…' : rupees(data?.needed_paise)} />
        <Stat label="Calls stop at" value="₹100" />
      </div>
      <div className={mobileListClass}>
        {data?.history.map((h, i) => (
          <div key={i} className="flex items-start justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0">
              <p lang={hindiLang(h.title)} className="truncate text-sm font-medium text-slate-900">{h.title}</p>
              {h.kind === 'campaign' ? <p className="text-sm text-slate-500">Calls so far</p> : null}
              <p className="mt-1 text-xs text-slate-500">{when(h.at)} · {h.who ?? 'Keya'}</p>
            </div>
            <p className={`shrink-0 text-sm tabular-nums ${h.amount_paise > 0 ? 'text-emerald-700' : 'text-slate-900'}`}>{h.amount_paise > 0 ? '+' : '−'}{rupees(Math.abs(h.amount_paise))}</p>
          </div>
        ))}
        {!data?.history.length ? <p className={tableEmptyClass}>{isLoading ? 'Loading…' : error ? 'Wallet history could not be loaded.' : 'Nothing yet.'}</p> : null}
      </div>
      <Card className={`${desktopTableClass} overflow-x-auto`}>
        <table className="w-full min-w-[680px] table-fixed border-collapse text-left">
          <thead><tr className={tableHeadRowClass}>{['When', 'What', 'Who', 'Amount'].map((h) => <th key={h} className={`${tableHeadClass} ${h === 'Amount' ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody className={tableBodyClass}>
            {data?.history.map((h, i) => (
              <tr key={i} className={tableRowClass}>
                <td className={tableCellClass}>{when(h.at)}</td>
                <td className={tableCellClass} title={h.title}><span lang={hindiLang(h.title)} className="font-medium text-slate-900">{h.title}</span>{h.kind === 'campaign' ? <span className="block text-slate-500">Calls so far</span> : null}</td>
                <td className={tableCellClass}>{h.who ?? 'Keya'}</td>
                <td className={`${tableCellClass} text-right tabular-nums ${h.amount_paise > 0 ? 'text-emerald-700' : ''}`}>{h.amount_paise > 0 ? '+' : '−'}{rupees(Math.abs(h.amount_paise))}</td>
              </tr>
            ))}
            {!data?.history.length ? <tr><td colSpan={4} className={tableEmptyClass}>{isLoading ? 'Loading…' : error ? 'Wallet history could not be loaded.' : 'Nothing yet.'}</td></tr> : null}
          </tbody>
        </table>
      </Card>
      </>}
    </CallingPage>
  );
}
