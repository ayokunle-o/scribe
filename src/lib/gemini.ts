// Talks to Google's Gemini API directly from the device, with the user's own key.
// The key goes in a request header (not the URL), so it never lands in logs or browser history.
import type { ModelChoice, Style } from './types';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

/** The two choices Scribe offers. Each lists models in order of preference, all with a free tier (most users' keys are free).
 *  Scribe uses the first one the user's key can see and falls back down the list if Google refuses it.
 *  When Google moves on, put the new IDs at the front; nothing else needs to change. */
export const MODELS: Record<ModelChoice, { candidates: string[]; label: string; hint: string }> = {
  best: { candidates: ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-2.5-flash'], label: 'Best reading', hint: 'Reads messy handwriting best.' },
  fast: { candidates: ['gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'], label: 'Faster', hint: 'Quicker, with higher free limits. A little less accurate.' },
};

/** Lists the models this key can call. Costs nothing and uses no quota, so it doubles as the key check. */
export async function listModels(key: string, signal?: AbortSignal): Promise<string[]> {
  const ids: string[] = [];
  let token = '';
  for (let i = 0; i < 5; i++) {
    const r = await call(`models?pageSize=200${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`, key, { method: 'GET' }, signal);
    for (const m of r?.models ?? []) if ((m.supportedGenerationMethods ?? ['generateContent']).includes('generateContent')) ids.push(String(m.name).replace(/^models\//, ''));
    token = r?.nextPageToken ?? '';
    if (!token) break;
  }
  return ids;
}

/** The order to try models in: the chosen kind first, then the other kind as a last resort (quotas are per model).
 *  When we know what the key can see, only those models are tried. */
export function modelOrder(choice: ModelChoice, available: string[] | null): string[] {
  const other: ModelChoice = choice === 'best' ? 'fast' : 'best';
  const all = [...MODELS[choice].candidates, ...MODELS[other].candidates];
  if (!available?.length) return all;
  const seen = all.filter((id) => available.includes(id));
  return seen.length ? seen : all;
}

export type GeminiErrorKind = 'key' | 'quota' | 'model' | 'busy' | 'offline' | 'blocked' | 'unreadable' | 'too-big' | 'cancelled' | 'unknown';

export class GeminiError extends Error {
  constructor(public kind: GeminiErrorKind, message: string, public detail = '') { super(message); }
}

/** What each error means to the person using the app, and what they can do about it. */
export const ERROR_COPY: Record<GeminiErrorKind, { title: string; body: string }> = {
  key: { title: 'Your Gemini key didn’t work', body: 'It may have been mistyped, deleted or restricted. Check it in Settings.' },
  quota: { title: 'You’ve hit Gemini’s limit for now', body: 'Every model your key can use is at its free limit (a set number of requests a minute and a day). Wait a minute and try again.' },
  model: { title: 'That model isn’t available to your key', body: 'Try the other model in Settings.' },
  busy: { title: 'Gemini is busy', body: 'Google’s servers didn’t answer this time. Try again in a moment.' },
  offline: { title: 'You’re offline', body: 'Reading handwriting needs a connection. Your pages are saved; try again when you’re back online.' },
  blocked: { title: 'Gemini declined to read this', body: 'Its safety filter stopped the request. Try fewer pages, or a different style.' },
  unreadable: { title: 'Nothing came back', body: 'Gemini returned no usable text. Try clearer pictures, better light, or one page at a time.' },
  'too-big': { title: 'Too much in one go', body: 'Split the pages into smaller batches and try again.' },
  cancelled: { title: 'Stopped', body: 'Nothing was sent to your notes.' },
  unknown: { title: 'Something went wrong', body: 'Try again. If it keeps happening, the details below will help.' },
};

export interface ReadResult {
  title: string;
  transcription: string;
  organized: string;
  summary: string[];
  tags: string[];
  unclear: string;
}

const SHARED = `If there is more than one image, each has a "PAGE X OF Y" label in its top-left corner. Read them strictly in that order and treat them as one continuous document.
Physical line breaks caused by the width of the paper are not intentional: join wrapped lines into continuous sentences. Start a new paragraph only where the writer clearly started a new thought.
If diagrams, tables or formulas are present, capture every label, number, variable and expression exactly as written, including superscripts and subscripts (write x²y, not x^2y).
Leave the stamped "PAGE X OF Y" labels out of the text.
In every text field, use real line breaks: put each heading, paragraph and list item on its own line, with a blank line between paragraphs and sections. Never run a heading, its text and a list together on one line.`;

const TRANSLATE = `If the notes contain words or phrases in a language other than English (including Yoruba, Igbo, Hausa, Pidgin or any other language), keep them as written and add an English translation in parentheses after each one.`;

const PROMPTS: Record<Style, string> = {
  verbatim: `You transcribe handwriting. Copy the notes exactly as written. Do not correct, rephrase, expand or improve anything: keep every word, abbreviation, shorthand, misspelling and symbol.
${SHARED}

Fields:
- title: a short topic title, 8 words at most.
- transcription: every word exactly as written, wrapped lines joined into sentences.
- organized: the same words as the transcription, grouped into paragraphs (plain text, no Markdown).
- summary: 3 direct quotes from the notes that carry the main points.
- tags: up to 4 short lowercase topic tags.
- unclear: list any words you could not read with confidence, quoting your best guess, or an empty string.`,

  clean: `You transcribe handwriting. Your job is to read and transcribe, not to rewrite. The writer's own words, voice and phrasing must be kept exactly. Never swap their words for cleaner or more formal ones.
${SHARED}
${TRANSLATE}

Fields:
- title: a short topic title, 8 words at most.
- transcription: the handwriting transcribed as-is, keeping the writer's exact words and structure.
- organized: the transcription formatted in Markdown for readability: # for one main heading, ## only where the notes clearly change topic, **bold** for key terms. Use the writer's exact words throughout; do not rewrite or paraphrase any sentence. Personal, narrative or journal writing stays as flowing paragraphs. Study or factual notes use bullet lists.
- summary: 3 brief points, each using the writer's own words.
- tags: up to 4 short lowercase topic tags.
- unclear: list any words you could not read with confidence, quoting your best guess, or an empty string.`,

  structured: `You edit handwritten notes into a polished document. Aim for clarity and usefulness: reorganise, rewrite and fill obvious gaps in reasoning, while staying true to the writer's ideas. Do not invent facts.
${SHARED}
${TRANSLATE}

Fields:
- title: a clear, descriptive title, 8 words at most.
- transcription: a clean, readable transcription of what was written, with obvious errors corrected and abbreviations expanded.
- organized: a fully restructured Markdown document: # for the title, ## for logical sections (group related ideas even if they were scattered), **bold** for key terms, bullet lists for items, numbered lists where order matters, short paragraphs for explanations. Describe any diagrams and list their labels exactly as written.
- summary: 3 polished key takeaways.
- tags: up to 4 short lowercase topic tags.
- unclear: describe any unclear areas or assumptions you made, or an empty string.`,
};

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    transcription: { type: 'STRING' },
    organized: { type: 'STRING' },
    summary: { type: 'ARRAY', items: { type: 'STRING' } },
    tags: { type: 'ARRAY', items: { type: 'STRING' } },
    unclear: { type: 'STRING' },
  },
  required: ['title', 'transcription', 'organized', 'summary', 'tags', 'unclear'],
  propertyOrdering: ['title', 'transcription', 'organized', 'summary', 'tags', 'unclear'],
};

async function call(path: string, key: string, init: RequestInit = {}, signal?: AbortSignal): Promise<any> {
  if (!navigator.onLine) throw new GeminiError('offline', 'offline');
  let res: Response;
  try {
    res = await fetch(`${BASE}/${path}`, { ...init, signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, ...(init.headers ?? {}) } });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new GeminiError('cancelled', 'cancelled');
    throw new GeminiError(navigator.onLine ? 'busy' : 'offline', (e as Error).message);
  }
  let body: any = null;
  try { body = await res.json(); } catch { /* empty or non-JSON body */ }
  if (res.ok) return body;
  const msg: string = body?.error?.message ?? `HTTP ${res.status}`;
  const status: string = body?.error?.status ?? '';
  const reasons = JSON.stringify(body?.error?.details ?? '');
  if (res.status === 400 && /API_KEY_INVALID|API key/i.test(reasons + msg)) throw new GeminiError('key', msg);
  if (res.status === 401 || res.status === 403 || status === 'PERMISSION_DENIED' || status === 'UNAUTHENTICATED') throw new GeminiError('key', msg);
  if (res.status === 429 || status === 'RESOURCE_EXHAUSTED') throw new GeminiError('quota', msg);
  if (res.status === 404 || status === 'NOT_FOUND') throw new GeminiError('model', msg);
  if (res.status === 413 || /too large|exceeds|payload/i.test(msg)) throw new GeminiError('too-big', msg);
  if (res.status >= 500) throw new GeminiError('busy', msg);
  throw new GeminiError('unknown', msg);
}


