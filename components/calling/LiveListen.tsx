'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Headphones, Volume2, VolumeX } from 'lucide-react';
import { FieldError, hindiLang, MainButton } from './bits';
import { listeningNow, setMuted, startListening, stopListening, subscribeListening } from './listening';
import { stopSample } from './SampleButton';

export const useListening = () => useSyncExternalStore(subscribeListening, listeningNow, () => null);

/** Changes only at the start and the end, not every second. */
export const useIsListening = () => useSyncExternalStore(subscribeListening, () => listeningNow() !== null, () => false);

type Who = { slug: string; campaignId: string; personId: string };
const listenTo = ({ slug, campaignId, personId }: Who, more = false) => {
  stopSample();
  void startListening(slug, campaignId, personId, more);
};

/** `onOpen` makes it the small one of a table row. It opens the person and starts at once: the click is what allows sound. */
export function ListenButton({ onOpen, name, ...who }: Who & { name: string; onOpen?: () => void }) {
  if (!onOpen) return <MainButton onClick={() => listenTo(who)}><Headphones className="h-4 w-4" aria-hidden />Listen live</MainButton>;
  return (
    <button type="button" title="Listen live" aria-label={`Listen live to ${name}`} onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); listenTo(who); onOpen(); }}
      className="-my-1.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-[#0086d0] transition hover:border-[#009ef7] hover:bg-sky-50">
      <Headphones className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}

/** "Dr. Anil Sharma" becomes "Anil". */
export const shortName = (name: string) => {
  const parts = name.replace(/^\s*(dr|prof|mr|mrs|ms)\b\.?\s*/i, '').split(/\s+/).filter(Boolean);
  return parts.find((p) => p.replace(/\./g, '').length > 2) ?? parts[0] ?? name;
};

/** What is heard and said on the call just now. `ended`: what to say instead once the call is over. The words stay. */
export default function LiveListen({ name, ended, ...who }: Who & { name: string; ended?: React.ReactNode }) {
  const now = useListening();
  const box = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const lines = now?.lines;
  useEffect(() => { if (atEnd.current) box.current?.scrollTo({ top: box.current.scrollHeight }); }, [lines]);
  if (!now || now.personId !== who.personId) return null;
  const { phase, seconds, minutesLeft: left } = now;
  const on = !ended && (phase === 'connecting' || phase === 'listening');
  const Volume = now.muted ? VolumeX : Volume2;
  const said = now.lines.filter((l) => l.text.trim());
  return (
    <section aria-label="Listen live" className="rounded-xl border border-slate-200 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 font-medium text-slate-900">
          {on ? <i className={`h-2 w-2 shrink-0 rounded-full ${phase === 'listening' ? 'animate-pulse bg-emerald-500' : 'bg-slate-300'}`} aria-hidden /> : null}
          <span role="status">{ended ? ended : phase === 'connecting' ? 'Connecting…' : phase === 'listening' ? 'Listening' : phase === 'paused' ? 'Still listening?' : phase === 'ended' ? now.error ?? 'The call has ended' : 'Not connected'}</span>
          {on && phase === 'listening' ? <span className="font-normal tabular-nums text-slate-500">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span> : null}
        </div>
        <div className="flex items-center gap-2">
          {on ? (
            <button type="button" title={now.muted ? 'Sound on' : 'Sound off'} aria-label={now.muted ? 'Sound on' : 'Sound off'} onClick={() => setMuted(!now.muted)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0086d0] hover:bg-sky-50"><Volume className="h-4 w-4" aria-hidden /></button>
          ) : null}
          {!ended && phase === 'paused' ? <MainButton onClick={() => listenTo(who, true)}>Continue</MainButton> : null}
          {!ended && phase === 'failed' ? <MainButton onClick={() => listenTo(who, true)}>Try again</MainButton> : null}
          {ended || phase === 'ended' ? null : <button type="button" className="btn-secondary" onClick={stopListening}>Stop</button>}
        </div>
      </div>
      {!ended && phase === 'failed' ? <FieldError>{now.error}</FieldError> : null}
      {on && left !== null && left <= 15 ? <p className="mt-1 text-xs text-amber-700">{left} {left === 1 ? 'minute' : 'minutes'} of listening left today</p> : null}
      {said.length ? (
        <div ref={box} onScroll={(e) => { const b = e.currentTarget; atEnd.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60; }}
          className="mt-3 max-h-[260px] space-y-2 overflow-y-auto border-t border-slate-100 pt-3 text-sm">
          {said.map((l, i) => (
            <p key={i} className="grid grid-cols-[64px_1fr] gap-2">
              <span className={`truncate font-semibold ${l.who === 'keya' ? 'text-[#0086d0]' : 'text-slate-500'}`}>{l.who === 'keya' ? 'Keya' : shortName(name)}</span>
              <span lang={hindiLang(l.text)} className="min-w-0 break-words leading-relaxed text-slate-900">{l.text.trim()}</span>
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
