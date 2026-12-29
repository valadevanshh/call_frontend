import { apiFetch, apiFetchJson } from '@/lib/http-client';
import { messageFromApiError } from '@/lib/api-errors';

/** Calling campaigns: the shapes of agenda-backend's app/api/routes/calling.py. Money is whole paise. */

export type FieldType = 'text' | 'number' | 'date' | 'time' | 'yes_no' | 'one' | 'many';

export type CallField = {
  /** Set by the backend. Kept on edits: answers are stored under it. */
  key?: string;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
  ask?: string;
};

export type CallRules = {
  hours: string[];
  days: string[];
  tries_per_day: number;
  hours_between_tries: number;
  stop_after_tries: number;
  after_hang_up: 'again' | 'team';
  after_giving_up: 'team' | 'nothing';
  longest_call_minutes: number;
  calls_at_once: number;
};

export type CampaignStatus =
  | 'draft' | 'waiting_approval' | 'approved' | 'running' | 'paused' | 'finished' | 'cancelled';

export type Campaign = {
  id: string;
  name: string;
  description: string;
  made_from: string | null;
  /** Business department of a default template, e.g. Sales, Finance, HR. */
  department?: string | null;
  spoken_name: string;
  status: CampaignStatus;
  status_note: string | null;
  agent_id: string | null;
  agent_label: string | null;
  prompt: string;
  fields: CallField[];
  rules: CallRules;
  transfer: { name: string; phone: string }[];
  spent_paise: number;
  /** Was on hold and asks a super admin to start again. */
  restart: boolean;
  starts_on: string | null;
  submitted_by_name: string | null;
  people: number;
  finished: number;
  on_call: number;
  with_team: number;
  stopped: number;
  waiting: number;
  paise_per_person: number;
  needed_paise: number;
  at_most_paise: number;
};

export type WaitingCampaign = Campaign & {
  project_name: string;
  project_slug: string;
  call_balance_paise: number | null;
};

export type AgentStyle = {
  reply_timing: string; pace: string; length: string; tone: string; expression: string; language: string; languages: string[];
  listening_sounds: string; interruptions: string; confirm: string; pause_after_hello: number; silence_seconds: number; extra: string;
};

export type Agent = {
  id: string;
  label: string;
  provider: string;
  model: string;
  voice: string;
  personality: string;
  best_for: string;
  style: AgentStyle;
  is_active: boolean;
  /** The example conversation; `version` changes with the agent. */
  sample: 'ready' | 'making' | 'failed';
  version: number;
};

export type ListPerson = {
  source?: 'contact' | 'project_doctor' | 'project_sponsor' | 'excel';
  source_id: string | null;
  name: string;
  phone: string | null;
  phones: string[];
  city: string | null;
  role: string | null;
  speciality: string | null;
  /** Where they stand in the project. Anyone can be called, confirmed or not. */
  status?: string | null;
  company: string | null;
  details?: Record<string, string>;
  state: 'ready' | 'no_number' | 'wrong_number' | 'same_number' | 'asked_not';
  note: string;
};

export type Answer = { value: unknown; status: 'confirmed' | 'unsure' | 'not_answered'; note?: string };

export type CampaignPerson = {
  id: string;
  /** The newest call, also while it is still going on. */
  call_id: string | null;
  name: string;
  phones: string[];
  state: string;
  tries: number;
  next_call_at: string | null;
  details: Record<string, string>;
  answers: Record<string, Answer>;
  summary: string | null;
  checks: string[];
};

export type PeopleGroup = 'waiting' | 'retry' | 'more' | 'waits' | 'on_call' | 'finished' | 'to_check' | 'with_team' | 'gave_up' | 'refused' | 'wrong_number';

export type PersonCall = {
  id: string;
  /** The answers could not be read yet. They come later by themselves. */
  reading: boolean;
  at: string;
  result: string | null;
  summary: string | null;
  seconds: number | null;
  costPaise: number | null;
  phone: string | null;
  /** They wanted to speak to the team: whether that worked. */
  transfer?: 'connected' | 'not_connected' | null;
  error: string | null;
  /** Someone picked up, so there is a recording and what was said. */
  recorded: boolean;
};
/** `at` is in seconds from the start of the call. `sound` works for an hour. */
export type CallRecording = { lines: { who: 'keya' | 'them'; at: number; text: string }[]; sound: string | null; can_download: boolean };

