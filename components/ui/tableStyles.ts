/** Shared data-table styles — match Petty Cash list tables. */

export const tableShellClass =
  'overflow-hidden bg-white';

export const tableToolbarClass =
  'border-b border-gray-100 bg-gray-50/50 p-3 sm:p-4';

export const tableClass =
  'w-full table-fixed border-collapse text-left';

export const tableHeadRowClass =
  'border-b border-gray-100 bg-gray-50/80';

export const tableHeadClass =
  'relative px-2 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500 first:pl-4 last:pr-4';

export const tableBodyClass =
  'divide-y divide-gray-100';

export const tableCellClass =
  'max-w-0 truncate px-2 py-2.5 text-xs text-gray-700 first:pl-4 last:pr-4';

export const tableRowClass =
  'transition-colors hover:bg-sky-50/60';

export const tableRowInteractiveClass =
  'cursor-pointer transition-colors hover:bg-sky-50/60';

export const tableEmptyClass =
  'px-6 py-14 text-center text-gray-500';

export { tableColumnResizeHandleClass } from '@/hooks/useResizableTableColumns';
