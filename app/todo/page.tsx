'use client';

import { useAuth } from '@/lib/auth';
import TodoView from '@/components/calling/TodoView';
import { EmptyWorkspace } from '@/components/PageState';

export default function TodoPage() {
  const { activeSlug } = useAuth();
  if (!activeSlug) return <EmptyWorkspace action="see the to-do list" />;
  return <TodoView slug={activeSlug} />;
}
