'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Loader2, Phone } from 'lucide-react';
import Modal from '@/components/Modal';
import { answerText, callingApi, rupees, type CallField, type CampaignPerson, type PersonCall } from '@/lib/callingApi';
import { hindiLang, isBusy, LoadError, Note, NOT_TALKED as RESULT, personState, Pill, when } from './bits';
import CallRecording, { clock } from './CallRecording';
import { callIsOver, stopListening } from './listening';
import LiveListen, { ListenButton, useListening } from './LiveListen';

const outcome = (c: PersonCall) => (c.result ? RESULT[c.result] : null) ?? (c.recorded ? 'Talked' : 'Not reached');
const said = (c: PersonCall) => c.summary || (c.result ? RESULT[c.result] ?? c.result.replace(/_/g, ' ') : c.error) || '';
const heading = 'text-sm font-semibold text-slate-900';

const SOON = 3_000;
const LONG = 60_000;

/**
 * This person and their calls, always the newest. A call that is cut while the window is open is followed until it is saved:
 * on the call, then "ending", then it is one of the finished calls.
 */
function useFollow(slug: string, campaignId: string, given: CampaignPerson) {
  const queries = useQueryClient();
  const now = useQuery({
    queryKey: ['calling', slug, 'person', campaignId, given.id], queryFn: () => callingApi.person(slug, campaignId, given.id),
    staleTime: 0, refetchInterval: (q) => (isBusy(q.state.data?.person.state) ? SOON : 10_000),
  });
  const person = now.isFetchedAfterMount && now.data ? now.data.person : given;
  const heard = useListening();
  const mine = heard?.personId === person.id ? heard : null;
  const [watched, setWatched] = useState<string | null>(null);
  // A call that never rang loses its id again: then there is nothing to wait for.
  const watching = isBusy(person.state) || !person.call_id ? person.call_id : watched;
  if (watching !== watched) setWatched(watching);

  const calls = useQuery({
    queryKey: ['calling', slug, 'calls', campaignId, person.id], queryFn: () => callingApi.personCalls(slug, campaignId, person.id), staleTime: 0,
    refetchInterval: (q) => {
      const list = q.state.data?.calls;
      if (watched && !list?.some((c) => c.id === watched)) return SOON;
      return list?.some((c) => c.reading) ? 15_000 : false;
    },
  });
  const saved = !!watched && !!calls.data?.calls.some((c) => c.id === watched);
  // Whoever listens hears the end about a second after it, before the next look at the person.
  const heardEnd = mine?.phase === 'ended' && (mine.callId ?? person.call_id) === person.call_id;
  const onCall = person.state === 'on_call' && !saved && !heardEnd;
  const ending = !!watched && !saved && !onCall;

  useEffect(() => {
    if (!saved) return;
    stopListening(); // the finished call takes its place
    for (const name of ['person', 'people', 'tasks']) void queries.invalidateQueries({ queryKey: ['calling', slug, name] });
  }, [saved, watched, slug, queries]);
  const busy = isBusy(person.state);
  useEffect(() => { if (!busy) callIsOver(person.id); }, [busy, person.id]);

  return { person, calls, watched, onCall, ending, listening: !!mine && !(mine.phase === 'ended' && onCall), state: person.state === 'on_call' && !onCall ? 'ended' : person.state };
}

/** Shown from the end of a call until its answers are there. */
function Ending() {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLong(true), LONG);
    return () => clearTimeout(t);
  }, []);
  return (
    <span className="flex items-start gap-2 font-medium text-slate-900">
      <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#0086d0]" aria-hidden />
      <span>Call ended. {long ? <span className="font-normal text-slate-600">This takes longer than usual. The summary will appear here by itself.</span> : 'Writing the summary…'}</span>
    </span>
  );
}

