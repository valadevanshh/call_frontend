'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Loader2, Pause, Play } from 'lucide-react';
import { callingApi, type CallRecording as Recording } from '@/lib/callingApi';
import { errorText, FieldError, hindiLang, Problem } from './bits';
import { stopListening } from './listening';
import { shortName } from './LiveListen';
import { stopSample } from './SampleButton';
import { useSend } from './useSend';

const SPEEDS = [1, 1.5, 2];
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function Talk({ data, name, seconds, onRetry, download }: { data: Recording; name: string; seconds: number; onRetry: () => void; download: () => Promise<void> }) {
  const save = useSend({ mutationFn: download });
  const audio = useRef<HTMLAudioElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(seconds);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);
  const started = playing || at > 0;
  const current = started ? data.lines.findLastIndex((l) => l.at <= at + 0.1) : -1;

  // Follows the talk while it plays. Only the box moves, never the page.
  useEffect(() => {
    const line = box.current?.children[current] as HTMLElement | undefined;
    if (playing && line) box.current!.scrollTo({ top: line.offsetTop - box.current!.clientHeight / 3, behavior: 'smooth' });
  }, [current, playing]);

  const play = () => {
    stopListening();
    stopSample();
    audio.current?.play().catch((e: unknown) => { if (!(e instanceof DOMException && e.name === 'AbortError')) setFailed(true); });
  };
  const goTo = (to: number) => { if (audio.current) { audio.current.currentTime = to; setAt(to); } };

  return (
    <>
      {data.sound && !failed ? (
        <div className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-y border-slate-100 bg-slate-50 px-4 py-3 sm:gap-3 sm:px-6 lg:static">
          <audio ref={audio} src={data.sound} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)}
            onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration); }} />
          <button type="button" aria-label={playing ? 'Pause' : 'Play the call'} onClick={() => (playing ? audio.current?.pause() : play())}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#009ef7] text-white transition hover:bg-[#0086d0] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#009ef7]/25">
            {playing ? <Pause className="h-5 w-5 fill-current" aria-hidden /> : <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden />}
          </button>
          <span className="w-9 shrink-0 text-right text-xs tabular-nums text-slate-700">{clock(at)}</span>
          <input type="range" min={0} max={length || 1} step={0.1} value={Math.min(at, length || 1)} onChange={(e) => goTo(Number(e.target.value))}
            aria-label="Position in the call" aria-valuetext={`${clock(at)} of ${clock(length)}`} style={{ background: `linear-gradient(to right, #009ef7 ${(at / (length || 1)) * 100}%, #d1d5db 0) center / 100% 4px no-repeat` }}
            className="h-11 min-w-0 flex-1 cursor-pointer appearance-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009ef7]/40 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-[#009ef7] [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#009ef7]" />
          <span className="w-9 shrink-0 text-xs tabular-nums text-slate-500">{clock(length)}</span>
          <button type="button" title="Speed" aria-label={`Speed ${speed} times. Change it`}
            onClick={() => { const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!; setSpeed(next); if (audio.current) audio.current.playbackRate = next; }}
            className="h-9 w-10 shrink-0 rounded-lg border border-slate-200 bg-white text-xs font-semibold tabular-nums text-slate-700 hover:border-[#009ef7] hover:text-[#0086d0] sm:w-12">{speed}×</button>
          {data.can_download ? (
            <button type="button" title="Download the recording" aria-label="Download the recording" disabled={save.isPending} onClick={() => save.mutate()}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-[#009ef7] hover:text-[#0086d0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009ef7]/40 disabled:opacity-60">
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex shrink-0 items-center justify-between gap-3 border-y border-slate-100 bg-slate-50 px-4 py-3 text-slate-600 sm:px-6">
          {failed ? 'The recording could not be played.' : 'The recording is not available yet.'}
          {failed ? <button type="button" className="btn-secondary" onClick={() => { setFailed(false); onRetry(); }}>Try again</button> : null}
        </div>
      )}
      {save.error ? <div className="px-4 pt-3 sm:px-6"><Problem of={[save]} all /></div> : null}
      {data.lines.length ? (
        <div ref={box} role="group" aria-label="What was said" tabIndex={0} className="relative space-y-3 px-4 py-5 focus-visible:outline-none sm:px-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {data.lines.map((l, i) => {
            const keya = l.who === 'keya';
            return (
              <div key={i} className={`flex flex-col ${keya ? 'items-start' : 'items-end'}`}>
                <div className="mb-1 flex items-center gap-1 text-xs">
                  <span className={`font-semibold ${keya ? 'text-[#0086d0]' : 'text-slate-700'}`}>{keya ? 'Keya' : shortName(name)}</span>
                  {data.sound && !failed ? <button type="button" aria-label={`Play from ${clock(l.at)}`} title="Play from here" onClick={() => { goTo(l.at); play(); }} className="px-1.5 py-1 tabular-nums text-slate-500 hover:text-[#0086d0] hover:underline">{clock(l.at)}</button>
                    : <span className="px-1.5 py-1 tabular-nums text-slate-500">{clock(l.at)}</span>}
                </div>
                <p lang={hindiLang(l.text)} className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 transition-shadow ${keya ? 'rounded-tl-md bg-slate-100' : 'rounded-tr-md bg-sky-50'} ${i === current ? 'ring-2 ring-[#009ef7]' : ''}`}>{l.text}</p>
              </div>
            );
          })}
        </div>
      ) : <p className="px-4 py-5 text-slate-500 sm:px-6">Nothing was written down for this call.</p>}
    </>
  );
}

/** The sound of a finished call and every word of it. */
export default function CallRecording({ slug, campaignId, personId, callId, name, seconds }: { slug: string; campaignId: string; personId: string; callId: string; name: string; seconds: number }) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['calling', slug, 'recording', callId], queryFn: () => callingApi.recording(slug, campaignId, personId, callId),
    staleTime: 50 * 60_000, gcTime: 50 * 60_000, refetchOnWindowFocus: false, // the address of the sound works for an hour
    refetchInterval: (q) => (q.state.data && !q.state.data.sound && q.state.dataUpdateCount < 12 ? 10_000 : false), // it arrives shortly after the call
  });
  if (isLoading) return <p className="flex items-center gap-2 border-t border-slate-100 px-4 py-5 text-slate-500 sm:px-6"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Loading the recording…</p>;
  if (!data) return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-4 sm:px-6">
      <FieldError>{errorText(error)}</FieldError>
      <button type="button" className="btn-secondary" onClick={() => void refetch()}>Try again</button>
    </div>
  );
  return <Talk data={data} name={name} seconds={seconds} onRetry={() => void refetch()} download={() => callingApi.downloadRecording(slug, campaignId, personId, callId)} />;
}
