'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth';
import AdminCalling from '@/components/calling/AdminCalling';

type Section = 'approvals' | 'agents' | 'defaults' | 'money';

export default function AdminCallingPage() {
  const { user } = useAuth();
  const [section, setSection] = useState<Section>('approvals');

  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center shadow-sm" role="alert">
          <h1 className="text-lg font-semibold text-slate-900">Admin calling</h1>
          <p className="mt-2 text-sm text-red-700">Super Admin access is required for this page.</p>
          <a href="/campaigns" className="btn-secondary mt-4 inline-flex">Back to campaigns</a>
        </div>
      </div>
    );
  }

  return <AdminCalling section={section} onGo={(s) => setSection(s)} />;
}
