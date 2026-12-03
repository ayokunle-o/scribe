export type Style = 'verbatim' | 'clean' | 'structured';
export type ModelChoice = 'best' | 'fast';
export type ThemeChoice = 'system' | 'light' | 'dark';

export interface Note {
  id: string;
  title: string;
  /** What was written, as written. */
  transcription: string;
  /** The formatted note, in Markdown. This is what you edit. */
  organized: string;
  summary: string[];
  tags: string[];
  /** Words or passages the model couldn't read with confidence. */
  unclear: string;
  style: Style;
  model: string;
  pageIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Page {
  id: string;
  noteId: string; // 'draft' until the pages become a note
  order: number;
  blob: Blob;     // the page as sent to Gemini (JPEG, long side <= 2200px)
  thumb: Blob;    // small preview
  w: number;
  h: number;
  createdAt: number;
}

export const STYLES: { value: Style; label: string; hint: string }[] = [
  { value: 'verbatim', label: 'Verbatim', hint: 'Every word exactly as written, misspellings and all.' },
  { value: 'clean', label: 'Clean', hint: 'Your words, tidied into headings, lists and paragraphs.' },
  { value: 'structured', label: 'Structured', hint: 'Rewritten and reorganised into a polished document.' },
];
export const styleLabel = (s: Style) => STYLES.find((x) => x.value === s)?.label ?? s;
