'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth';
import AdminCalling from '@/components/calling/AdminCalling';

type Section = 'approvals' | 'agents' | 'defaults' | 'money';

export default function AdminCallingPage() {
  const { user } = useAuth();
  const [section, setSection] = useState<Section>('approvals');

  if (user?.role !== 'SUPER_ADMIN') {
    return <p className="text-sm text-red-600">Super Admin access is required for this page.</p>;
  }

  return <AdminCalling section={section} onGo={(s) => setSection(s)} />;
}