/** One thing to do. `kind` is empty for what was written before 28 December 2026: there the text says it all. */
export type TodoPoint = {
  task: string;
  id: string;
  kind: 'call' | 'send' | 'check' | 'arrange' | null;
  text: string;
  campaign_id: string;
  urgent: boolean;
  done_at: string | null;
  /** Empty when that user has been removed. */
  done_by: string | null;
};
/** Everybody with the same phone is one person, in all campaigns. */
export type TodoPerson = {
  phone: string | null;
  name: string;
  other_names: string[];
  urgent: boolean;
  at: string;
  why: string;
  /** The newest first. person_id: this person in that campaign. */
  campaigns: { id: string; name: string; person_id: string }[];
  items: TodoPoint[];
};

export type Overview = {
  campaigns: Campaign[];
  defaults: Campaign[];
  agents: Agent[];
  /** People with something open on the to-do list. */
  tasks: number;
  balance_paise: number | null;
};

export type CampaignPage = { campaign: Campaign; missing: string[]; balance_paise: number | null; can_download: boolean; can_approve: boolean };

export type WalletPage = {
  balance_paise: number | null;
  needed_paise: number;
  history: { kind: 'top_up' | 'campaign'; amount_paise: number; title: string; who: string | null; at: string }[];
};

export type AdminOverview = {
  campaigns: WaitingCampaign[];
  agents: Agent[];
  defaults: Campaign[];
  services: CallService[];
  wallets: { project_id: string; name: string; slug: string; balance_paise: number | null; spent_paise: number }[];
};

/** `sample`: it can be played. `gone`: its company no longer has it, but an agent still does. */
export type CallVoice = { id: string; label: string; language?: string; about?: string; sample?: boolean; gone?: boolean };

export type CallService = {
  id: string;
  kind: 'voice' | 'phone' | 'text';
  provider: string;
  label: string;
  secret_last4: string | null;
  status: 'unchecked' | 'ready' | 'failing' | 'off';
  status_note: string | null;
  balance: { amount?: number; currency?: string; source?: string } | null;
  checked_at: string | null;
  /** `languages`: what the model speaks, as in AgentStyle. */
  catalog: { model: string; label: string; languages?: string[]; voices: CallVoice[] }[];
};

const base = (slug: string) => `/api/projects/${encodeURIComponent(slug)}/calling`;

/** field says where on the page the message belongs; without one it is about the whole page. */
export class CallingError extends Error {
  constructor(message: string, readonly field: string | null = null, readonly status: number | null = null) {
    super(message);
  }
}

async function failure(res: Response, fallback = 'That did not work. Try again'): Promise<CallingError> {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string; field?: string } } | null;
  const field = typeof body?.error === 'object' ? body.error?.field ?? null : null;
  return new CallingError(messageFromApiError(body, fallback), field, res.status);
}

