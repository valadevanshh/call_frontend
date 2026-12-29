'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SegmentedToggle } from '@/components/ui/SegmentedToggle';
import { tableBodyClass, tableCellClass, tableEmptyClass, tableHeadClass, tableHeadRowClass, tableRowClass } from '@/components/ui/tableStyles';
import { callingApi, type ListPerson } from '@/lib/callingApi';
import { Card, errorText, FieldError, Pill, pickClass } from './bits';
import { downloadSample, FILE_TYPES, readPeopleFile } from './peopleFile';
import { useSend } from './useSend';

export type Chosen = {
  source_ids: string[];
  rows: { name: string; phone: string; details: Record<string, string> }[];
  call_anyway: string[];
};
type Row = Chosen['rows'][number];
/** What is ticked now, and whether that differs from what is saved. */
export type Pick = { chosen: Chosen; total: number; changed: boolean };

const why = (p: ListPerson): [string, 'gray' | 'amber' | 'red'] => {
  if (p.state === 'no_number') return ['No phone number', 'amber'];
  if (p.state === 'wrong_number') return [`Number looks wrong: ${p.phone}`, 'amber'];
  if (p.state === 'same_number') return [`Same number as ${p.note}`, 'amber'];
  if (p.state === 'asked_not') return [`Asked not to be called, ${p.note}`, 'red'];
  return [p.phones.join(', then '), 'gray'];
};
const canTick = (p: ListPerson) => p.state === 'ready' || p.state === 'asked_not';

