'use client';

import { useAuth } from '@/lib/auth';
import WalletView from '@/components/calling/WalletView';

export default function WalletPage() {
  const { activeSlug } = useAuth();
  if (!activeSlug) return <p className="text-sm text-slate-600">Select a workspace first.</p>;
  return <WalletView slug={activeSlug} />;
}
