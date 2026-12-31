'use client';

import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import type { CallField, FieldType } from '@/lib/callingApi';
import { FieldError, hindiLang, inputClass, pickClass } from './bits';

const TYPES: [FieldType, string][] = [
  ['text', 'Text'], ['yes_no', 'Yes or no'], ['one', 'Choose one'], ['many', 'Choose several'], ['date', 'Date'], ['time', 'Time'], ['number', 'Number'],
];

/** The questions Keya must get answered. They also become the Excel columns, in this order. */
export default function FieldsEditor({ fields, onChange, errorAt }: {
  fields: CallField[]; onChange: (next: CallField[]) => void; errorAt?: (field: string) => string | null;
}) {
  const set = (i: number, patch: Partial<CallField>) => onChange(fields.map((f, n) => (n === i ? { ...f, ...patch } : f)));
  const move = (i: number, by: number) => {
    const next = [...fields];
    const [f] = next.splice(i, 1);
    next.splice(i + by, 0, f!);
    onChange(next);
  };
  const icon = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30';
  return (
    <div className="divide-y divide-slate-100">
      {!fields.length ? <p className="px-4 py-6 text-sm text-slate-500">No questions yet. Add at least one compulsory question so Keya knows what to find out.</p> : null}
      {fields.map((f, i) => (
        // The index is the identity here: a new question has no key yet and its name changes while typing.
        <div key={i} className="space-y-2 p-3">
          <div className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-xs text-slate-500">{i + 1}.</span>
            <input lang={hindiLang(f.label)} className={inputClass} value={f.label} placeholder="What should Keya find out?" aria-label={`Question ${i + 1}`} onChange={(e) => set(i, { label: e.target.value })} />
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-7">
            <select className={pickClass} value={f.type} aria-label={`Kind of answer ${i + 1}`}
              onChange={(e) => set(i, { type: e.target.value as FieldType, options: ['one', 'many'].includes(e.target.value) ? f.options ?? [] : undefined })}>
              {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-700">
              <input type="checkbox" checked={Boolean(f.required)} onChange={(e) => set(i, { required: e.target.checked })} /> Compulsory
            </label>
            <span className="ml-auto flex">
              <button type="button" className={icon} disabled={i === 0} aria-label={`Move question ${i + 1} up`} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></button>
              <button type="button" className={icon} disabled={i === fields.length - 1} aria-label={`Move question ${i + 1} down`} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></button>
              <button type="button" className={`${icon} text-red-500 hover:bg-red-50`} aria-label={`Remove question ${i + 1}`} onClick={() => onChange(fields.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></button>
            </span>
          </div>
          {f.type === 'one' || f.type === 'many' ? (
            <div className="pl-7">
              <input className={inputClass} value={(f.options ?? []).join(', ')} placeholder="Choices, separated by commas" aria-label={`Choices for question ${i + 1}`}
                onChange={(e) => set(i, { options: e.target.value.split(',').map((o, n, all) => (n < all.length - 1 ? o.trim() : o.trimStart())) })} />
            </div>
          ) : null}
          {errorAt?.(`fields.${i}`) ? <div className="pl-7"><FieldError>{errorAt(`fields.${i}`)}</FieldError></div> : null}
        </div>
      ))}
      <div className="p-3">
        <button type="button" className="btn-secondary" onClick={() => onChange([...fields, { label: '', type: 'text', required: true }])}>Add a question</button>
        <FieldError>{errorAt?.('fields')}</FieldError>
      </div>
    </div>
  );
}
