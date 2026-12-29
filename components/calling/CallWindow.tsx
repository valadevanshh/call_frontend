'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import Modal from '@/components/Modal';
import { callingApi } from '@/lib/callingApi';
import { errorText } from './bits';
import { stopListening } from './listening';
import PersonDialog from './PersonDialog';

export type Opened = { campaignId: string; personId: string; name: string };

/** The same window as in the campaign, with the recording and the words, without leaving the list. */
export default function CallWindow({ slug, campaignId, personId, name, onClose }: Opened & { slug: string; onClose: () => void }) {
  const { data, error } = useQuery({ queryKey: ['calling', slug, 'person', campaignId, personId], queryFn: () => callingApi.person(slug, campaignId, personId) }); // the window itself keeps it fresh
  useEffect(() => stopListening, []);
  if (data) return <PersonDialog slug={slug} campaign={{ id: campaignId, fields: data.fields }} person={data.person} onClose={onClose} />;
  return <Modal open onClose={onClose} title={name} size="2xl" fullScreenOnMobile><p className="text-sm text-gray-500">{error ? errorText(error) : 'Loading…'}</p></Modal>;
}
