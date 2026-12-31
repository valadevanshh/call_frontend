'use client';

import { useAuth } from '@/lib/auth';
import WalletView from '@/components/calling/WalletView';
import { EmptyWorkspace } from '@/components/PageState';

export default function WalletPage() {
  const { activeSlug } = useAuth();
  if (!activeSlug) return <EmptyWorkspace action="see the wallet" />;
  return <WalletView slug={activeSlug} />;
}
