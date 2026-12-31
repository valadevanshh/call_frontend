'use client';

import type { Campaign } from '@/lib/callingApi';

/** The departments the business templates are grouped by. Super Admins can also type their own. */
export const STANDARD_DEPARTMENTS = ['Sales', 'Finance', 'Support', 'HR', 'Operations'];

export const departmentOf = (c: Pick<Campaign, 'department'>) => (c.department ?? '').trim();

/** Standard departments first (only those in use), then any custom ones A to Z, then "Other" for templates without one. */
export function departmentsIn(items: Pick<Campaign, 'department'>[]): string[] {
  const used = new Set(items.map(departmentOf));
  const standard = STANDARD_DEPARTMENTS.filter((d) => used.has(d));
  const custom = [...used].filter((d) => d && !STANDARD_DEPARTMENTS.includes(d)).sort((a, b) => a.localeCompare(b));
  return [...standard, ...custom, ...(used.has('') ? ['Other'] : [])];
}

export const inDepartment = (c: Pick<Campaign, 'department'>, department: string) =>
  department === 'All' || (departmentOf(c) || 'Other') === department;

const TONES: Record<string, string> = {
  Sales: 'bg-blue-50 text-blue-700',
  Finance: 'bg-emerald-50 text-emerald-700',
  Support: 'bg-amber-50 text-amber-800',
  HR: 'bg-violet-50 text-violet-700',
  Operations: 'bg-cyan-50 text-cyan-800',
};

export function DepartmentBadge({ department }: { department?: string | null }) {
  const name = (department ?? '').trim();
  if (!name) return null;
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONES[name] ?? 'bg-slate-100 text-slate-700'}`}>{name}</span>;
}

export function DepartmentPills({ items, value, onChange, label }: {
  items: Pick<Campaign, 'department'>[]; value: string; onChange: (d: string) => void; label: string;
}) {
  const departments = departmentsIn(items);
  if (departments.length < 2 && !departments.some((d) => d !== 'Other')) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {['All', ...departments].map((d) => {
        const count = d === 'All' ? items.length : items.filter((c) => inDepartment(c, d)).length;
        const on = d === value;
        return (
          <button key={d} type="button" aria-pressed={on} onClick={() => onChange(d)}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${on ? 'border-[#009ef7] bg-[#009ef7] text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-[#009ef7] hover:text-[#0086d0]'}`}>
            {d} <span className={on ? 'text-white/80' : 'text-slate-500'}>{count}</span>
          </button>
        );
      })}
    </div>
  );
}
