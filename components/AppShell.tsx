'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Building2,
  CheckSquare,
  Contact,
  ListChecks,
  LogOut,
  PhoneCall,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/auth';

const NAV = [
  { href: '/campaigns', label: 'Campaigns', icon: PhoneCall },
  { href: '/logs', label: 'Call Logs', icon: ListChecks },
  { href: '/todo', label: 'To-Do', icon: CheckSquare },
  { href: '/wallet', label: 'Wallet', icon: Wallet },
  { href: '/contacts', label: 'Contacts', icon: Contact },
  { href: '/workspaces', label: 'Workspaces', icon: Building2 },
];

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, activeSlug, setActiveSlug, logout } = useAuth();

  useEffect(() => {
    if (!loading && !user && pathname !== '/login') {
      router.replace('/login');
    }
  }, [loading, user, pathname, router]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading workspace…
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-4">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <PhoneCall className="h-5 w-5 text-[#009ef7]" />
            <span>Calling Studio</span>
          </div>
          {user.workspaces.length > 0 ? (
            <div className="mt-3">
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Workspace
              </label>
              <select
                value={activeSlug}
                onChange={(e) => setActiveSlug(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#009ef7] focus:outline-none"
              >
                {user.workspaces.map((w) => (
                  <option key={w.slug} value={w.slug}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/');
            return (
              <Link
                key={href}
                href={href}
                className={
                  'flex items-center gap-2.5 rounded px-3 py-2 text-sm font-medium transition-colors ' +
                  (active ? 'bg-sky-50 text-[#0086d0]' : 'text-slate-700 hover:bg-slate-100')
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
          {user.role === 'SUPER_ADMIN' ? (
            <Link
              href="/admin/calling"
              className={
                'flex items-center gap-2.5 rounded px-3 py-2 text-sm font-medium transition-colors ' +
                (pathname.startsWith('/admin/calling') ? 'bg-sky-50 text-[#0086d0]' : 'text-slate-700 hover:bg-slate-100')
              }
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Admin Calling</span>
            </Link>
          ) : null}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="mb-2 px-2">
            <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout().then(() => router.replace('/login'))}
            className="flex w-full items-center gap-2 rounded px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-6">{children}</main>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ShellFrame>{children}</ShellFrame>
      </AuthProvider>
    </QueryClientProvider>
  );
}
