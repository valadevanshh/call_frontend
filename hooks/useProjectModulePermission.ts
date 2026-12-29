'use client';

import { useAuth } from '@/lib/auth';

export function useProjectModulePermission(slug: string, _module: string, action: 'read' | 'write' | 'delete' = 'read'): boolean {
  const { user } = useAuth();
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  const ws = user.workspaces.find((w) => w.slug === slug);
  if (!ws) return false;
  return ws.permissions.includes('calling:' + action);
}
