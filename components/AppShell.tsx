'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Building2,
  CheckSquare,
  Contact,
  ListChecks,
  LogOut,
  Menu,
  PhoneCall,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/auth';

const NAV = [
  { href: '/campaigns', label: 'Campaigns', icon: PhoneCall },
  { href: '/logs', label: 'Call logs', icon: ListChecks },
  { href: '/todo', label: 'To-do', icon: CheckSquare },
  { href: '/wallet', label: 'Wallet', icon: Wallet },
  { href: '/contacts', label: 'Contacts', icon: Contact },
  { href: '/workspaces', label: 'Workspaces', icon: Building2 },
];

function NavLinks({
  pathname,
  isAdmin,
  onNavigate,
}: {
  pathname: string;
  isAdmin: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Main">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(href + '/');
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={
              'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ' +
              (active ? 'bg-sky-50 text-[#0086d0]' : 'text-slate-700 hover:bg-slate-100')
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            <span>{label}</span>
          </Link>
        );
      })}
      {isAdmin ? (
        <Link
          href="/admin/calling"
          onClick={onNavigate}
          aria-current={pathname.startsWith('/admin/calling') ? 'page' : undefined}
          className={
            'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ' +
            (pathname.startsWith('/admin/calling') ? 'bg-sky-50 text-[#0086d0]' : 'text-slate-700 hover:bg-slate-100')
          }
        >
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
          <span>Admin calling</span>
        </Link>
      ) : null}
    </nav>
  );
}

function WorkspaceSelect({
  id,
  value,
  onChange,
  workspaces,
}: {
  id: string;
  value: string;
  onChange: (slug: string) => void;
  workspaces: { slug: string; name: string }[];
}) {
  if (!workspaces.length) return null;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-500">
        Workspace
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field-input w-full py-1.5"
      >
        {workspaces.map((w) => (
          <option key={w.slug} value={w.slug} lang={/[\u0900-\u097F]/.test(w.name) ? 'hi' : undefined}>
            {w.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, activeSlug, setActiveSlug, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!loading && !user && pathname !== '/login') {
      router.replace('/login');
    }
  }, [loading, user, pathname, router]);

  useEffect(() => {
    if (!user) return;
    const slug = new URLSearchParams(window.location.search).get('slug');
    if (slug && user.workspaces.some((w) => w.slug === slug)) setActiveSlug(slug);
  }, [user, pathname, setActiveSlug]);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const node = menuRef.current;
    const focusable = () =>
      [...(node?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? [])].filter(
        (el) => !el.hasAttribute('disabled') && el.tabIndex !== -1,
      );
    focusable()[0]?.focus();
    const menuButton = menuButtonRef.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) return;
      const firstItem = items[0]!;
      const lastItem = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === firstItem) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && document.activeElement === lastItem) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      menuButton?.focus();
    };
  }, [menuOpen]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500" role="status">
        Loading workspace…
      </div>
    );
  }

  const sidebar = (switcherId: string) => (
    <>
      <div className="border-b border-slate-200 px-4 py-4">
        <div className="flex items-center gap-2 text-base font-bold text-slate-900">
          <PhoneCall className="h-5 w-5 text-[#009ef7]" aria-hidden />
          <span>Calling Studio</span>
        </div>
        <div className="mt-3">
          <WorkspaceSelect id={switcherId} value={activeSlug} onChange={setActiveSlug} workspaces={user.workspaces} />
        </div>
      </div>
      <NavLinks pathname={pathname} isAdmin={user.role === 'SUPER_ADMIN'} onNavigate={() => setMenuOpen(false)} />
      <div className="border-t border-slate-200 p-3">
        <div className="mb-2 px-2">
          <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
          <p className="truncate text-xs text-slate-500">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout().then(() => router.replace('/login'))}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <LogOut className="h-4 w-4" aria-hidden />
          <span>Sign out</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-50">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <aside className="hidden h-full w-60 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white lg:flex">{sidebar('workspace-switcher')}</aside>

      {menuOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <aside ref={menuRef} className="flex h-full w-72 max-w-[85vw] flex-col overflow-hidden bg-white shadow-xl" role="dialog" aria-modal="true" aria-label="Navigation">
            <div className="flex items-center justify-end border-b border-slate-200 px-3 py-2">
              <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebar('workspace-switcher-menu')}
          </aside>
          <button type="button" className="min-w-0 flex-1 bg-slate-900/40" aria-label="Dismiss navigation" onClick={() => setMenuOpen(false)} />
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">Calling Studio</p>
            <p className="truncate text-xs text-slate-500">{user.workspaces.find((w) => w.slug === activeSlug)?.name ?? 'No workspace'}</p>
          </div>
        </header>
        <main id="main-content" className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          {children}
        </main>
      </div>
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
