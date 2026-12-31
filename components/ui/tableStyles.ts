/** Shared data-table styles for calling, contacts, and workspace lists. */

export const tableShellClass =
  'overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm';

export const mobileListClass =
  'divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:hidden';

/** Same stacked list, for use inside an existing card. */
export const mobileListInsetClass =
  'divide-y divide-slate-100 lg:hidden';

export const desktopTableClass =
  'hidden lg:block';

export const tableToolbarClass =
  'border-b border-slate-100 bg-slate-50/70 p-3 sm:p-4';

export const tableClass =
  'w-full table-fixed border-collapse text-left';

export const tableHeadRowClass =
  'border-b border-slate-100 bg-slate-50';

export const tableHeadClass =
  'relative px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 first:pl-4 last:pr-4';

/** Hindi column titles should keep their own case and spacing. */
export const tableHeadHindiClass =
  'relative px-3 py-2.5 text-xs font-semibold normal-case tracking-normal text-slate-600 first:pl-4 last:pr-4';

export const tableBodyClass =
  'divide-y divide-slate-100';

export const tableCellClass =
  'max-w-0 truncate px-3 py-3 text-sm text-slate-700 first:pl-4 last:pr-4';

/** Action cells must not truncate, or icon buttons get clipped. */
export const tableActionCellClass =
  'px-3 py-3 text-right text-sm text-slate-700 first:pl-4 last:pr-4';

export const tableRowClass =
  'transition-colors hover:bg-sky-50/60';

export const tableRowInteractiveClass =
  'cursor-pointer transition-colors hover:bg-sky-50/60 focus-visible:bg-sky-50';

export const tableEmptyClass =
  'px-6 py-14 text-center text-sm text-slate-500';

export { tableColumnResizeHandleClass } from '@/hooks/useResizableTableColumns';