/** A loose sanity check only (catches pasting the wrong thing). Google changes its key formats (older keys start with
 *  "AIza", newer ones with "AQ." and contain dots), so the real test is asking Google, in listModels. */
export const looksLikeKey = (k: string) => /^[A-Za-z0-9._\-]{20,512}$/.test(k.trim());

/** Tries each model in turn when Google says a model doesn't exist for this key or is out of quota. */
export async function readWithFallback(opts: { key: string; models: string[]; style: Style; pages: string[]; signal?: AbortSignal }): Promise<ReadResult & { model: string }> {
  let last: unknown;
  for (const model of opts.models) {
    try { return { ...(await readPages({ ...opts, model })), model }; }
    catch (e) {
      last = e;
      const g = e as GeminiError;
      // Quotas are per model, so a model that's out of free requests is worth swapping for the next one.
      if (!(g instanceof GeminiError) || !(g.kind === 'model' || g.kind === 'quota')) throw e;
    }
  }
  throw last;
}

/** Sends the pages (base64 JPEGs, already numbered) and returns the note. */
export async function readPages(opts: { key: string; model: string; style: Style; pages: string[]; signal?: AbortSignal }): Promise<ReadResult> {
  const parts: any[] = opts.pages.map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } }));
  parts.push({ text: PROMPTS[opts.style] });
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: opts.style === 'structured' ? 0.4 : 0.1 },
  };
  const data = await call(`models/${encodeURIComponent(opts.model)}:generateContent`, opts.key, { method: 'POST', body: JSON.stringify(body) }, opts.signal);

  if (data?.promptFeedback?.blockReason) throw new GeminiError('blocked', data.promptFeedback.blockReason);
  const cand = data?.candidates?.[0];
  const reason: string = cand?.finishReason ?? '';
  if (/SAFETY|RECITATION|PROHIBITED|BLOCKLIST|SPII/.test(reason)) throw new GeminiError('blocked', reason);
  const raw: string = (cand?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
  if (!raw.trim()) throw new GeminiError('unreadable', reason || 'empty');
  return parse(raw, reason);
}

