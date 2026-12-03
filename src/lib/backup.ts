// Backup files: everything you'd need to move your notes to another device. Plain JSON you can open and read.
import { base64ToBlob, blobToBase64 } from './image';
import { uid } from './ui.svelte';
import type { Note, Page, Style } from './types';

interface BackupV2 {
  app: 'scribe';
  version: 2;
  exportedAt: string;
  notes: Note[];
  pages: { id: string; noteId: string; order: number; w: number; h: number; createdAt: number; jpeg: string; thumb: string }[];
}

export async function makeBackup(notes: Note[], pagesFor: (n: Note) => Promise<Page[]>, withImages: boolean): Promise<string> {
  const pages: BackupV2['pages'] = [];
  if (withImages) {
    for (const n of notes) for (const p of await pagesFor(n)) {
      pages.push({ id: p.id, noteId: p.noteId, order: p.order, w: p.w, h: p.h, createdAt: p.createdAt, jpeg: await blobToBase64(p.blob), thumb: await blobToBase64(p.thumb) });
    }
  }
  const out: BackupV2 = { app: 'scribe', version: 2, exportedAt: new Date().toISOString(), notes, pages };
  return JSON.stringify(out, null, withImages ? 0 : 2);
}

export class BackupError extends Error {}

/** Reads a Scribe 2 backup, or a Scribe 1 export (a plain array of notes). */
export async function readBackup(text: string): Promise<{ notes: Note[]; pages: Page[] }> {
  let data: any;
  try { data = JSON.parse(text); } catch { throw new BackupError('That file isn’t a Scribe backup (it isn’t valid JSON).'); }
  if (Array.isArray(data)) return { notes: fromV1(data), pages: [] };
  if (data?.app !== 'scribe' || !Array.isArray(data.notes)) throw new BackupError('That file isn’t a Scribe backup.');
  const notes = (data.notes as any[]).filter((n) => n && n.id).map(clean);
  const pages: Page[] = [];
  for (const p of data.pages ?? []) {
    if (!p?.id || !p.jpeg) continue;
    pages.push({ id: p.id, noteId: p.noteId, order: p.order ?? 0, w: p.w ?? 0, h: p.h ?? 0, createdAt: p.createdAt ?? Date.now(),
      blob: await base64ToBlob(p.jpeg), thumb: await base64ToBlob(p.thumb || p.jpeg) });
  }
  return { notes, pages };
}

const STYLES: Style[] = ['verbatim', 'clean', 'structured'];
function clean(n: any): Note {
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  return {
    id: String(n.id), title: String(n.title ?? 'Untitled note'), transcription: String(n.transcription ?? ''), organized: String(n.organized ?? ''),
    summary: arr(n.summary), tags: arr(n.tags), unclear: String(n.unclear ?? ''), style: STYLES.includes(n.style) ? n.style : 'clean',
    model: String(n.model ?? ''), pageIds: arr(n.pageIds), createdAt: Number(n.createdAt) || Date.now(), updatedAt: Number(n.updatedAt) || Date.now(),
  };
}

/** Scribe 1 notes: { id: number, title, transcription, organized_text, summary[], tags[], confidence_notes, clean_level, created_at, updated_at } */
export function fromV1(list: any[]): Note[] {
  return list.filter((n) => n && (n.organized_text || n.transcription)).map((n) => {
    const created = Date.parse(n.created_at) || Number(n.id) || Date.now();
    return {
      id: `v1-${n.id ?? uid()}`, title: String(n.title || 'Untitled note'), transcription: String(n.transcription ?? ''),
      organized: String(n.organized_text ?? n.transcription ?? ''), summary: Array.isArray(n.summary) ? n.summary.map(String) : [],
      tags: Array.isArray(n.tags) ? n.tags.map(String) : [], unclear: String(n.confidence_notes ?? ''),
      style: STYLES.includes(n.clean_level) ? n.clean_level : 'clean', model: 'gemini-2.5-flash', pageIds: [],
      createdAt: created, updatedAt: Date.parse(n.updated_at) || created,
    };
  });
}
