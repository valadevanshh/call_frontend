'use client';

import { useSyncExternalStore } from 'react';
import { Loader2, Square, Volume2 } from 'lucide-react';
import { callingApi, type Agent } from '@/lib/callingApi';
import { stopListening } from './listening';

/** One player for the whole page: starting another example stops the first. */
type State = { id: string | null; phase: 'loading' | 'playing' | 'failed' };
let state: State = { id: null, phase: 'loading' };
let audio: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();
const kept = new Map<string, string>(); // agent and version -> address of the sound
const tell = (next: State) => { state = next; listeners.forEach((l) => l()); };

export function stopSample() {
  audio?.pause();
  audio = null;
  if (state.id) tell({ id: null, phase: 'loading' });
}

async function play(id: string, key: string, load: () => Promise<Blob>) {
  stopSample();
  stopListening();
  tell({ id, phase: 'loading' });
  const player = new Audio();
  audio = player;
  try {
    if (!kept.has(key)) kept.set(key, URL.createObjectURL(await load()));
    if (audio !== player) return; // stopped, or another one was started meanwhile
    player.src = kept.get(key)!;
    player.onended = stopSample;
    await player.play();
    if (audio === player) tell({ id, phase: 'playing' });
  } catch {
    if (audio === player) { audio = null; tell({ id, phase: 'failed' }); }
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
    if (!listeners.size) stopSample(); // left the page
  };
};
const START: State = { id: null, phase: 'loading' };

/** The speaker beside an agent's name: a minute of Keya on the phone with a doctor, in this agent's voice and manner. */
export default function SampleButton({ agent, slug, className = '' }: { agent: Agent | undefined; slug?: string; className?: string }) {
  const now = useSyncExternalStore(subscribe, () => state, () => START);
  if (!agent || agent.sample === 'failed') return null;
  const mine = now.id === agent.id;
  const making = agent.sample === 'making';
  const label = making ? `The example of ${agent.label} is being made` : mine && now.phase === 'failed' ? 'It could not be played. Try again' : mine ? `Stop ${agent.label}` : `Hear ${agent.label}`;
  const Icon = making || (mine && now.phase === 'loading') ? Loader2 : mine && now.phase === 'playing' ? Square : Volume2;
  return (
    <button type="button" title={label} aria-label={label} disabled={making}
      onClick={(e) => { e.stopPropagation(); if (mine && now.phase !== 'failed') stopSample(); else void play(agent.id, `${agent.id}:${agent.version}`, () => callingApi.sample(agent, slug)); }}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition disabled:cursor-default disabled:opacity-60 ${mine && now.phase === 'playing' ? 'border-[#009ef7] bg-[#009ef7] text-white' : mine && now.phase === 'failed' ? 'border-red-300 text-red-600' : 'border-slate-200 bg-white text-[#0086d0] hover:border-[#009ef7] hover:bg-sky-50'} ${className}`}>
      <Icon className={`h-4 w-4 ${Icon === Loader2 ? 'animate-spin' : ''}`} aria-hidden />
    </button>
  );
}

/** One sentence in a voice, before any agent has it. */
export function VoiceButton({ id, name, ready, of }: { id: string; name: string; ready: boolean; of: { provider: string; model: string; voice: string } }) {
  const now = useSyncExternalStore(subscribe, () => state, () => START);
  const mine = now.id === id;
  const label = !ready ? `${name} cannot be played yet` : mine && now.phase === 'failed' ? 'It could not be played. Try again' : mine ? `Stop ${name}` : `Hear ${name}`;
  const Icon = mine && now.phase === 'loading' ? Loader2 : mine && now.phase === 'playing' ? Square : Volume2;
  return (
    <button type="button" title={label} aria-label={label} disabled={!ready}
      onClick={() => { if (mine && now.phase !== 'failed') stopSample(); else void play(id, id, () => callingApi.voiceSample(of)); }}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition disabled:cursor-default disabled:opacity-40 ${mine && now.phase === 'playing' ? 'border-[#009ef7] bg-[#009ef7] text-white' : mine && now.phase === 'failed' ? 'border-red-200 text-red-600' : 'border-slate-200 bg-white text-slate-600 hover:border-[#009ef7] hover:text-[#009ef7]'}`}>
      <Icon className={`h-4 w-4 ${Icon === Loader2 ? 'animate-spin' : ''}`} aria-hidden />
    </button>
  );
}