/** One person of a campaign: the answers on the left, the calls with their sound and words on the right. */
export default function PersonDialog({ slug, campaign, person: given, onClose }: { slug: string; campaign: { id: string; fields: CallField[] }; person: CampaignPerson; onClose: () => void }) {
  const { person, calls: { data, isLoading, error, refetch }, watched, onCall, ending, listening, state } = useFollow(slug, campaign.id, given);
  const [chosen, setChosen] = useState<string | null>(null);
  const answered = campaign.fields.filter((f) => answerText(person.answers[f.key ?? '']));
  // Only what was really needed: "If not coming, why" means nothing for someone who comes.
  const called = state !== 'waiting' && !isBusy(state);
  const ask = called && state !== 'retry' ? campaign.fields.filter((f) => f.required && !answered.includes(f)) : [];
  const again = person.state === 'more';
  const [label, tone] = personState(state);
  const who = { slug, campaignId: campaign.id, personId: person.id, name: person.name };
  const calls = data?.calls ?? [];
  const call = calls.find((c) => c.id === chosen) ?? calls.find((c) => c.id === watched) ?? calls.find((c) => c.recorded) ?? calls[0];
  const live = listening ? <LiveListen {...who} ended={ending ? <Ending /> : undefined} /> : ending ? <div role="status"><Ending /></div> : onCall ? <ListenButton {...who} /> : null;
  const wide = isLoading ? called : calls.length > 0;

  const about = (
    <div className="space-y-6">
      <ul className="space-y-2">
        {person.phones.map((n) => <li key={n}><a href={`tel:${n}`} className="inline-flex items-center gap-2 tabular-nums text-[#0086d0] hover:underline"><Phone className="h-4 w-4" aria-hidden />{n}</a></li>)}
        {person.next_call_at && ['waiting', 'retry', 'more'].includes(person.state) ? <li className="flex items-center gap-2 text-slate-600"><CalendarClock className="h-4 w-4 shrink-0" aria-hidden />Next call {when(person.next_call_at)}</li> : null}
      </ul>
      {answered.length || ask.length ? (
        <section>
          <h4 className={heading}>Answers</h4>
          <dl className="mt-3 space-y-3">
            {answered.map((f) => {
              const a = person.answers[f.key ?? ''];
              return (
                <div key={f.key}>
                  <dt lang={hindiLang(f.label)} className="text-xs text-slate-500">{f.label}</dt>
                  <dd lang={hindiLang(answerText(a))} className={`mt-0.5 break-words font-medium leading-relaxed ${a?.status === 'unsure' ? 'text-amber-700' : 'text-slate-900'}`}>{answerText(a)}{a?.status === 'unsure' && a.note ? <span className="block text-xs font-normal">{a.note}</span> : null}</dd>
                </div>
              );
            })}
            {ask.map((f) => <div key={f.key}><dt lang={hindiLang(f.label)} className="text-xs text-slate-500">{f.label}</dt><dd className="mt-0.5 text-slate-500">{again ? 'Asks next time' : 'Not answered'}</dd></div>)}
          </dl>
        </section>
      ) : null}
      {again || !person.checks.length ? null : <div className="space-y-2">{person.checks.map((c) => <Note key={c} tone="amber">{c}</Note>)}</div>}
      {calls.length > 1 ? (
        <section>
          <h4 className={heading}>Calls</h4>
          <ul className="mt-3 space-y-1.5">
            {calls.map((c) => {
              const on = c.id === call?.id;
              return (
                <li key={c.id}>
                  <button type="button" aria-pressed={on} onClick={() => setChosen(c.id)}
                    className={`w-full rounded-lg border px-3 py-2 text-left transition ${on ? 'border-[#009ef7] bg-sky-50' : 'border-slate-200 bg-white hover:border-slate-400'}`}>
                    <span className="block font-medium text-slate-900">{when(c.at)}</span>
                    <span className="block text-xs text-slate-500">{outcome(c)}{c.seconds ? `, ${clock(c.seconds)} min` : ''}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );

  const pill = <Pill tone={tone}>{label}</Pill>;
  if (!wide) {
    return (
      <Modal open onClose={onClose} title={person.name} size="md" headerActions={pill}>
        <div className="space-y-6 text-sm">
          {live}
          {about}
          {isLoading ? <p className="text-slate-500" role="status">Loading…</p> : error && !data ? <LoadError error={error} onRetry={() => void refetch()} /> : person.state === 'waiting' && !person.next_call_at ? <p className="text-slate-500">Not called yet.</p> : null}
        </div>
      </Modal>
    );
  }
  return (
    <Modal open onClose={onClose} title={person.name} size="2xl" headerActions={pill} fullScreenOnMobile scrollBody={false}>
      <div className="min-h-0 flex-1 overflow-y-auto text-sm lg:grid lg:grid-cols-[minmax(240px,280px)_minmax(0,1fr)] lg:overflow-hidden">
        <aside className="border-b border-slate-100 p-4 sm:p-6 lg:overflow-y-auto lg:border-b-0 lg:border-r">{about}</aside>
        <div className="flex min-w-0 flex-col lg:min-h-0">
          {live ? <div className="border-b border-slate-100 p-4 sm:px-6">{live}</div> : null}
          {call ? (
            <>
              <div className="shrink-0 px-4 py-5 sm:px-6">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h4 className={heading}>Call on {when(call.at)}</h4>
                  <span className="shrink-0 pr-1 text-xs tabular-nums text-slate-500">{[call.seconds ? `${clock(call.seconds)} min` : '', call.costPaise ? rupees(call.costPaise) : ''].filter(Boolean).join(', ')}</span>
                </div>
                <p lang={hindiLang(call.reading ? '' : said(call))} className="mt-2 max-w-[70ch] leading-relaxed text-slate-700">{call.reading ? 'The summary is not written yet. It will appear here by itself.' : said(call)}</p>
                {call.transfer ? <p className={`mt-2 text-xs font-medium ${call.transfer === 'connected' ? 'text-emerald-700' : 'text-amber-700'}`}>{call.transfer === 'connected' ? 'Connected to the team' : 'Transfer to the team tried, not connected'}</p> : null}
              </div>
              {call.recorded ? <CallRecording key={call.id} {...who} callId={call.id} seconds={call.seconds ?? 0} /> : null}
            </>
          ) : error && !data ? <div className="p-4 sm:p-6"><LoadError error={error} onRetry={() => void refetch()} /></div> : isLoading ? <p className="p-4 text-slate-500 sm:p-6" role="status">Loading…</p> : <p className="p-4 text-slate-500 sm:p-6">No calls yet.</p>}
        </div>
      </div>
    </Modal>
  );
}
