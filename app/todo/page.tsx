'use client';

import { useAuth } from '@/lib/auth';
import TodoView from '@/components/calling/TodoView';

export default function TodoPage() {
  const { activeSlug } = useAuth();
  if (!activeSlug) return <p className="text-sm text-slate-600">Select a workspace first.</p>;
  return <TodoView slug={activeSlug} />;
}
