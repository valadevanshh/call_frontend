'use client';

import { useCallback, useRef, useState } from 'react';

export function useResizableTableColumns(initialWidths: number[]) {
  const tableRef = useRef<HTMLTableElement | null>(null);
  const [columnWidths, setColumnWidths] = useState<number[]>(initialWidths);

  const startColumnResize = useCallback(
    (index: number, e: React.MouseEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const tableWidth = tableRef.current?.getBoundingClientRect().width || 800;
      const startWidths = [...columnWidths];

      const onMove = (ev: MouseEvent) => {
        const deltaPct = ((ev.clientX - startX) / tableWidth) * 100;
        const next = [...startWidths];
        const minPct = 6;
        const a = Math.max(minPct, (startWidths[index] ?? 10) + deltaPct);
        const diff = a - (startWidths[index] ?? 10);
        if (index + 1 < next.length) {
          const b = Math.max(minPct, (startWidths[index + 1] ?? 10) - diff);
          next[index] = a;
          next[index + 1] = b;
        } else {
          next[index] = a;
        }
        setColumnWidths(next);
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [columnWidths],
  );

  return { tableRef, columnWidths, startColumnResize };
}

export const tableColumnResizeHandleClass = 'absolute right-0 top-0 h-full w-1.5 cursor-col-resize select-none hover:bg-[#009ef7]/40';
