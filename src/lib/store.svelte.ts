// The app's state: settings, the notes library, the pages being prepared, and the one reading job that can run at a time.
// All of it lives in IndexedDB on this device.
import * as db from './db';
import { GeminiError, modelOrder, readWithFallback, listModels, type GeminiErrorKind } from './gemini';
import { forRequest, toPage, rotate as rotateImg, warp, type Quad } from './image';
import { uid } from './ui.svelte';
import type { ModelChoice, Note, Page, Style, ThemeChoice } from './types';

interface Settings {
  apiKey: string;
  model: ModelChoice;
  available: string[] | null; // models this key can see, from the last key check
  style: Style;
  theme: ThemeChoice;
  onboarded: boolean;
  persisted: boolean | null;
}
const DEFAULTS: Settings = { apiKey: '', model: 'best', available: null, style: 'clean', theme: 'system', onboarded: false, persisted: null };

export type Job =
  | { state: 'idle' }
  | { state: 'preparing' | 'reading'; pages: number; started: number }
  | { state: 'error'; kind: GeminiErrorKind; detail: string };

class Store {
  ready = $state(false);
  storageError = $state<string | null>(null);
  settings = $state<Settings>({ ...DEFAULTS });
  notes = $state<Note[]>([]);
  draft = $state<Page[]>([]);
  job = $state<Job>({ state: 'idle' });
  private abort: AbortController | null = null;
  private urls = new Map<string, string>();

  async load() {
    try {
      const saved = (await db.get<Partial<Settings>>('kv', 'settings')) ?? {};
      this.settings = { ...DEFAULTS, ...saved };
      const [notes, draft] = await Promise.all([db.all<Note>('notes'), db.byIndex<Page>('pages', 'noteId', 'draft')]);
      this.notes = notes.sort((a, b) => b.createdAt - a.createdAt);
      this.draft = draft.sort((a, b) => a.order - b.order);
      await this.migrateV1();
      this.settings.persisted = await db.persist();
    } catch (e) {
      this.storageError = (e as Error)?.message === 'no-idb'
        ? 'This browser can’t store notes (private browsing often blocks it). Open Scribe in a normal window.'
        : 'Scribe couldn’t open its storage on this device. Close other Scribe tabs and reload.';
    }
    this.ready = true;
  }

