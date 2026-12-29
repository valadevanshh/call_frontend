'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, PhoneOff } from 'lucide-react';
import { callingApi } from '@/lib/callingApi';
import { Card, errorText, FieldError, MainButton } from './bits';
import { stopListening } from './listening';
import { stopSample } from './SampleButton';

type Line = { who: 'Keya' | 'You'; text: string };
type Phase = 'idle' | 'connecting' | 'talking' | 'ending';

const problem = (e: unknown) => {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError') return 'Allow the microphone for this website, then try again';
  if (name === 'NotFoundError') return 'No microphone was found';
  if (name === 'NotReadableError') return 'Another program is using the microphone';
  return errorText(e);
};

/** Talk to Keya from the browser with this campaign's own prompt, questions and agent. The sound goes straight to the voice model. */
export default function TestTalk({ slug, campaignId, blocked, onEnd }: { slug: string; campaignId: string; blocked: string | null; onEnd: () => void }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [left, setLeft] = useState(0);
  const live = useRef<{ peer: RTCPeerConnection; mic?: MediaStream; events?: RTCDataChannel; sound: HTMLAudioElement; timers: ReturnType<typeof setTimeout>[] } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const close = () => {
    const now = live.current;
    live.current = null;
    if (!now) return false;
    now.timers.forEach(clearTimeout);
    now.mic?.getTracks().forEach((t) => t.stop());
    now.events?.close();
    now.peer.close();
    now.sound.srcObject = null;
    return true;
  };
  const finish = (why?: string) => {
    if (!close()) return;
    setPhase('idle');
    if (why) setError(why);
    onEnd();
  };
  useEffect(() => () => { close(); }, []);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [lines]);

  const end = () => {
    const now = live.current;
    if (!now) return;
    setPhase('ending');
    // Keya's side reports the final length; do not wait for it forever.
    if (now.events?.readyState === 'open') now.events.send(JSON.stringify({ type: 'session.close' }));
    now.timers.push(setTimeout(() => finish(), 3000));
  };

  const start = async () => {
    stopSample();
    stopListening();
    setError(null);
    setLines([]);
    setPhase('connecting');
    const peer = new RTCPeerConnection();
    const mine: NonNullable<typeof live.current> = { peer, sound: new Audio(), timers: [] };
    live.current = mine;
    const gone = () => live.current !== mine; // left the page or ended while something was loading
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (gone()) return mic.getTracks().forEach((t) => t.stop());
      mine.mic = mic;
      mic.getAudioTracks().forEach((t) => peer.addTrack(t, mic));
      peer.ontrack = (e) => { mine.sound.srcObject = new MediaStream([e.track]); void mine.sound.play().catch(() => undefined); };
      peer.onconnectionstatechange = () => { if (!gone() && peer.connectionState === 'failed') finish('The connection was lost'); };
      const events = peer.createDataChannel('oai-events');
      mine.events = events;
      events.onmessage = ({ data }) => {
        if (gone()) return;
        const e = JSON.parse(String(data)) as { type: string; delta?: string };
        if (e.type === 'session.closed') return finish();
        const who = e.type === 'session.output_transcript.delta' ? 'Keya' : e.type === 'session.input_transcript.delta' ? 'You' : null;
        if (who && e.delta) setLines((all) => (all.at(-1)?.who === who ? [...all.slice(0, -1), { who, text: all.at(-1)!.text + e.delta }] : [...all, { who, text: e.delta! }]));
      };
      await peer.setLocalDescription(await peer.createOffer());
      if (peer.iceGatheringState !== 'complete') {
        await new Promise<void>((done) => {
          const t = setTimeout(done, 2500);
          peer.onicegatheringstatechange = () => { if (peer.iceGatheringState === 'complete') { clearTimeout(t); done(); } };
        });
      }
      if (gone()) return;
      const { answer, longest_seconds } = await callingApi.testTalk(slug, campaignId, peer.localDescription!.sdp);
      if (gone()) return;
      await peer.setRemoteDescription({ type: 'answer', sdp: answer });
      setLeft(longest_seconds);
      setPhase('talking');
      const until = Date.now() + longest_seconds * 1000;
      const tick = () => {
        if (gone()) return;
        const rest = Math.max(0, Math.round((until - Date.now()) / 1000));
        setLeft(rest);
        if (rest === 0) finish(); else mine.timers.push(setTimeout(tick, 1000));
      };
      tick();
    } catch (e) {
      if (gone()) return;
      close();
      setPhase('idle');
      setError(problem(e));
    }
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-gray-900">Try it yourself</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            {phase === 'connecting' ? 'Connecting…' : phase === 'talking' ? `Answer as the doctor would. ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left` : phase === 'ending' ? 'Ending…' : blocked ?? 'Keya talks to you here, as she will on the phone. About ₹5 a minute from the wallet'}
          </p>
        </div>
        {phase === 'idle'
          ? <MainButton disabled={Boolean(blocked)} onClick={() => void start()}><Mic className="h-4 w-4" aria-hidden />{lines.length ? 'Talk again' : 'Talk to Keya'}</MainButton>
          : <button type="button" className="inline-flex items-center gap-2 bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60" disabled={phase === 'ending'} onClick={() => (phase === 'connecting' ? finish() : end())}><PhoneOff className="h-4 w-4" aria-hidden />End</button>}
      </div>
      <FieldError>{error}</FieldError>
      {lines.length ? (
        <div ref={box} className="mt-4 max-h-[260px] space-y-2 overflow-y-auto border-t border-gray-100 pt-4 text-sm">
          {lines.map((l, i) => <p key={i} className="grid grid-cols-[48px_1fr] gap-2"><span className={l.who === 'Keya' ? 'font-semibold text-[#0086d0]' : 'font-semibold text-gray-500'}>{l.who}</span><span className="text-gray-900">{l.text.trim()}</span></p>)}
        </div>
      ) : null}
    </Card>
  );
}
