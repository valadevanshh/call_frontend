'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { apiFetchJson } from '@/lib/http-client';
import { messageFromApiError } from '@/lib/api-errors';
import Modal from '@/components/Modal';

type Workspace = { id: string; slug: string; name: string; status: string; call_balance_paise: number | null };
type UserRow = { id: string; email: string; name: string; role: 'SUPER_ADMIN' | 'USER' };

export default function WorkspacesPage() {
  const { user, refresh } = useAuth();
  const qc = useQueryClient();
  const [creatingWs, setCreatingWs] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [wsForm, setWsForm] = useState({ name: '', slug: '', initial_balance_paise: '100000' });
  const [uForm, setUForm] = useState({ name: '', email: '', password: '', role: 'USER' as 'USER' | 'SUPER_ADMIN' });
  const [err, setErr] = useState<string | null>(null);

  const workspaces = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => apiFetchJson<{ workspaces: Workspace[] }>('/api/workspaces'),
  });

  const users = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiFetchJson<{ users: UserRow[] }>('/api/admin/users'),
    enabled: user?.role === 'SUPER_ADMIN',
  });

  const createWs = useMutation({
    mutationFn: () =>
      apiFetchJson('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify({
          name: wsForm.name,
          slug: wsForm.slug || undefined,
          initial_balance_paise: wsForm.initial_balance_paise ? Number(wsForm.initial_balance_paise) : null,
        }),
      }),
    onSuccess: async () => {
      setCreatingWs(false);
      setWsForm({ name: '', slug: '', initial_balance_paise: '100000' });
      await qc.invalidateQueries({ queryKey: ['workspaces'] });
      await refresh();
    },
    onError: (e) => setErr(messageFromApiError(e)),
  });

  const createUser = useMutation({
    mutationFn: () =>
      apiFetchJson('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(uForm),
      }),
    onSuccess: async () => {
      setCreatingUser(false);
      setUForm({ name: '', email: '', password: '', role: 'USER' });
      await qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (e) => setErr(messageFromApiError(e)),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Workspaces & Team</h1>
          <p className="text-sm text-slate-500">Manage isolated calling workspaces, balances, and team accounts.</p>
        </div>
        {user?.role === 'SUPER_ADMIN' ? (
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={() => setCreatingUser(true)}>
              <Plus className="h-4 w-4" />
              <span>New user</span>
            </button>
            <button type="button" className="btn-primary" onClick={() => setCreatingWs(true)}>
              <Plus className="h-4 w-4" />
              <span>New workspace</span>
            </button>
          </div>
        ) : null}
      </div>

      {err ? <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p> : null}

      <div className="overflow-x-auto rounded border border-slate-200 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Workspace</th>
              <th className="px-4 py-2.5">Slug</th>
              <th className="px-4 py-2.5">Wallet Balance</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(workspaces.data?.workspaces ?? []).map((w) => (
              <tr key={w.id}>
                <td className="px-4 py-2.5 font-medium text-slate-900">{w.name}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{w.slug}</td>
                <td className="px-4 py-2.5 tabular-nums text-slate-700">
                  {w.call_balance_paise === null ? 'No wallet' : '₹' + (w.call_balance_paise / 100).toFixed(2)}
                </td>
                <td className="px-4 py-2.5 text-slate-600">{w.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {user?.role === 'SUPER_ADMIN' && users.data ? (
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900">Team Users</h2>
          <div className="overflow-x-auto rounded border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{u.name}</td>
                    <td className="px-4 py-2.5 text-slate-600">{u.email}</td>
                    <td className="px-4 py-2.5 text-xs font-medium text-slate-700">{u.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <Modal open={creatingWs} onClose={() => setCreatingWs(false)} title="Create workspace">
        <form onSubmit={(e) => { e.preventDefault(); createWs.mutate(); }} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase text-slate-600">Name</label>
            <input required value={wsForm.name} onChange={(e) => setWsForm({ ...wsForm, name: e.target.value })}
              className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase text-slate-600">Slug (optional)</label>
            <input value={wsForm.slug} onChange={(e) => setWsForm({ ...wsForm, slug: e.target.value })}
              className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase text-slate-600">Initial wallet (paise)</label>
            <input type="number" min={0} value={wsForm.initial_balance_paise} onChange={(e) => setWsForm({ ...wsForm, initial_balance_paise: e.target.value })}
              className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setCreatingWs(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={createWs.isPending}>Create</button>
          </div>
        </form>
      </Modal>

      <Modal open={creatingUser} onClose={() => setCreatingUser(false)} title="Create user">
        <form onSubmit={(e) => { e.preventDefault(); createUser.mutate(); }} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase text-slate-600">Name</label>
            <input required value={uForm.name} onChange={(e) => setUForm({ ...uForm, name: e.target.value })}
              className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase text-slate-600">Email</label>
            <input type="email" required value={uForm.email} onChange={(e) => setUForm({ ...uForm, email: e.target.value })}
              className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase text-slate-600">Password (min 8 chars)</label>
            <input type="password" required minLength={8} value={uForm.password} onChange={(e) => setUForm({ ...uForm, password: e.target.value })}
              className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase text-slate-600">Role</label>
            <select value={uForm.role} onChange={(e) => setUForm({ ...uForm, role: e.target.value as 'USER' | 'SUPER_ADMIN' })}
              className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm">
              <option value="USER">Team User</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setCreatingUser(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={createUser.isPending}>Create user</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