  async saveSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    await db.put('kv', $state.snapshot(this.settings), 'settings');
  }

  /** Checks a key with Google and stores it if it works. Throws GeminiError otherwise. */
  async setKey(key: string, signal?: AbortSignal) {
    const k = key.trim();
    const available = await listModels(k, signal);
    await this.saveSettings({ apiKey: k, available });
  }
  async removeKey() { await this.saveSettings({ apiKey: '', available: null }); }

  /* ---------- Pages being prepared ---------- */

  async addImages(blobs: Blob[]) {
    const added: Page[] = [];
    for (const b of blobs) {
      const p = await toPage(b);
      added.push({ id: uid(), noteId: 'draft', order: this.draft.length + added.length, ...p, createdAt: Date.now() });
    }
    await db.putMany('pages', added);
    this.draft = [...this.draft, ...added];
    return added.length;
  }
  async replacePage(id: string, next: { blob: Blob; thumb: Blob; w: number; h: number }) {
    const i = this.draft.findIndex((p) => p.id === id);
    if (i === -1) return;
    const page = { ...$state.snapshot(this.draft[i]) as Page, ...next };
    await db.put('pages', page);
    this.forget(id);
    this.draft[i] = page;
  }
  async rotatePage(id: string, turns = 1) {
    const p = this.draft.find((x) => x.id === id);
    if (p) await this.replacePage(id, await rotateImg(p.blob, turns));
  }
  async cropPage(id: string, quad: Quad, clean: boolean) {
    const p = this.draft.find((x) => x.id === id);
    if (p) await this.replacePage(id, await warp(p.blob, quad, { clean }));
  }
  async removePage(id: string) {
    await db.del('pages', id);
    this.forget(id);
    this.draft = this.draft.filter((p) => p.id !== id);
    await this.reorder(this.draft.map((p) => p.id));
  }
  async movePage(id: string, by: number) {
    const ids = this.draft.map((p) => p.id);
    const i = ids.indexOf(id), j = i + by;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await this.reorder(ids);
  }
  private async reorder(ids: string[]) {
    const byId = new Map(this.draft.map((p) => [p.id, $state.snapshot(p) as Page]));
    const next = ids.map((id, order) => ({ ...byId.get(id)!, order }));
    await db.putMany('pages', next);
    this.draft = next;
  }
  async clearDraft() {
    await db.del('pages', this.draft.map((p) => p.id));
    this.draft.forEach((p) => this.forget(p.id));
    this.draft = [];
  }

  /** An object URL for a page image, created once and reused. */
  url(p: Page, which: 'thumb' | 'full' = 'thumb') {
    const k = `${p.id}:${which}`;
    let u = this.urls.get(k);
    if (!u) { u = URL.createObjectURL(which === 'thumb' ? p.thumb : p.blob); this.urls.set(k, u); }
    return u;
  }
  private forget(id: string) {
    for (const w of ['thumb', 'full']) { const k = `${id}:${w}`; const u = this.urls.get(k); if (u) { URL.revokeObjectURL(u); this.urls.delete(k); } }
  }

  /* ---------- Reading ---------- */

  /** Sends the draft pages (or a note's pages, to re-read) to Gemini. Resolves to the new or updated note. */
  async read(style: Style, existing?: Note): Promise<Note | null> {
    if (this.job.state === 'preparing' || this.job.state === 'reading') return null;
    const pages = existing ? await this.pagesOf(existing) : $state.snapshot(this.draft) as Page[];
    if (!pages.length) return null;
    this.abort = new AbortController();
    const signal = this.abort.signal;
    this.job = { state: 'preparing', pages: pages.length, started: Date.now() };
    try {
      if (!this.settings.apiKey) throw new GeminiError('key', 'No key');
      const data = await Promise.all(pages.map((p, i) => forRequest(p.blob, i + 1, pages.length)));
      if (signal.aborted) throw new GeminiError('cancelled', 'cancelled');
      this.job = { state: 'reading', pages: pages.length, started: Date.now() };
      const r = await readWithFallback({ key: this.settings.apiKey, models: modelOrder(this.settings.model, this.settings.available), style, pages: data, signal });
      const now = Date.now();
      let note: Note;
      if (existing) {
        note = { ...existing, ...r, title: existing.title, style, model: r.model, updatedAt: now };
      } else {
        note = { id: uid(), ...r, style, model: r.model, pageIds: pages.map((p) => p.id), createdAt: now, updatedAt: now };
        await db.putMany('pages', pages.map((p) => ({ ...p, noteId: note.id })));
        this.draft = [];
      }
      await db.put('notes', note);
      this.notes = existing ? this.notes.map((n) => (n.id === note.id ? note : n)) : [note, ...this.notes];
      this.job = { state: 'idle' };
      return note;
    } catch (e) {
      const g = e instanceof GeminiError ? e : new GeminiError('unknown', (e as Error)?.message ?? String(e));
      this.job = g.kind === 'cancelled' ? { state: 'idle' } : { state: 'error', kind: g.kind, detail: [g.message, g.detail].filter(Boolean).join('\n') };
      return null;
    } finally { this.abort = null; }
  }
  cancel() { this.abort?.abort(); }
  dismissError() { if (this.job.state === 'error') this.job = { state: 'idle' }; }

  /* ---------- Notes ---------- */

  note(id: string) { return this.notes.find((n) => n.id === id); }
  async pagesOf(n: Note): Promise<Page[]> {
    const pages = await db.byIndex<Page>('pages', 'noteId', n.id);
    return pages.sort((a, b) => a.order - b.order);
  }
  async update(id: string, patch: Partial<Pick<Note, 'title' | 'organized' | 'tags'>>) {
    const n = this.note(id);
    if (!n) return;
    const next = { ...$state.snapshot(n) as Note, ...patch, updatedAt: Date.now() };
    await db.put('notes', next);
    this.notes = this.notes.map((x) => (x.id === id ? next : x));
  }
  /** Removes a note and its pages. Returns a function that puts them back (for Undo). */
  async remove(id: string) {
    const n = this.note(id);
    if (!n) return () => {};
    const snap = $state.snapshot(n) as Note;
    const pages = await this.pagesOf(snap);
    await db.del('notes', id);
    await db.del('pages', pages.map((p) => p.id));
    pages.forEach((p) => this.forget(p.id));
    this.notes = this.notes.filter((x) => x.id !== id);
    return async () => {
      await db.put('notes', snap);
      await db.putMany('pages', pages);
      this.notes = [snap, ...this.notes].sort((a, b) => b.createdAt - a.createdAt);
    };
  }
  async removeAll() {
    await db.clear(['notes', 'pages']);
    [...this.urls.values()].forEach((u) => URL.revokeObjectURL(u));
    this.urls.clear();
    this.notes = []; this.draft = [];
  }
  /** Adds imported notes (and their pages) that aren't already here. Returns how many were new. */
  async importNotes(notes: Note[], pages: Page[]) {
    const have = new Set(this.notes.map((n) => n.id));
    const fresh = notes.filter((n) => !have.has(n.id));
    const keep = new Set(fresh.map((n) => n.id));
    await db.putMany('notes', fresh);
    await db.putMany('pages', pages.filter((p) => keep.has(p.noteId)));
    this.notes = [...fresh, ...this.notes].sort((a, b) => b.createdAt - a.createdAt);
    return fresh.length;
  }

  /** Scribe 1 kept notes in localStorage on the same site. Move them over once, then leave the old copy alone. */
  private async migrateV1() {
    try {
      const raw = localStorage.getItem('ns_notes');
      if (!raw || localStorage.getItem('scribe_v1_migrated')) return;
      const { fromV1 } = await import('./backup');
      const n = await this.importNotes(fromV1(JSON.parse(raw)), []);
      const key = localStorage.getItem('ns_apikey');
      if (key && !this.settings.apiKey) await this.saveSettings({ apiKey: key });
      localStorage.setItem('scribe_v1_migrated', String(n));
    } catch { /* nothing to migrate */ }
  }
}

export const store = new Store();
