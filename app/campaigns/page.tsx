'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { callingApi } from '@/lib/callingApi';
import CampaignsView from '@/components/calling/CampaignsView';
import CampaignWizard from '@/components/calling/CampaignWizard';
import CampaignDetail from '@/components/calling/CampaignDetail';

export default function CampaignsPage() {
  const { activeSlug } = useAuth();
  const [openId, setOpenId] = useState<string | null>(null);

  const overview = useQuery({
    queryKey: ['calling', activeSlug],
    queryFn: () => callingApi.overview(activeSlug),
    enabled: Boolean(activeSlug),
  });

  const detail = useQuery({
    queryKey: ['calling', activeSlug, 'campaign', openId],
    queryFn: () => callingApi.campaign(activeSlug, openId!),
    enabled: Boolean(activeSlug && openId),
  });

  if (!activeSlug) {
    return <p className="text-sm text-slate-600">Select or create a workspace to manage calling campaigns.</p>;
  }

  if (openId) {
    if (detail.isLoading || !detail.data) {
      return <p className="text-sm text-slate-500">Loading campaign…</p>;
    }
    if (detail.data.campaign.status === 'draft') {
      return (
        <CampaignWizard
          slug={activeSlug}
          page={detail.data}
          agents={overview.data?.agents ?? []}
          onClose={() => setOpenId(null)}
        />
      );
    }
    return <CampaignDetail slug={activeSlug} page={detail.data} onBack={() => setOpenId(null)} />;
  }

  return <CampaignsView slug={activeSlug} onOpen={(id) => setOpenId(id)} />;
}
