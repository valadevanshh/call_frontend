'use client';

import React, { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { apiFetch, apiFetchJson } from '@/lib/http-client';
import { messageFromApiError } from '@/lib/api-errors';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { EmptyWorkspace } from '@/components/PageState';
import { hindiLang } from '@/components/calling/bits';
import { desktopTableClass, mobileListClass, tableActionCellClass, tableBodyClass, tableCellClass, tableEmptyClass, tableHeadClass, tableHeadRowClass, tableRowClass } from '@/components/ui/tableStyles';

type Contact = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  role_or_tag: string | null;
  city: string | null;
  notes: string | null;
};

const FIELDS: { key: keyof typeof EMPTY; label: string; type?: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'company', label: 'Company' },
  { key: 'role_or_tag', label: 'Role or tag' },
  { key: 'city', label: 'City' },
  { key: 'notes', label: 'Notes' },
];

const EMPTY = { name: '', phone: '', email: '', company: '', role_or_tag: '', city: '', notes: '' };

function contactMeta(c: Contact) {
  const parts = [c.company, c.role_or_tag, c.city].filter((part): part is string => Boolean(part));
  if (!parts.length) return 'No company or city yet';
  return parts.map((part, i) => (
    <span key={part + i} lang={hindiLang(part)}>
      {i ? ' · ' : ''}
      {part}
    </span>
  ));
}

