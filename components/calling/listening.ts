'use client';

import { callingApi, CallingError } from '@/lib/callingApi';

/**
 * Hearing one call live. There is one listener for the whole page: starting another one stops the first.
 * The sound and the words come from the backend WebSocket live-listen hub. The address the backend gives opens this one call only.
 */
export type Line = { who: 'keya' | 'them'; text: string };
export type Listening = {
  personId: string;
  /** Known once the backend has let us in. */
  callId: string | null;
  phase: 'connecting' | 'listening' | 'paused' | 'ended' | 'failed';
  lines: Line[];
  seconds: number;
  /** Minutes left today for everybody together. */
  minutesLeft: number | null;
  error: string | null;
  muted: boolean;
};

type Message = { kind: 'so_far'; part: number; of: number; lines: Line[] } | ({ kind: 'text' } & Line) | { kind: 'end' };
type Session = {
  slug: string; campaignId: string; personId: string; listenId?: string; socket?: WebSocket; sound: Sound | null;
  timer?: ReturnType<typeof setInterval>; startedAt: number; longest: number;
  parts: Line[] | null; nextPart: number; tail: Line[];
};

let state: Listening | null = null;
let live: Session | null = null;
const listeners = new Set<() => void>();
const show = (next: Listening | null) => { state = next; listeners.forEach((l) => l()); };
const change = (some: Partial<Listening>) => { if (state) show({ ...state, ...some }); };

export const listeningNow = () => state;
export const subscribeListening = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

// ---- sound ----

const RATE = 8000; // the phone's own rate. At another rate each small piece is converted by itself and the joins click
const BUFFER = 1.2; // seconds kept ready, so late sound is not heard as a gap
const AGAIN = 0.6; // kept ready after it ran dry
const LATE = 2; // how much later than the buffer it may get before the oldest sound is skipped

/** G.711 mu-law: one byte is one sample. */
const ULAW = Float32Array.from({ length: 256 }, (_, i) => {
  const u = ~i & 0xff;
  const size = ((((u & 0x0f) << 3) + 0x84) << ((u & 0x70) >> 4)) - 0x84;
  return (u & 0x80 ? -size : size) / 32768;
});

class Sound {
  private readonly context: AudioContext;
  private readonly volume: GainNode;
  private readonly waiting = new Set<AudioBufferSourceNode>();
  private next = 0;

  /** Make it inside the click: browsers allow sound only then. */
  constructor() {
    this.context = new AudioContext({ sampleRate: RATE, latencyHint: 'playback' });
    this.volume = this.context.createGain();
    this.volume.connect(this.context.destination);
    this.resume();
  }

  resume() { void this.context.resume().catch(() => undefined); }
  mute(muted: boolean) { this.volume.gain.value = muted ? 0 : 1; }

  /** Pieces come in order and each starts where the last one ends, never before it. */
  add(bytes: Uint8Array) {
    if (!bytes.length) return;
    const now = this.context.currentTime;
    if (this.next > now + BUFFER + LATE) {
      this.waiting.forEach((s) => s.stop());
      this.waiting.clear();
      this.next = 0;
    }
    if (this.next < now || !this.next) this.next = Math.ceil((now + (this.next ? AGAIN : BUFFER)) * RATE) / RATE;
    const buffer = this.context.createBuffer(1, bytes.length, RATE);
    buffer.copyToChannel(Float32Array.from(bytes, (b) => ULAW[b]!), 0);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.volume);
    source.onended = () => { this.waiting.delete(source); };
    source.start(this.next);
    this.waiting.add(source);
    this.next += buffer.duration;
  }

  /** `playOut` lets the last words be heard. */
  close(playOut: boolean) {
    const rest = playOut && this.context.state === 'running' ? Math.max(0, this.next - this.context.currentTime) : 0;
    setTimeout(() => { void this.context.close().catch(() => undefined); }, rest * 1000);
  }
}

const makeSound = () => { try { return new Sound(); } catch { return null; } }; // the words also work without sound

// ---- one listening ----

const secondsOf = (s: Session) => (s.startedAt ? Math.min(s.longest, Math.max(0, (Date.now() - s.startedAt) / 1000)) : 0);

