'use client';

import { useAuth } from '@/lib/auth';
import LogsView from '@/components/calling/LogsView';

export default function LogsPage() {
  const { activeSlug } = useAuth();
  if (!activeSlug) return <p className="text-sm text-slate-600">Select a workspace first.</p>;
  return <LogsView slug={activeSlug} />;
}
