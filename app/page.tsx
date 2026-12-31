'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

export default function HomePage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      router.replace(user ? '/campaigns' : '/login');
    }
  }, [loading, user, router]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 p-6 text-sm text-slate-500" role="status">
      Redirecting…
    </div>
  );
}