async function send<T>(path: string, method: string, body?: unknown): Promise<T> {
  const res = await apiFetch(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  if (!res.ok) throw await failure(res);
  return (await res.json()) as T;
}

/** For answers without a body (204), where apiFetchJson would try to read one. */
async function succeed(request: Promise<Response>): Promise<void> {
  const res = await request;
  if (!res.ok) throw await failure(res);
}

export const LOGS_PAGE = 25;
export type LogState = 'live' | 'queued' | 'success' | 'failed';
/** `at` is when it was called, or will be. Empty while a campaign is paused, and for a live call. */
export type CallLog = {
  id: string; state: LogState; ended: boolean; phone: string | null; at: string | null;
  name: string | null; campaign_id: string; campaign: string;
  /** Empty when the campaign or the person has been removed. */
  person_id: string | null;
  /** Of a finished call. error is what the phone network or our own service said. */
  result: string | null; error: string | null; ended_by: string | null;
};
export type LogPage = { counts: Record<LogState, number>; campaigns: { id: string; name: string; calls: number }[]; calls: CallLog[] };

export const callingApi = {
  overview: (slug: string) => apiFetchJson<Overview>(base(slug)),
  peopleOptions: (slug: string) => apiFetchJson<{ people: ListPerson[] }>(`${base(slug)}/people-options`),
  checkRows: (slug: string, rows: { name: string; phone: string; details: Record<string, string> }[]) =>
    send<{ people: ListPerson[] }>(`${base(slug)}/check-rows`, 'POST', { rows }),
  wallet: (slug: string) => apiFetchJson<WalletPage>(`${base(slug)}/wallet`),
  logs: (slug: string, state: LogState | '', campaign: string, offset: number) => apiFetchJson<LogPage>(`${base(slug)}/logs?state=${state}&campaign=${campaign}&limit=${LOGS_PAGE}&offset=${offset}`),
  tasks: (slug: string, done: boolean) => apiFetchJson<{ people: TodoPerson[] }>(`${base(slug)}/tasks?done=${done}`),
  /** Final: a point that is done stays done, with the name and the time. */
  tickTasks: (slug: string, items: Pick<TodoPoint, 'task' | 'id'>[]) =>
    succeed(apiFetch(`${base(slug)}/tasks/tick`, { method: 'POST', body: JSON.stringify({ items: items.map(({ task, id }) => ({ task, id })) }) })),

  create: (slug: string, body: { name?: string; copy_of?: string }) =>
    send<CampaignPage>(`${base(slug)}/campaigns`, 'POST', body),
  campaign: (slug: string, id: string) => apiFetchJson<CampaignPage>(`${base(slug)}/campaigns/${id}`),
  update: (slug: string, id: string, body: Partial<Omit<Campaign, 'rules'>> & { rules?: Partial<CallRules> }) =>
    send<CampaignPage>(`${base(slug)}/campaigns/${id}`, 'PATCH', body),
  /** Hands the browser's offer to Keya and returns her answer. Takes a few seconds. */
  testTalk: (slug: string, id: string, sdp: string) => send<{ answer: string; longest_seconds: number }>(`${base(slug)}/campaigns/${id}/test`, 'POST', { sdp }),
  /** A pass to hear this person's call. The address works for one minute and for this call only. */
  listen: (slug: string, id: string, personId: string) =>
    send<{ url: string; call_id: string; listen_id: string; seconds: number; minutes_left_today: number }>(`${base(slug)}/campaigns/${id}/people/${personId}/listen`, 'POST'),
  /** Also sent while the page closes, so nobody waits for the answer. */
  stopListening: (slug: string, id: string, personId: string, listenId: string, seconds: number) =>
    void apiFetch(`${base(slug)}/campaigns/${id}/people/${personId}/listen/${listenId}/stop`, { method: 'POST', body: JSON.stringify({ seconds }), keepalive: true }).catch(() => undefined),
  /** Without a project it is the super admin's address. */
  sample: async (agent: Agent, slug?: string): Promise<Blob> => {
    const res = await apiFetch(slug ? `${base(slug)}/agents/${agent.id}/sample?v=${agent.version}` : `/api/admin/calling/agents/${agent.id}/sample?v=${agent.version}`);
    if (!res.ok) throw await failure(res);
    return res.blob();
  },
  voiceSample: async (of: { provider: string; model: string; voice: string }): Promise<Blob> => {
    const res = await apiFetch(`/api/admin/calling/voices/sample?${new URLSearchParams({ provider: of.provider, model: of.model, voice: of.voice })}`);
    if (!res.ok) throw await failure(res);
    return res.blob();
  },
  remove: (slug: string, id: string) => succeed(apiFetch(`${base(slug)}/campaigns/${id}`, { method: 'DELETE' })),
  setPeople: (
    slug: string,
    id: string,
    body: { source_ids: string[]; rows: { name: string; phone: string; details: Record<string, string> }[]; call_anyway: string[] },
  ) => send<CampaignPage & { left_out: { name: string; state: string; note: string }[] }>(`${base(slug)}/campaigns/${id}/people`, 'PUT', body),
  chosen: (slug: string, id: string) =>
    apiFetchJson<{ people: { source: string; source_id: string | null; name: string; phones: string[]; details: Record<string, string> }[] }>(`${base(slug)}/campaigns/${id}/chosen`),
  people: (slug: string, id: string, q: { limit: number; offset: number; search: string; group: PeopleGroup | '' }) =>
    apiFetchJson<{ people: CampaignPerson[]; total: number; fields: CallField[]; groups: Record<PeopleGroup, number> }>(
      `${base(slug)}/campaigns/${id}/people?${new URLSearchParams({ limit: String(q.limit), offset: String(q.offset), search: q.search, group: q.group })}`,
    ),
  person: (slug: string, id: string, personId: string) =>
    apiFetchJson<{ person: CampaignPerson; fields: CallField[] }>(`${base(slug)}/campaigns/${id}/people/${personId}`),
  personCalls: (slug: string, id: string, personId: string) =>
    apiFetchJson<{ calls: PersonCall[] }>(`${base(slug)}/campaigns/${id}/people/${personId}/calls`),
  recording: (slug: string, id: string, personId: string, callId: string) =>
    apiFetchJson<CallRecording>(`${base(slug)}/campaigns/${id}/people/${personId}/calls/${callId}/recording`),
  /** Super admins only. An MP3, named by the backend after the person and the time of the call. */
  downloadRecording: async (slug: string, id: string, personId: string, callId: string) => {
    const res = await apiFetch(`${base(slug)}/campaigns/${id}/people/${personId}/calls/${callId}/recording/download`);
    if (!res.ok) throw await failure(res, 'The recording could not be downloaded. Try again');
    const name = /filename\*=UTF-8''([^;]+)/.exec(res.headers.get('Content-Disposition') ?? '')?.[1];
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = name ? decodeURIComponent(name) : 'Call recording.mp3';
    a.click();
    URL.revokeObjectURL(url);
  },
  act: (slug: string, id: string, action: 'submit' | 'pause' | 'resume' | 'reopen') =>
    send<CampaignPage>(`${base(slug)}/campaigns/${id}/${action}`, 'POST'),
  excel: async (slug: string, id: string, name: string) => {
    const res = await apiFetch(`${base(slug)}/campaigns/${id}/excel`);
    if (!res.ok) throw await failure(res, 'The Excel file could not be made');
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  },

  admin: () => apiFetchJson<AdminOverview>('/api/admin/calling'),
  decide: (id: string, approve: boolean, note = '') =>
    send<{ ok: true }>(`/api/admin/calling/campaigns/${id}/decision`, 'POST', { approve, note }),
  saveDefault: (id: string | null, body: Partial<Omit<Campaign, 'rules'>>) =>
    send<{ campaign: Campaign }>(`/api/admin/calling/defaults${id ? `/${id}` : ''}`, id ? 'PATCH' : 'POST', body),
  removeDefault: (id: string) => succeed(apiFetch(`/api/admin/calling/defaults/${id}`, { method: 'DELETE' })),
  saveAgent: (id: string | null, body: Partial<Pick<Agent, 'label' | 'personality' | 'best_for' | 'provider' | 'model' | 'voice' | 'style' | 'is_active'>>) =>
    send<{ agent: Agent }>(`/api/admin/calling/agents${id ? `/${id}` : ''}`, id ? 'PATCH' : 'POST', body),
  addMoney: (projectId: string, paise: number, note: string) =>
    send<{ balance_paise: number }>(`/api/admin/calling/wallets/${projectId}`, 'POST', { paise, note }),
  setBalance: (projectId: string, paise: number, was: number, note: string) =>
    send<{ balance_paise: number }>(`/api/admin/calling/wallets/${projectId}`, 'PUT', { paise, was, note }),
};

export const rupees = (paise: number | null | undefined) =>
  `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round((paise ?? 0) / 100))}`;

export function answerText(a: Answer | undefined): string {
  if (!a || a.status === 'not_answered' || a.value == null || a.value === '' || (Array.isArray(a.value) && !a.value.length)) return '';
  const v = typeof a.value === 'boolean' ? (a.value ? 'Yes' : 'No') : Array.isArray(a.value) ? a.value.join(', ') : String(a.value);
  return a.status === 'unsure' ? `${v} (unsure)` : v;
}
