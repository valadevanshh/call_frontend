'use client';

import React, { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { apiFetch, apiFetchJson } from '@/lib/http-client';
import { messageFromApiError } from '@/lib/api-errors';
import Modal from '@/components/Modal';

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

export default function ContactsPage() {
  const { activeSlug } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', company: '', role_or_tag: '', city: '', notes: '' });
  const [msg, setMsg] = useState<string | null>(null);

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
      setForm({ name: '', phone: '', email: '', company: '', role_or_tag: '', city: '', notes: '' });
      void qc.invalidateQueries({ queryKey: ['contacts', activeSlug] });
    },
    onError: (err) => setMsg(messageFromApiError(err)),
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      apiFetchJson('/api/workspaces/' + encodeURIComponent(activeSlug) + '/contacts/' + id, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['contacts', activeSlug] }),
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch('/api/workspaces/' + encodeURIComponent(activeSlug) + '/contacts/import', {
        method: 'POST',
        body: fd,
      });
      if (!res.ok) throw new Error(await res.text());
      return (await res.json()) as { imported: number; skipped: number };
    },
    onSuccess: (r) => {
      setMsg('Imported ' + r.imported + ' contacts' + (r.skipped ? ' (' + r.skipped + ' skipped)' : ''));
      void qc.invalidateQueries({ queryKey: ['contacts', activeSlug] });
    },
    onError: (err) => setMsg(messageFromApiError(err)),
  });

  if (!activeSlug) return <p className="text-sm text-slate-600">Select a workspace first.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Contacts</h1>
          <p className="text-sm text-slate-500">Workspace contact directory available in every calling campaign.</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload.mutate(f);
              e.target.value = '';
            }}
          />
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
            <Upload className="h-4 w-4" />
            <span>{upload.isPending ? 'Importing…' : 'Import CSV / Excel'}</span>
          </button>
          <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" />
            <span>Add contact</span>
          </button>
        </div>
      </div>

      {msg ? <p className="rounded border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">{msg}</p> : null}

      <div className="flex items-center justify-between gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, phone, company, or tag…"
          className="w-72 rounded border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-[#009ef7] focus:outline-none"
        />
        <span className="text-xs text-slate-500">{list.data?.total ?? 0} total</span>
      </div>

      <div className="overflow-x-auto rounded border border-slate-200 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Phone</th>
              <th className="px-4 py-2.5">Company</th>
              <th className="px-4 py-2.5">Role / Tag</th>
              <th className="px-4 py-2.5">City</th>
              <th className="w-12 px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(list.data?.contacts ?? []).map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-medium text-slate-900">{c.name}</td>
                <td className="px-4 py-2.5 tabular-nums text-slate-700">{c.phone || '–'}</td>
                <td className="px-4 py-2.5 text-slate-600">{c.company || '–'}</td>
                <td className="px-4 py-2.5 text-slate-600">{c.role_or_tag || '–'}</td>
                <td className="px-4 py-2.5 text-slate-600">{c.city || '–'}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    aria-label={'Delete ' + c.name}
                    onClick={() => remove.mutate(c.id)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
            {!list.isLoading && !(list.data?.contacts.length) ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No contacts yet. Add one or import a CSV / Excel file.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add contact">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
          className="space-y-3"
        >
          {(['name', 'phone', 'email', 'company', 'role_or_tag', 'city', 'notes'] as const).map((field) => (
            <div key={field}>
              <label className="mb-1 block text-xs font-medium uppercase text-slate-600">{field.replace('_', ' / ')}</label>
              <input
                required={field === 'name'}
                value={form[field]}
                onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm focus:border-[#009ef7] focus:outline-none"
              />
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setAdding(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={create.isPending}>Save contact</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
