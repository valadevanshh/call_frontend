'use client';

import { useQuery } from '@tanstack/react-query';
import { tableBodyClass, tableCellClass, tableEmptyClass, tableHeadClass, tableHeadRowClass, tableRowClass } from '@/components/ui/tableStyles';
import { callingApi, rupees } from '@/lib/callingApi';
import { CallingPage, Card, errorText, Note, Stat, when } from './bits';

export default function WalletView({ slug }: { slug: string }) {
  const { data, isLoading, error } = useQuery({ queryKey: ['calling', slug, 'wallet'], queryFn: () => callingApi.wallet(slug) });
  const balance = data?.balance_paise ?? null;
  return (
    <CallingPage title="Wallet">
      {error ? <Note tone="red">{errorText(error)}</Note> : null}
      {data && balance === null ? <Note tone="amber">This project has no calling wallet yet. Ask a super admin to create one.</Note> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Balance" value={balance === null ? '–' : rupees(balance)} />
        <Stat label="Needed to finish running campaigns" value={rupees(data?.needed_paise)} />
        <Stat label="Calls stop at" value="₹100" />
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[560px] table-fixed border-collapse text-left">
          <thead><tr className={tableHeadRowClass}>{['When', 'What', 'Who', 'Amount'].map((h) => <th key={h} className={`${tableHeadClass} ${h === 'Amount' ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
          <tbody className={tableBodyClass}>
            {data?.history.map((h, i) => (
              <tr key={i} className={tableRowClass}>
                <td className={tableCellClass}>{when(h.at)}</td>
                <td className={tableCellClass} title={h.title}><span className="font-medium text-gray-900">{h.title}</span>{h.kind === 'campaign' ? <span className="block text-gray-500">Calls so far</span> : null}</td>
                <td className={tableCellClass}>{h.who ?? 'Keya'}</td>
                <td className={`${tableCellClass} text-right tabular-nums ${h.amount_paise > 0 ? 'text-emerald-700' : ''}`}>{h.amount_paise > 0 ? '+' : '−'}{rupees(Math.abs(h.amount_paise))}</td>
              </tr>
            ))}
            {!data?.history.length ? <tr><td colSpan={4} className={tableEmptyClass}>{isLoading ? 'Loading…' : 'Nothing yet.'}</td></tr> : null}
          </tbody>
        </table>
      </Card>
    </CallingPage>
  );
}
