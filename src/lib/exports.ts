// The note as a file or as text to paste somewhere else.
import { plain } from './markdown';
import { styleLabel, type Note } from './types';

const date = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

/** Markdown with the title on top (unless the note already starts with it) and the summary at the end. */
export function asMarkdown(n: Note): string {
  const body = n.organized.trim();
  const startsWithTitle = /^#\s/.test(body);
  const head = startsWithTitle ? '' : `# ${n.title}\n\n`;
  const sum = n.summary.length ? `\n\n---\n\n**Summary**\n\n${n.summary.map((s) => `- ${s}`).join('\n')}` : '';
  const meta = `\n\n---\n\n_${date(n.createdAt)} · ${styleLabel(n.style)}${n.tags.length ? ` · ${n.tags.map((t) => `#${t}`).join(' ')}` : ''} · Scribe_`;
  return `${head}${body}${sum}${meta}\n`;
}
export function asText(n: Note): string {
  const body = plain(n.organized);
  const head = body.startsWith(n.title) ? '' : `${n.title}\n\n`;
  const sum = n.summary.length ? `\n\nSummary\n${n.summary.map((s) => `• ${s}`).join('\n')}` : '';
  return `${head}${body}${sum}\n`;
}