type From = 'contact' | 'file';
type FilterKey = 'city' | 'speciality' | 'role' | 'company' | 'status';
const FILTERS: Record<Exclude<From, 'file'>, [FilterKey, string][]> = {
  contact: [['city', 'All cities'], ['company', 'All companies'], ['role', 'All tags/roles']],
};
/** A doctor can have several roles, written "chairperson, speaker". */
const statusWords = (s: string | null | undefined) => {
  const text = (s ?? '').replace(/[_-]+/g, ' ').replace(/^in ?progress$/i, 'in progress').trim();
  return text && text[0]!.toUpperCase() + text.slice(1).toLowerCase();
};
const values = (p: ListPerson, key: FilterKey) =>
  (key === 'role' ? (p.role ?? '').split(',') : [key === 'status' ? statusWords(p.status) : p[key] ?? '']).map((v) => v.trim()).filter(Boolean);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export default function PeopleStep({ slug, campaignId, onPick }: { slug: string; campaignId: string; onPick: (pick: Pick) => void }) {
  const [from, setFrom] = useState<From>('contact');
  const [filters, setFilters] = useState<Partial<Record<FilterKey, string>>>({});
  const [search, setSearch] = useState('');
  const [ticked, setTicked] = useState<Set<string> | null>(null);
  const [file, setFile] = useState<{ people: ListPerson[]; ticked: Set<number>; name: string } | null>(null);
  const [changed, setChanged] = useState(false);
  const change = (go: () => void) => { setChanged(true); go(); };
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const { data, isLoading, error } = useQuery({ queryKey: ['calling', slug, 'people-options'], queryFn: () => callingApi.peopleOptions(slug) });

  const saved = useQuery({ queryKey: ['calling', slug, 'chosen', campaignId], queryFn: () => callingApi.chosen(slug, campaignId), staleTime: 0, gcTime: 0 });
  const people = useMemo(() => data?.people ?? [], [data]);
  // Coming back to this step shows the list as it was saved, people from a file included.
  const loaded = useRef(false);
  useEffect(() => {
    if (!saved.data || loaded.current) return;
    loaded.current = true;
    const old = saved.data.people;
    setTicked(new Set(old.filter((p) => p.source_id).map((p) => p.source_id!)));
    const rows = old.filter((p) => !p.source_id);
    if (rows.length) {
      setFile({
        name: 'Uploaded earlier', ticked: new Set(rows.map((_, i) => i)),
        people: rows.map((p) => ({ ...p, source: 'excel', phone: p.phones.join(', '), city: p.details.City ?? null, role: p.details.Role ?? null, speciality: null, company: null, state: 'ready', note: '' })),
      });
    }
  }, [saved.data]);
  // Nobody new is ticked beforehand: ringing people must be a choice, not something one forgets to undo.
  const chosen = useMemo(() => ticked ?? new Set<string>(), [ticked]);
  const here = useMemo(() => people.filter((p) => p.source === from), [people, from]);
  const offered = useMemo(() => (from === 'file' ? [] : FILTERS[from]).map(([key, all]) => {
    // "Mumbai" and "mumbai" are one city.
    const found = new Map(here.flatMap((p) => values(p, key)).map((v) => [v.toLowerCase(), v]));
    return { key, all, options: [...found.values()].sort((a, b) => a.localeCompare(b)) };
  }), [here, from]);
  const shown = here.filter((p) =>
    offered.every(({ key }) => !filters[key] || values(p, key).some((v) => same(v, filters[key]!))) &&
    (!search || `${p.name} ${p.company ?? ''}`.toLowerCase().includes(search.toLowerCase())));
  const ready = shown.filter((p) => p.state === 'ready');
  const allTicked = ready.length > 0 && ready.every((p) => chosen.has(p.source_id!));

  const upload = useSend({
    mutationFn: async (f: File) => {
      const { people: checked } = await callingApi.checkRows(slug, await readPeopleFile(f));
      // Whoever cannot be called comes first, so nobody has to search for them.
      return { people: [...checked.filter((p) => p.state !== 'ready'), ...checked.filter((p) => p.state === 'ready')], name: f.name };
    },
    onSuccess: (r) => change(() => setFile({ ...r, ticked: new Set(r.people.flatMap((p, i) => (p.state === 'ready' ? [i] : []))) })),
  });

  useEffect(() => {
    if (!data || !loaded.current) return;
    const fromProject = people.filter((p) => p.source_id && chosen.has(p.source_id));
    const fromFile = (file?.people ?? []).filter((_, i) => file!.ticked.has(i));
    onPick({
      total: fromProject.length + fromFile.length, changed,
      chosen: {
        source_ids: fromProject.map((p) => p.source_id!),
        rows: fromFile.map((p): Row => ({ name: p.name, phone: p.phones.join(', '), details: p.details ?? {} })),
        call_anyway: [...fromProject, ...fromFile].filter((p) => p.state === 'asked_not').map((p) => p.phones[0]!),
      },
    });
  }, [data, people, chosen, file, changed, onPick]);

  const doctors = false;
  const columns: [string, string][] = from === 'file'
    ? [['Name', '28%'], ['Also in the file', '38%'], ['Phone', '28%']]
    : [['Name', '26%'], ['Role / Tag', '16%'], ['City', '12%'], ['Status', '13%'], ['Phone', '27%']];
  const about = (p: ListPerson) => Object.values(p.details ?? {}).join(', ');
  const table = (list: ListPerson[], isOn: (p: ListPerson, i: number) => boolean, toggle: (p: ListPerson, i: number) => void, empty: string, all: { can: boolean; on: boolean; some: boolean; toggle: () => void }) => (
    <div className="max-h-[420px] overflow-auto">
      <table className="w-full min-w-[640px] table-fixed border-collapse text-left">
        <thead className="sticky top-0 z-[1]"><tr className={`${tableHeadRowClass} bg-gray-50`}>
          <th style={{ width: '6%' }} className={tableHeadClass}><input type="checkbox" aria-label="Select everyone shown" className="align-middle" disabled={!all.can} checked={all.on} ref={(el) => { if (el) el.indeterminate = !all.on && all.some; }} onChange={all.toggle} /></th>
          {columns.map(([h, w]) => <th key={h} style={{ width: w }} className={tableHeadClass}>{h}</th>)}
        </tr></thead>
        <tbody className={tableBodyClass}>
          {list.map((p, i) => {
            const [text, tone] = why(p);
            return (
              <tr key={p.source_id ?? i} className={canTick(p) ? `${tableRowClass} cursor-pointer hover:bg-gray-50` : tableRowClass} onClick={() => canTick(p) && toggle(p, i)}>
                <td className={tableCellClass}><input type="checkbox" checked={isOn(p, i)} disabled={!canTick(p)} aria-label={`Call ${p.name}`} onClick={(e) => e.stopPropagation()} onChange={() => toggle(p, i)} /></td>
                <td className={tableCellClass} title={p.name}><span className="block truncate text-sm font-medium text-gray-900">{p.name || 'No name'}</span>{p.company || (doctors && p.role) ? <span className="text-gray-500">{p.company || p.role}</span> : null}</td>
                {from === 'file' ? <td className={tableCellClass} title={about(p)}>{about(p) || '–'}</td> : <>
                  <td className={tableCellClass} title={(doctors ? p.speciality : p.role) ?? ''}>{(doctors ? p.speciality : p.role) || '–'}</td>
                  <td className={tableCellClass}>{p.city || '–'}</td>
                  <td className={tableCellClass}>{statusWords(p.status) || '–'}</td>
                </>}
                <td className={tableCellClass} title={text}>{tone !== 'gray' ? <Pill tone={tone}>{text}</Pill>
                  : p.phones.map((n, k) => <span key={n} className={`block truncate tabular-nums ${k ? 'text-gray-500' : ''}`}>{k ? `then ${n}` : n}</span>)}</td>
              </tr>
            );
          })}
          {!list.length ? <tr><td colSpan={columns.length + 1} className={tableEmptyClass}>{empty}</td></tr> : null}
        </tbody>
      </table>
    </div>
  );

  const parts = [['contact', people.filter((p) => p.source === 'contact' && chosen.has(p.source_id!)).length]] as const;
  const fromFile = file?.ticked.size ?? 0;
  const total = parts[0][1] + fromFile;
  const words = [...parts.filter(([, n]) => n).map(([w, n]) => `${n} ${w}${n === 1 ? '' : 's'}`), ...(fromFile ? [`${fromFile} from the file`] : [])];
  const fileReady = (file?.people ?? []).flatMap((p, n) => (p.state === 'ready' ? [n] : []));
  const fileAll = fileReady.length > 0 && fileReady.every((n) => file!.ticked.has(n));
  const problems = (file?.people.length ?? 0) - fileReady.length;
  const take = (f: File | undefined) => { if (f && !upload.isPending) upload.mutate(f); };
  const selectShown = () => {
    const next = new Set(chosen);
    ready.forEach((p) => (allTicked ? next.delete(p.source_id!) : next.add(p.source_id!)));
    change(() => setTicked(next));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedToggle<From> aria-label="Who to call" value={from} onChange={(next) => { setFrom(next); setFilters({}); setSearch(''); }}
          options={[{ value: 'contact', label: 'Contacts' }, { value: 'file', label: 'Upload a list' }]} />
        <p className="text-sm text-gray-600" aria-live="polite">{total ? <><b className="font-semibold text-gray-900">{total} selected</b>{words.length > 1 || fromFile ? `: ${words.join(', ')}` : ''}</> : 'Nobody selected yet'}</p>
      </div>
      {from !== 'file' && here.length ? (
        <div className="flex flex-wrap items-center gap-2">
          {offered.filter(({ options }) => options.length > 1).map(({ key, all, options }) => (
            <select key={key} className={`${pickClass} max-w-[220px]`} aria-label={all} value={filters[key] ?? ''} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>
              <option value="">{all}</option>{options.map((o) => <option key={o}>{o}</option>)}
            </select>
          ))}
          <input type="search" className={`${pickClass} w-48`} placeholder="Search a name" aria-label="Search a name" value={search} onChange={(e) => setSearch(e.target.value)} />
          {Object.values(filters).some(Boolean) || search ? <button type="button" className="px-1 text-sm text-[#0086d0]" onClick={() => { setFilters({}); setSearch(''); }}>Clear</button> : null}
        </div>
      ) : null}
      {from === 'file' ? (
        <>
          <input ref={input} type="file" accept={FILE_TYPES} className="hidden" aria-label="List of people" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
          {!file ? (
            <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}
              className={`flex flex-col items-center gap-3 border border-dashed px-4 py-12 text-center text-sm ${over ? 'border-[#009ef7] bg-sky-50' : 'border-gray-300 bg-white'}`}>
              <p className="font-medium text-gray-900">{upload.isPending ? 'Reading the file…' : 'Drop an Excel or CSV file here'}</p>
              <p className="text-gray-500">It needs a Name and a Phone column</p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <button type="button" className="btn-secondary" disabled={upload.isPending} onClick={() => input.current?.click()}>Choose a file</button>
                <button type="button" className="text-[#0086d0]" onClick={() => void downloadSample()}>Download a sample</button>
              </div>
              {upload.error ? <FieldError>{errorText(upload.error)}</FieldError> : null}
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <span className="min-w-0 max-w-full truncate font-medium text-gray-900" title={file.name}>{file.name}</span>
                <span className="text-gray-500">{file.people.length} {file.people.length === 1 ? 'person' : 'people'}{problems ? `, ${problems} to check` : ''}</span>
                <span className="flex gap-4 sm:ml-auto">
                  <button type="button" className="text-[#0086d0] disabled:opacity-50" disabled={upload.isPending} onClick={() => input.current?.click()}>{upload.isPending ? 'Reading…' : 'Change file'}</button>
                  <button type="button" className="text-red-600" onClick={() => { upload.reset(); change(() => setFile(null)); }}>Remove</button>
                </span>
              </div>
              {upload.error ? <FieldError>{errorText(upload.error)}</FieldError> : null}
            </div>
          )}
        </>
      ) : null}
      {from !== 'file' ? (
        <Card>{table(shown, (p) => chosen.has(p.source_id!), (p) => {
          const next = new Set(chosen);
          if (!next.delete(p.source_id!)) next.add(p.source_id!);
          change(() => setTicked(next));
        }, isLoading || saved.isLoading ? 'Loading…' : error ? errorText(error) : here.length ? 'Nobody matches.' : `No ${doctors ? 'doctors' : 'sponsors'} in this project yet.`,
        { can: ready.length > 0, on: allTicked, some: ready.some((p) => chosen.has(p.source_id!)), toggle: selectShown })}</Card>
      ) : file ? (
        <Card>{table(file.people, (_, i) => file.ticked.has(i), (_, i) => {
          const next = new Set(file.ticked);
          if (!next.delete(i)) next.add(i);
          change(() => setFile({ ...file, ticked: next }));
        }, 'Nobody in this file.', { can: fileReady.length > 0, on: fileAll, some: file.ticked.size > 0, toggle: () => change(() => setFile({ ...file, ticked: new Set(fileAll ? [] : fileReady) })) })}</Card>
      ) : null}
    </div>
  );
}