/** Gemini sometimes returns the whole Markdown note on one line ("# Title ## Section - item - item").
 *  When a note has almost no line breaks, put them back before headings and list items. Normal notes pass through untouched. */
export function unflatten(md: string): string {
  if (!md || md.split('\n').length - 1 > md.length / 400) return md;
  let s = md.replace(/\\n/g, '\n');
  s = s.replace(/[ \t]+(#{1,6}) (?=\S)/g, '\n\n$1 ');                                        // headings
  s = s.replace(/(^#{1,6} [^\n]*?[^\s#])[ \t]+(?=[-*] |\d+\. |\*\*)/gm, (m, h) => h.length > 90 ? m : `${h}\n\n`); // text after a short heading
  s = s.replace(/([.!?:;)\]"’”*])[ \t]+([-*]|\d+\.) (?=\S)/g, '$1\n$2 ');                       // list items after a sentence
  s = s.replace(/(^#{1,6} [^\n]*)\n(?=[-*] |\d+\. )/gm, '$1\n\n');
  return s.trim();
}

/** The schema makes Gemini return JSON; this still copes with code fences or a truncated answer. */
export function parse(raw: string, reason = ''): ReadResult {
  let s = raw.replace(/```(?:json)?/gi, '').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a !== -1 && b > a) s = s.slice(a, b + 1);
  let p: any;
  try { p = JSON.parse(s); } catch {
    try { p = JSON.parse(s.replace(/,(\s*[}\]])/g, '$1')); } catch {
      throw new GeminiError('unreadable', reason === 'MAX_TOKENS' ? 'The answer was cut off (too many pages at once).' : 'Could not parse the answer.', raw.slice(0, 400));
    }
  }
  const arr = (v: unknown) => (Array.isArray(v) ? v : v ? String(v).split('\n') : []).map((x) => String(x).trim()).filter(Boolean);
  const str = (v: unknown) => (v == null ? '' : String(v)).trim();
  const out: ReadResult = {
    title: str(p.title) || 'Untitled note',
    transcription: str(p.transcription),
    organized: unflatten(str(p.organized ?? p.organized_text)),
    summary: arr(p.summary),
    tags: arr(p.tags).map((t) => t.toLowerCase().replace(/^#/, '')).slice(0, 6),
    unclear: str(p.unclear ?? p.confidence_notes),
  };
  if (!out.organized && !out.transcription) throw new GeminiError('unreadable', 'No text in the answer.');
  if (!out.organized) out.organized = out.transcription;
  if (!out.transcription) out.transcription = out.organized;
  return out;
}
