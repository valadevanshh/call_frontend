'use client';

import { useAuth } from '@/lib/auth';
import LogsView from '@/components/calling/LogsView';
import { EmptyWorkspace } from '@/components/PageState';

export default function LogsPage() {
  const { activeSlug } = useAuth();
  if (!activeSlug) return <EmptyWorkspace action="see call logs" />;
  return <LogsView slug={activeSlug} />;
}
