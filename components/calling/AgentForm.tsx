'use client';

import type { AgentStyle } from '@/lib/callingApi';
import { Field, FieldError, inputClass } from './bits';

type Choice = [value: string, label: string];
type ChoiceKey = Exclude<keyof AgentStyle, 'pause_after_hello' | 'silence_seconds' | 'extra' | 'language' | 'languages'>;

/** Same list as agenda-backend's STYLE_LANGUAGES. Which ones a voice model speaks comes with the voices. */
const LANGUAGES: Choice[] = [['hindi', 'Hindi'], ['english', 'English'], ['bengali', 'Bengali'], ['gujarati', 'Gujarati'], ['kannada', 'Kannada'],
  ['malayalam', 'Malayalam'], ['marathi', 'Marathi'], ['punjabi', 'Punjabi'], ['tamil', 'Tamil'], ['telugu', 'Telugu']];
const languageName = (id: string) => (id === 'hinglish' ? 'Hinglish' : LANGUAGES.find(([v]) => v === id)?.[1] ?? id);
/** Hinglish is a way of speaking Hindi. */
const starts = (languages: string[]) => languages.flatMap((l) => (l === 'hindi' ? ['hinglish', 'hindi'] : [l]));
const withLanguages = (style: AgentStyle, languages: string[]): Partial<AgentStyle> => ({
  languages, language: starts(languages).includes(style.language) ? style.language : starts(languages)[0] ?? '',
});
/** After another voice is chosen: only what its model speaks stays ticked. */
export const languagesFor = (style: AgentStyle, speaks: string[]): Partial<AgentStyle> => {
  const left = style.languages.filter((l) => speaks.includes(l));
  return withLanguages(style, left.length ? left : speaks.filter((l) => l === 'hindi' || l === 'english'));
};

/** The first choice is the starting value. Same list as agenda-backend's STYLE_CHOICES; call-service carries each one out. */
const CHOICES: Record<ChoiceKey, [string, Choice[]]> = {
  reply_timing: ['Reply speed', [['low', 'Waits patiently'], ['medium', 'Normal'], ['high', 'Answers quickly']]],
  pace: ['Speaking pace', [['normal', 'Normal'], ['slow', 'Slow and clear'], ['fast', 'Brisk (small difference)']]],
  length: ['How much she says', [['short', 'Short'], ['normal', 'Normal'], ['detailed', 'Explains more']]],
  tone: ['Tone', [['neutral', 'Friendly and polite'], ['casual', 'Casual'], ['formal', 'Formal']]],
  expression: ['Expression', [['calm', 'Calm and even'], ['natural', 'Natural'], ['lively', 'Lively']]],
  listening_sounds: ['Listening sounds ("hmm", "ji")', [['few', 'A few'], ['none', 'None'], ['frequent', 'Often']]],
  interruptions: ['When interrupted', [['stop', 'Stops at once'], ['finish', 'Finishes the sentence']]],
  confirm: ['Repeats answers back', [['end', 'At the end'], ['each', 'After each answer'], ['never', 'Only when unclear']]],
};
const GROUPS: [string, ChoiceKey[]][] = [
  ['How she speaks', ['pace', 'length', 'tone', 'expression']],
  ['In the conversation', ['reply_timing', 'interruptions', 'listening_sounds', 'confirm']],
];

export const START_STYLE: AgentStyle = {
  ...(Object.fromEntries(Object.entries(CHOICES).map(([k, [, options]]) => [k, options[0]![0]])) as Record<ChoiceKey, string>),
  language: 'hinglish', languages: ['hindi', 'english'], pause_after_hello: 1, silence_seconds: 45, extra: '',
};

/** What makes this agent different, in a few words for its card. */
export function styleWords(style: AgentStyle): string {
  return [style.languages.map(languageName).join(', '), ...(Object.keys(CHOICES) as ChoiceKey[]).filter((k) => style[k] !== CHOICES[k][1][0]![0])
    .map((k) => {
      const label = CHOICES[k][1].find(([v]) => v === style[k])?.[1];
      return label ? `${CHOICES[k][0]}: ${label}` : '';
    })].filter(Boolean).join(' · ');
}

/** The languages this agent speaks. She begins in one of them and then follows the person, without asking. */
export function LanguageFields({ style, speaks, onChange, errorAt }: { style: AgentStyle; speaks: string[]; onChange: (patch: Partial<AgentStyle>) => void; errorAt: (field: string) => string | null }) {
  const tick = (id: string, on: boolean) => onChange(withLanguages(style, LANGUAGES.map(([v]) => v).filter((v) => (v === id ? on : style.languages.includes(v)))));
  return (
    <fieldset className="border-t border-slate-100 pt-4">
      <legend className="float-left mb-3 w-full text-sm font-semibold text-slate-900">Languages she speaks</legend>
      <div className="clear-both grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5">
        {LANGUAGES.map(([id, label]) => {
          const can = speaks.includes(id);
          return (
            <label key={id} title={can ? undefined : 'This voice does not speak it'} className={`flex items-center gap-2 text-sm ${can ? 'cursor-pointer text-slate-900' : 'text-slate-400'}`}>
              <input type="checkbox" className="h-4 w-4 accent-[#009ef7]" disabled={!can} checked={can && style.languages.includes(id)} onChange={(e) => tick(id, e.target.checked)} />{label}
            </label>
          );
        })}
      </div>
      <FieldError>{style.languages.length ? errorAt('style.languages') : 'Tick at least one language'}</FieldError>
      {style.languages.length ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Begins in" hint={style.languages.length > 1 ? 'Then follows the person' : undefined} error={errorAt('style.language')}>
            <select className={inputClass} value={style.language} onChange={(e) => onChange({ language: e.target.value })}>{starts(style.languages).map((l) => <option key={l} value={l}>{languageName(l)}</option>)}</select>
          </Field>
        </div>
      ) : null}
    </fieldset>
  );
}

export default function StyleFields({ style, onChange, errorAt }: { style: AgentStyle; onChange: (patch: Partial<AgentStyle>) => void; errorAt: (field: string) => string | null }) {
  const number = (key: 'pause_after_hello' | 'silence_seconds', label: string, hint: string, step: number) => (
    <Field label={label} hint={hint} error={errorAt(`style.${key}`)}>
      <input type="number" step={step} className={inputClass} value={Number.isNaN(style[key]) || style[key] == null ? '' : style[key]} onChange={(e) => onChange({ [key]: e.target.valueAsNumber })} />
    </Field>
  );
  return (
    <>
      {GROUPS.map(([title, keys], i) => (
        <fieldset key={title} className="border-t border-slate-100 pt-4">
          <legend className="float-left mb-3 w-full text-sm font-semibold text-slate-900">{title}</legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {keys.map((k) => (
              <Field key={k} label={CHOICES[k][0]} error={errorAt(`style.${k}`)}>
                <select className={inputClass} value={style[k]} onChange={(e) => onChange({ [k]: e.target.value })}>{CHOICES[k][1].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </Field>
            ))}
            {i === 1 ? <>{number('pause_after_hello', 'Pause after hello', 'Seconds, 0 to 3', 0.1)}{number('silence_seconds', 'Hang up after silence', 'Seconds, 15 to 120', 5)}</> : null}
          </div>
        </fieldset>
      ))}
      <Field label="Extra instructions" hint="Optional, one per line" error={errorAt('style.extra')}>
        <textarea className={`${inputClass} min-h-[80px]`} maxLength={1500} value={style.extra} onChange={(e) => onChange({ extra: e.target.value })} />
      </Field>
    </>
  );
}
