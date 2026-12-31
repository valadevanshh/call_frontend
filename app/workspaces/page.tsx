'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { apiFetchJson } from '@/lib/http-client';
import { messageFromApiError } from '@/lib/api-errors';
import { rupees } from '@/lib/callingApi';
import Modal from '@/components/Modal';
import { Pill, type Tone } from '@/components/calling/bits';
import { desktopTableClass, mobileListClass, tableBodyClass, tableCellClass, tableEmptyClass, tableHeadClass, tableHeadRowClass, tableRowClass } from '@/components/ui/tableStyles';

type Workspace = { id: string; slug: string; name: string; status: string; call_balance_paise: number | null };
type UserRow = { id: string; email: string; name: string; role: 'SUPER_ADMIN' | 'USER' };

function workspaceTone(status: string): Tone {
  const value = status.toLowerCase();
  if (value === 'active') return 'green';
  if (value === 'paused' || value === 'pending') return 'amber';
  if (value === 'inactive' || value === 'disabled' || value === 'suspended') return 'red';
  return 'gray';
}

export default function WorkspacesPage() {
  const { user, refresh } = useAuth();
  const qc = useQueryClient();
  const [creatingWs, setCreatingWs] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [wsForm, setWsForm] = useState({ name: '', slug: '', initial_balance_rupees: '1000' });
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
          initial_balance_paise: wsForm.initial_balance_rupees ? Math.round(Number(wsForm.initial_balance_rupees) * 100) : null,
        }),
      }),
    onSuccess: async () => {
      setCreatingWs(false);
      setWsForm({ name: '', slug: '', initial_balance_rupees: '1000' });
      setErr(null);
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
      setErr(null);
      await qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (e) => setErr(messageFromApiError(e)),
  });

  const rows = workspaces.data?.workspaces ?? [];

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Workspaces & Team</h1>
          <p className="mt-1 text-sm text-slate-500">Manage isolated calling workspaces, balances, and team accounts.</p>
        </div>
        {user?.role === 'SUPER_ADMIN' ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => setCreatingUser(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              <span>New user</span>
            </button>
            <button type="button" className="btn-primary" onClick={() => setCreatingWs(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              <span>New workspace</span>
            </button>
          </div>
        ) : null}
      </div>

      {err ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {err}
        </p>
      ) : null}

      {workspaces.error ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {messageFromApiError(workspaces.error, 'Workspaces could not be loaded.')}
          </p>
          <button type="button" className="btn-secondary" onClick={() => void workspaces.refetch()}>Try again</button>
        </div>
      ) : null}

      {workspaces.error && !workspaces.data ? null : <div className={mobileListClass}>
        {rows.map((w) => (
          <div key={w.id} className="px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 truncate text-sm font-medium text-slate-900">{w.name}</p>
              <Pill tone={workspaceTone(w.status)}><span className="capitalize">{w.status}</span></Pill>
            </div>
            <p className="mt-1 font-mono text-xs text-slate-500">{w.slug}</p>
            <p className="mt-1 text-sm tabular-nums text-slate-700">{w.call_balance_paise === null ? 'No wallet' : rupees(w.call_balance_paise)}</p>
          </div>
        ))}
        {workspaces.isLoading ? <p className={tableEmptyClass}>Loading workspaces…</p> : null}
        {!workspaces.isLoading && !workspaces.error && !rows.length ? (
          <div className={tableEmptyClass}>
            <p>No workspaces yet.</p>
            {user?.role === 'SUPER_ADMIN' ? (
              <button type="button" className="btn-primary mt-4" onClick={() => setCreatingWs(true)}>New workspace</button>
            ) : null}
          </div>
        ) : null}
      </div>}

      {workspaces.error && !workspaces.data ? null : <div className={`${desktopTableClass} overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm`}>
        <table className="w-full min-w-[640px] table-fixed border-collapse text-left text-sm">
          <thead className={tableHeadRowClass}>
            <tr>
              <th className={tableHeadClass}>Workspace</th>
              <th className={tableHeadClass}>Slug</th>
              <th className={tableHeadClass}>Wallet balance</th>
              <th className={tableHeadClass}>Status</th>
            </tr>
          </thead>
          <tbody className={tableBodyClass}>
            {rows.map((w) => (
              <tr key={w.id} className={tableRowClass}>
                <td className={`${tableCellClass} font-medium text-slate-900`}>{w.name}</td>
                <td className={`${tableCellClass} font-mono text-xs`}>{w.slug}</td>
                <td className={`${tableCellClass} tabular-nums`}>{w.call_balance_paise === null ? 'No wallet' : rupees(w.call_balance_paise)}</td>
                <td className={tableCellClass}>
                  <Pill tone={workspaceTone(w.status)}><span className="capitalize">{w.status}</span></Pill>
                </td>
              </tr>
            ))}
            {workspaces.isLoading ? (
              <tr>
                <td colSpan={4} className={tableEmptyClass}>
                  Loading workspaces…
                </td>
              </tr>
            ) : null}
            {!workspaces.isLoading && !workspaces.error && !rows.length ? (
              <tr>
                <td colSpan={4} className={tableEmptyClass}>
                  <p>No workspaces yet.</p>
                  {user?.role === 'SUPER_ADMIN' ? (
                    <button type="button" className="btn-primary mt-4" onClick={() => setCreatingWs(true)}>New workspace</button>
                  ) : null}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>}

      {user?.role === 'SUPER_ADMIN' ? (
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Team users</h2>
          {users.error ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 flex-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {messageFromApiError(users.error, 'Team users could not be loaded.')}
              </p>
              <button type="button" className="btn-secondary" onClick={() => void users.refetch()}>Try again</button>
            </div>
          ) : null}
          {users.error && !users.data ? null : <div className={mobileListClass}>
            {(users.data?.users ?? []).map((u) => (
              <div key={u.id} className="px-4 py-3.5">
                <p className="truncate text-sm font-medium text-slate-900">{u.name}</p>
                <p className="truncate text-sm text-slate-600">{u.email}</p>
                <p className="mt-1 text-xs text-slate-500">{u.role === 'SUPER_ADMIN' ? 'Super admin' : 'Team user'}</p>
              </div>
            ))}
            {users.isLoading ? <p className={tableEmptyClass}>Loading team users…</p> : null}
            {!users.isLoading && !users.error && !(users.data?.users.length) ? <p className={tableEmptyClass}>No team users yet.</p> : null}
          </div>}
          {users.error && !users.data ? null : <div className={`${desktopTableClass} overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm`}>
            <table className="w-full min-w-[520px] table-fixed border-collapse text-left text-sm">
              <thead className={tableHeadRowClass}>
                <tr>
                  <th className={tableHeadClass}>Name</th>
                  <th className={tableHeadClass}>Email</th>
                  <th className={tableHeadClass}>Role</th>
                </tr>
              </thead>
              <tbody className={tableBodyClass}>
                {(users.data?.users ?? []).map((u) => (
                  <tr key={u.id} className={tableRowClass}>
                    <td className={`${tableCellClass} font-medium text-slate-900`}>{u.name}</td>
                    <td className={tableCellClass}>{u.email}</td>
                    <td className={tableCellClass}>{u.role === 'SUPER_ADMIN' ? 'Super admin' : 'Team user'}</td>
                  </tr>
                ))}
                {users.isLoading ? (
                  <tr>
                    <td colSpan={3} className={tableEmptyClass}>
                      Loading team users…
                    </td>
                  </tr>
                ) : null}
                {!users.isLoading && !users.error && !(users.data?.users.length) ? (
                  <tr>
                    <td colSpan={3} className={tableEmptyClass}>
                      No team users yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>}
        </div>
      ) : null}

      <Modal open={creatingWs} onClose={() => setCreatingWs(false)} title="Create workspace">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createWs.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="ws-name" className="mb-1 block text-sm font-medium text-slate-700">
              Name
            </label>
            <input id="ws-name" required value={wsForm.name} onChange={(e) => setWsForm({ ...wsForm, name: e.target.value })} className="field-input w-full" />
          </div>
          <div>
            <label htmlFor="ws-slug" className="mb-1 block text-sm font-medium text-slate-700">
              Slug <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input id="ws-slug" value={wsForm.slug} onChange={(e) => setWsForm({ ...wsForm, slug: e.target.value })} className="field-input w-full" />
          </div>
          <div>
            <label htmlFor="ws-balance" className="mb-1 block text-sm font-medium text-slate-700">
              Initial wallet <span className="font-normal text-slate-500">(rupees)</span>
            </label>
            <input
              id="ws-balance"
              type="number"
              min={0}
              step={1}
              value={wsForm.initial_balance_rupees}
              onChange={(e) => setWsForm({ ...wsForm, initial_balance_rupees: e.target.value })}
              className="field-input w-full"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setCreatingWs(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={createWs.isPending}>
              {createWs.isPending ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={creatingUser} onClose={() => setCreatingUser(false)} title="Create user">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createUser.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="user-name" className="mb-1 block text-sm font-medium text-slate-700">
              Name
            </label>
            <input id="user-name" required value={uForm.name} onChange={(e) => setUForm({ ...uForm, name: e.target.value })} className="field-input w-full" />
          </div>
          <div>
            <label htmlFor="user-email" className="mb-1 block text-sm font-medium text-slate-700">
              Email
            </label>
            <input id="user-email" type="email" required value={uForm.email} onChange={(e) => setUForm({ ...uForm, email: e.target.value })} className="field-input w-full" />
          </div>
          <div>
            <label htmlFor="user-password" className="mb-1 block text-sm font-medium text-slate-700">
              Password <span className="font-normal text-slate-500">(min 8 characters)</span>
            </label>
            <input
              id="user-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={uForm.password}
              onChange={(e) => setUForm({ ...uForm, password: e.target.value })}
              className="field-input w-full"
            />
          </div>
          <div>
            <label htmlFor="user-role" className="mb-1 block text-sm font-medium text-slate-700">
              Role
            </label>
            <select
              id="user-role"
              value={uForm.role}
              onChange={(e) => setUForm({ ...uForm, role: e.target.value as 'USER' | 'SUPER_ADMIN' })}
              className="field-input w-full"
            >
              <option value="USER">Team user</option>
              <option value="SUPER_ADMIN">Super admin</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setCreatingUser(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={createUser.isPending}>
              {createUser.isPending ? 'Creating…' : 'Create user'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