export default function ContactsPage() {
  const { activeSlug } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Contact | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgTone, setMsgTone] = useState<'ok' | 'error'>('ok');

  const list = useQuery({
    queryKey: ['contacts', activeSlug, q],
    queryFn: () =>
      apiFetchJson<{ contacts: Contact[]; total: number }>(
        '/api/workspaces/' + encodeURIComponent(activeSlug) + '/contacts?q=' + encodeURIComponent(q),
      ),
    enabled: Boolean(activeSlug),
  });

  const create = useMutation({
    mutationFn: () =>
      apiFetchJson('/api/workspaces/' + encodeURIComponent(activeSlug) + '/contacts', {
        method: 'POST',
        body: JSON.stringify(form),
      }),
    onSuccess: () => {
      setAdding(false);
      setForm(EMPTY);
      setMsgTone('ok');
      setMsg('Contact saved.');
      void qc.invalidateQueries({ queryKey: ['contacts', activeSlug] });
    },
    onError: (err) => {
      setMsgTone('error');
      setMsg(messageFromApiError(err));
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      apiFetchJson('/api/workspaces/' + encodeURIComponent(activeSlug) + '/contacts/' + id, { method: 'DELETE' }),
    onSuccess: () => {
      setMsgTone('ok');
      setMsg('Contact deleted.');
      void qc.invalidateQueries({ queryKey: ['contacts', activeSlug] });
    },
    onError: (err) => {
      setMsgTone('error');
      setMsg(messageFromApiError(err));
    },
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch('/api/workspaces/' + encodeURIComponent(activeSlug) + '/contacts/import', {
        method: 'POST',
        body: fd,
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw Object.assign(new Error(messageFromApiError(payload, 'The file could not be imported')), { payload });
      }
      return (await res.json()) as { imported: number; skipped: number };
    },
    onSuccess: (r) => {
      setMsgTone('ok');
      setMsg('Imported ' + r.imported + ' contacts' + (r.skipped ? ' (' + r.skipped + ' skipped)' : ''));
      void qc.invalidateQueries({ queryKey: ['contacts', activeSlug] });
    },
    onError: (err) => {
      setMsgTone('error');
      setMsg(messageFromApiError(err));
    },
  });

  if (!activeSlug) return <EmptyWorkspace action="manage contacts" />;

  const contacts = list.data?.contacts ?? [];

  return (
    <div className="space-y-5 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Contacts</h1>
          <p className="mt-1 text-sm text-slate-500">People in this workspace who can be added to any calling campaign.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx"
            className="hidden"
            aria-label="Import contacts file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload.mutate(f);
              e.target.value = '';
            }}
          />
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
            <Upload className="h-4 w-4" aria-hidden />
            <span>{upload.isPending ? 'Importing…' : 'Import CSV / Excel'}</span>
          </button>
          <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" aria-hidden />
            <span>Add contact</span>
          </button>
        </div>
      </div>

      {msg ? (
        <p
          className={
            'rounded-lg border px-3 py-2 text-sm ' +
            (msgTone === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-sky-200 bg-sky-50 text-sky-900')
          }
          role={msgTone === 'error' ? 'alert' : 'status'}
        >
          {msg}
        </p>
      ) : null}

      {list.error ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {messageFromApiError(list.error, 'Contacts could not be loaded.')}
          </p>
          <button type="button" className="btn-secondary" onClick={() => void list.refetch()}>Try again</button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="sr-only" htmlFor="contact-search">
          Search contacts
        </label>
        <input
          id="contact-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, phone, company, or tag…"
          className="field-input w-full max-w-md"
        />
        <span className="text-xs text-slate-500">{list.isLoading ? 'Loading…' : list.error && !list.data ? 'Count unavailable' : `${list.data?.total ?? 0} ${(list.data?.total ?? 0) === 1 ? 'contact' : 'contacts'}`}</span>
      </div>

      {list.error && !list.data ? null : <div className={mobileListClass}>
        {contacts.map((c) => (
          <div key={c.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0">
              <p lang={hindiLang(c.name)} className="truncate text-sm font-medium text-slate-900">{c.name}</p>
              <p className="tabular-nums text-sm text-slate-600">{c.phone || 'No phone'}</p>
              <p className="mt-1 truncate text-xs text-slate-500">{contactMeta(c)}</p>
            </div>
            <button
              type="button"
              aria-label={'Delete ' + c.name}
              onClick={() => setRemoving(c)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {list.isLoading ? <p className={tableEmptyClass}>Loading contacts…</p> : null}
        {!list.isLoading && !list.error && !contacts.length ? (
          <div className={tableEmptyClass}>
            <p>{q ? 'No contacts match that search.' : 'No contacts yet. Add one or import a CSV / Excel file.'}</p>
            {!q ? (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>Import CSV / Excel</button>
                <button type="button" className="btn-primary" onClick={() => setAdding(true)}>Add contact</button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>}

      {list.error && !list.data ? null : <div className={`${desktopTableClass} overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm`}>
        <table className="w-full min-w-[720px] table-fixed border-collapse text-left text-sm">
          <thead className={tableHeadRowClass}>
            <tr>
              <th className={tableHeadClass}>Name</th>
              <th className={tableHeadClass}>Phone</th>
              <th className={tableHeadClass}>Company</th>
              <th className={tableHeadClass}>Role / Tag</th>
              <th className={tableHeadClass}>City</th>
              <th className={`${tableHeadClass} w-12`}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className={tableBodyClass}>
            {contacts.map((c) => (
              <tr key={c.id} className={tableRowClass}>
                <td lang={hindiLang(c.name)} className={`${tableCellClass} font-medium text-slate-900`}>{c.name}</td>
                <td className={`${tableCellClass} tabular-nums`}>{c.phone || '–'}</td>
                <td lang={hindiLang(c.company)} className={tableCellClass}>{c.company || '–'}</td>
                <td lang={hindiLang(c.role_or_tag)} className={tableCellClass}>{c.role_or_tag || '–'}</td>
                <td lang={hindiLang(c.city)} className={tableCellClass}>{c.city || '–'}</td>
                <td className={tableActionCellClass}>
                  <button
                    type="button"
                    aria-label={'Delete ' + c.name}
                    onClick={() => setRemoving(c)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
            {!list.isLoading && !list.error && !contacts.length ? (
              <tr>
                <td colSpan={6} className={tableEmptyClass}>
                  <p>{q ? 'No contacts match that search.' : 'No contacts yet. Add one or import a CSV / Excel file.'}</p>
                  {!q ? (
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>Import CSV / Excel</button>
                      <button type="button" className="btn-primary" onClick={() => setAdding(true)}>Add contact</button>
                    </div>
                  ) : null}
                </td>
              </tr>
            ) : null}
            {list.isLoading ? (
              <tr>
                <td colSpan={6} className={tableEmptyClass}>
                  Loading contacts…
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>}

      <Modal open={adding} onClose={() => setAdding(false)} title="Add contact" fullScreenOnMobile>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-3"
        >
          {FIELDS.map((field) => (
            <div key={field.key}>
              <label htmlFor={'contact-' + field.key} className="mb-1 block text-sm font-medium text-slate-700">
                {field.label}
              </label>
              {field.key === 'notes' ? (
                <textarea
                  id={'contact-' + field.key}
                  rows={3}
                  value={form[field.key]}
                  lang={hindiLang(form[field.key])}
                  onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                  className="field-input w-full"
                />
              ) : (
                <input
                  id={'contact-' + field.key}
                  type={field.type ?? 'text'}
                  required={field.key === 'name'}
                  value={form[field.key]}
                  lang={hindiLang(form[field.key])}
                  onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                  className="field-input w-full"
                />
              )}
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setAdding(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={create.isPending}>
              {create.isPending ? 'Saving…' : 'Save contact'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing.id)}
        title="Delete this contact?"
        message={removing ? `${removing.name} will be removed from this workspace. Campaigns that already include them keep their call history.` : ''}
        confirmLabel="Delete contact"
      />
    </div>
  );
}