function report(s: Session) {
  if (!s.listenId) return;
  callingApi.stopListening(s.slug, s.campaignId, s.personId, s.listenId, Math.ceil(secondsOf(s)));
  s.listenId = undefined;
}

/** Ends the connection and says how long it was. The words stay on the screen until `show(null)`. */
function close(s: Session, playOut = false) {
  if (live === s) live = null;
  clearInterval(s.timer);
  s.socket?.close();
  s.sound?.close(playOut);
  report(s);
}

function finish(s: Session, phase: 'paused' | 'ended' | 'failed', error: string | null = null) {
  if (live !== s) return;
  const seconds = Math.floor(secondsOf(s));
  close(s, phase !== 'failed');
  change({ phase, error, seconds });
}

export function stopListening() {
  if (live) close(live);
  if (state) show(null);
}

/** Neighbouring words of the same person are one line. */
const add = (lines: Line[], { who, text }: Line): Line[] =>
  lines.at(-1)?.who === who ? [...lines.slice(0, -1), { who, text: lines.at(-1)!.text + text }] : [...lines, { who, text }];

function words(s: Session, m: Message) {
  if (m.kind === 'end') return finish(s, 'ended');
  if (m.kind === 'text') {
    if (s.parts) s.tail.push(m);
    return change({ lines: add(state?.lines ?? [], m) });
  }
  if (m.kind !== 'so_far') return;
  if (m.part === 1) { s.parts = []; s.nextPart = 1; s.tail = []; }
  if (!s.parts || m.part !== s.nextPart) return; // joined in the middle: our own copy is on its way
  s.parts.push(...m.lines);
  s.nextPart += 1;
  if (m.part < m.of) return;
  change({ lines: [...s.parts, ...s.tail].reduce(add, []) });
  s.parts = null;
}

/** Sound is a binary message, everything else is JSON. */
function receive(s: Session, data: unknown) {
  if (live !== s) return;
  if (state?.phase === 'connecting') change({ phase: 'listening' });
  try {
    if (data instanceof ArrayBuffer) s.sound?.add(new Uint8Array(data));
    else words(s, JSON.parse(String(data)) as Message);
  } catch {
    // One damaged message must not end the listening.
  }
}

/** Call it directly from the click. With `more` the words so far stay on the screen. */
export async function startListening(slug: string, campaignId: string, personId: string, more = false) {
  if (live?.personId === personId) return;
  const before = more && state?.personId === personId ? state : null;
  if (live) close(live);
  const s: Session = { slug, campaignId, personId, sound: makeSound(), startedAt: 0, longest: 300, parts: null, nextPart: 1, tail: [] };
  live = s;
  const muted = before?.muted ?? false;
  s.sound?.mute(muted);
  show({ personId, callId: null, phase: 'connecting', lines: before?.lines ?? [], seconds: 0, minutesLeft: null, error: null, muted });
  try {
    const pass = await callingApi.listen(slug, campaignId, personId);
    s.listenId = pass.listen_id;
    s.longest = pass.seconds;
    if (live !== s) return report(s); // stopped while the pass was on its way
    s.startedAt = Date.now();
    change({ minutesLeft: pass.minutes_left_today, callId: pass.call_id });
    s.timer = setInterval(() => {
      const seconds = secondsOf(s);
      if (seconds >= s.longest) finish(s, 'paused');
      else change({ seconds: Math.floor(seconds) });
    }, 1000);
    const socket = new WebSocket(pass.url); // plain: a subprotocol would double the size of the sound
    s.socket = socket;
    socket.binaryType = 'arraybuffer';
    socket.onmessage = (e) => receive(s, e.data);
    socket.onclose = () => finish(s, 'failed', 'The connection was lost');
  } catch (e) {
    if (e instanceof CallingError && e.status === 409) finish(s, 'ended', e.message);
    else finish(s, 'failed', e instanceof CallingError ? e.message : 'Could not connect. Try again');
  }
}

/** The page has news of its own: this person is no longer on a call. */
export function callIsOver(personId: string) {
  if (live?.personId === personId && live.startedAt) finish(live, 'ended');
}

export function setMuted(muted: boolean) {
  live?.sound?.mute(muted);
  if (!muted) live?.sound?.resume();
  change({ muted });
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', stopListening);
