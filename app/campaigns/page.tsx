'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { callingApi } from '@/lib/callingApi';
import CampaignsView from '@/components/calling/CampaignsView';
import CampaignWizard from '@/components/calling/CampaignWizard';
import CampaignDetail from '@/components/calling/CampaignDetail';
import { EmptyWorkspace, PageMessage } from '@/components/PageState';
import { LoadError } from '@/components/calling/bits';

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
    return <EmptyWorkspace action="manage calling campaigns" />;
  }

  if (openId) {
    if (detail.isLoading) {
      return <PageMessage>Loading campaign…</PageMessage>;
    }
    if (detail.error || !detail.data) {
      return (
        <div className="space-y-3 p-4 sm:p-6">
          <LoadError error={detail.error ?? new Error('This campaign could not be loaded.')} onRetry={() => void detail.refetch()} />
          <button type="button" className="btn-secondary" onClick={() => setOpenId(null)}>
            Back to campaigns
          </button>
        </div>
      );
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
