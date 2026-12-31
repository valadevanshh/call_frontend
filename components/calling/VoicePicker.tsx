'use client';

import { useState } from 'react';
import type { CallService, CallVoice } from '@/lib/callingApi';
import { inputClass } from './bits';
import { VoiceButton } from './SampleButton';

export type VoiceChoice = { provider: string; model: string; voice: string };
export type OfferedVoice = VoiceChoice & CallVoice & { company: string; modelLabel: string; speaks: string[] };

export const offeredVoices = (services: CallService[]): OfferedVoice[] =>
  services.filter((s) => s.kind === 'voice' && s.status !== 'off').flatMap((s) => s.catalog.flatMap((m) => m.voices.map((v) => (
    { ...v, provider: s.provider, model: m.model, voice: v.id, company: s.label, modelLabel: m.label, speaks: m.languages ?? ['hindi', 'english'] }))));

export const sameVoice = (a: VoiceChoice, b: VoiceChoice) => a.provider === b.provider && a.model === b.model && a.voice === b.voice;

/** For cards: the voice in a few words, also when its company no longer offers it. */
export const voiceWords = (voices: OfferedVoice[], of: VoiceChoice) => {
  const v = voices.find((x) => sameVoice(x, of));
  if (v) return `${v.label}${v.language ? `, ${v.language}` : ''} (${v.modelLabel})`;
  const voice = of.voice ? of.voice.charAt(0).toUpperCase() + of.voice.slice(1) : 'Unknown voice';
  return `${voice} (${of.model})`;
};

/** Every voice brings its company and model, so nobody chooses those separately. The list comes from the companies, see call-service. */
export default function VoicePicker({ voices, value, onChange }: { voices: OfferedVoice[]; value: VoiceChoice; onChange: (v: VoiceChoice) => void }) {
  const chosen = voices.find((v) => sameVoice(v, value));
  const [language, setLanguage] = useState(chosen?.language ?? '');
  const [model, setModel] = useState('');
  const [search, setSearch] = useState('');
  const [top] = useState(value); // the voice the form opened with comes first, and stays there while others are tried
  const languages = [...new Set(voices.flatMap((v) => v.language ?? []))];
  const models = [...new Map(voices.map((v) => [`${v.provider}/${v.model}`, v.modelLabel]))];
  const words = search.trim().toLowerCase();
  const shown = voices.filter((v) => (!v.gone || v === chosen) && (!language || v.language === language) && (!model || `${v.provider}/${v.model}` === model)
    && (!words || `${v.label} ${v.about ?? ''}`.toLowerCase().includes(words)))
    .sort((a, b) => Number(sameVoice(b, top)) - Number(sameVoice(a, top)));
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium text-slate-700">Voice</legend>
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <div className="grid gap-2 border-b border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
          <select aria-label="Accent of the voice" className={inputClass} value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">All accents</option>{languages.map((l) => <option key={l}>{l}</option>)}
          </select>
          <select aria-label="Model" className={inputClass} value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="">All models</option>{models.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <input aria-label="Search voices" placeholder="Search voices" className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <ul className="max-h-[232px] divide-y divide-slate-100 overflow-y-auto">
          {shown.map((v) => {
            const mine = sameVoice(v, value);
            const id = `${v.provider}/${v.model}/${v.voice}`;
            return (
              <li key={id} className={`flex items-center gap-3 px-3 py-2 text-sm ${mine ? 'bg-sky-50' : 'hover:bg-slate-50'}`}>
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input type="radio" name="voice" className="h-4 w-4 shrink-0 accent-[#009ef7]" checked={mine} onChange={() => onChange({ provider: v.provider, model: v.model, voice: v.voice })} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-slate-900">{v.label}</span>
                    <span className={`block truncate text-xs ${v.gone ? 'text-amber-700' : 'text-slate-500'}`}>{v.gone ? 'No longer offered by its company' : [v.language, v.about].filter(Boolean).join(', ')}</span>
                  </span>
                  <span className="hidden shrink-0 text-xs text-slate-500 sm:block">{v.modelLabel}</span>
                </label>
                <VoiceButton id={id} name={v.label} ready={Boolean(v.sample)} of={v} />
              </li>
            );
          })}
          {!shown.length ? <li className="p-4 text-sm text-slate-500">No voice matches.</li> : null}
        </ul>
        <p className="border-t border-slate-200 px-3 py-2 text-xs text-slate-500" aria-live="polite">
          {shown.length} {shown.length === 1 ? 'voice' : 'voices'}{chosen ? <>. Chosen: <span className="font-medium text-slate-900">{voiceWords(voices, value)}</span></> : null}
        </p>
      </div>
    </fieldset>
  );
}
