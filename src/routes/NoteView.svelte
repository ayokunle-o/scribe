<script lang="ts">
  // One note. Four views of the same pages: the formatted Note, the Original text as written, the Summary, and the Pages themselves.
  // The note can be edited, copied, shared, exported, read again in another style, or deleted (with Undo).
  import { onMount } from 'svelte';
  import TopBar from '../components/TopBar.svelte';
  import JobStatus from '../components/JobStatus.svelte';
  import Button from '../ui/Button.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import Menu from '../ui/Menu.svelte';
  import Notice from '../ui/Notice.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import { store } from '../lib/store.svelte';
  import { ui, fmtDate } from '../lib/ui.svelte';
  import { render } from '../lib/markdown';
  import { asMarkdown, asText } from '../lib/exports';
  import { copyText, saveFile, shareText, fileName, native } from '../lib/platform';
  import { STYLES, styleLabel, type Page, type Style } from '../lib/types';

  let { id }: { id: string } = $props();
  const note = $derived(store.note(id));
  type Tab = 'note' | 'original' | 'summary' | 'pages';
  let tab = $state<Tab>('note');
  let editing = $state(false);
  let draftText = $state('');
  let title = $state('');
  let pages = $state<Page[]>([]);
  let viewing = $state<Page | null>(null);
  let rereadOpen = $state(false);
  let rereadStyle = $state<Style>('clean');
  let confirmLeave = $state(false);
  let area = $state<HTMLTextAreaElement>();
  const busy = $derived(store.job.state === 'preparing' || store.job.state === 'reading');
  const dirty = $derived(!!note && editing && draftText !== note.organized);
  const canShare = native || typeof navigator.share === 'function';

  onMount(async () => {
    store.dismissError();
    if (note) { title = note.title; pages = await store.pagesOf(note); rereadStyle = note.style; }
  });
  $effect(() => { if (note && !editing) title = note.title; });

  // Keep unsaved edits safe if the tab closes.
  $effect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  });

  function startEdit() { if (!note) return; draftText = note.organized; editing = true; tab = 'note'; queueMicrotask(() => { grow(); area?.focus(); }); }
  async function saveEdit() { if (!note) return; await store.update(note.id, { organized: draftText }); editing = false; ui.snack('Changes saved'); }
  function cancelEdit() { editing = false; }
  function grow() { if (area) { area.style.height = 'auto'; area.style.height = `${area.scrollHeight + 2}px`; } }
  async function saveTitle() {
    if (!note) return;
    const t = title.trim();
    if (!t) { title = note.title; return; }
    if (t !== note.title) await store.update(note.id, { title: t });
  }

  async function copy(kind: 'md' | 'text') {
    if (!note) return;
    const ok = await copyText(kind === 'md' ? asMarkdown(note) : asText(note));
    ui.snack(ok ? (kind === 'md' ? 'Copied as Markdown' : 'Copied') : 'Your browser blocked copying. Select the text and copy it instead.');
  }
  async function share() {
    if (!note) return;
    const r = await shareText(note.title, asText(note));
    if (r === false) copy('text');
  }
  async function exportAs(kind: 'md' | 'txt') {
    if (!note) return;
    const r = await saveFile(fileName(note.title, kind), kind === 'md' ? asMarkdown(note) : asText(note), kind === 'md' ? 'text/markdown' : 'text/plain');
    if (r === 'saved') ui.snack(`Saved ${fileName(note.title, kind)}`);
  }
  async function remove() {
    if (!note) return;
    const t = note.title;
    const undo = await store.remove(note.id);
    ui.go('', true);
    ui.snack(`Deleted “${t.length > 28 ? `${t.slice(0, 28)}…` : t}”`, { label: 'Undo', run: () => undo() });
  }
  async function reread() {
    if (!note) return;
    rereadOpen = false;
    const r = await store.read(rereadStyle, note);
    if (r) { editing = false; tab = 'note'; ui.snack(`Read again as ${styleLabel(rereadStyle)}`); }
  }
  function leave() { if (dirty) confirmLeave = true; else ui.back(''); }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'note', label: 'Note' }, { id: 'original', label: 'Original' }, { id: 'summary', label: 'Summary' }, { id: 'pages', label: 'Pages' },
  ];
  function tabKey(e: KeyboardEvent) {
    const i = tabs.findIndex((t) => t.id === tab);
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    tab = tabs[(i + d + tabs.length) % tabs.length].id;
    document.getElementById(`tab-${tab}`)?.focus();
  }
</script>

{#if !note}
  <TopBar back="" />
  <main class="missing">
    <h1 class="t-h1">This note isn’t here</h1>
    <p class="t-body dim">It may have been deleted, or it was saved on another device.</p>
    <Button variant="primary" onclick={() => ui.go('', true)}>All notes</Button>
  </main>
{:else}
  <TopBar back="" onback={leave}>
    <span class="spacer"></span>
    {#if !editing}
      <IconButton icon="copy" label="Copy note" onclick={() => copy('text')} />
      {#if canShare}<IconButton icon="share-network" label="Share" onclick={share} />{/if}
      <Menu label="More" items={[
        { label: 'Edit note', icon: 'pencil-simple', onclick: startEdit },
        { label: 'Read again…', icon: 'arrows-clockwise', onclick: () => { rereadStyle = note.style; rereadOpen = true; } },
        { label: 'Copy as Markdown', icon: 'copy', onclick: () => copy('md'), divider: true },
        { label: 'Save as Markdown (.md)', icon: 'download-simple', onclick: () => exportAs('md') },
        { label: 'Save as text (.txt)', icon: 'download-simple', onclick: () => exportAs('txt') },
        { label: 'Delete note', icon: 'trash', onclick: remove, danger: true, divider: true },
      ]} />
    {:else}
      <Button variant="ghost" size="sm" onclick={cancelEdit}>Cancel</Button>
      <Button variant="primary" size="sm" icon="check" onclick={saveEdit} disabled={!dirty}>Save</Button>
    {/if}
  </TopBar>

  <main class="note">
    <div class="head">
      <label class="visually-hidden" for="note-title">Title</label>
      <textarea id="note-title" class="title t-h1" rows="1" bind:value={title} onblur={saveTitle} disabled={busy}
        onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.currentTarget as HTMLTextAreaElement).blur(); } }}
        oninput={(e) => { const t = e.currentTarget; t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; }}></textarea>
      <p class="meta t-small faint">
        <span>{fmtDate(note.createdAt)}</span><span aria-hidden="true">·</span><span>{styleLabel(note.style)}</span>
        {#if note.pageIds.length}<span aria-hidden="true">·</span><span>{note.pageIds.length} {note.pageIds.length === 1 ? 'page' : 'pages'}</span>{/if}
        {#if note.updatedAt - note.createdAt > 60000}<span aria-hidden="true">·</span><span>Edited {fmtDate(note.updatedAt)}</span>{/if}
      </p>
      {#if note.tags.length}<ul class="tags" aria-label="Tags">{#each note.tags as t}<li class="t-small">#{t}</li>{/each}</ul>{/if}
    </div>

    <JobStatus onretry={reread} />

    {#if !editing}
      <div class="tabs" role="tablist" aria-label="Views" tabindex="-1" onkeydown={tabKey}>
        {#each tabs as t}
          <button id={`tab-${t.id}`} role="tab" aria-selected={tab === t.id} aria-controls={`pane-${t.id}`} tabindex={tab === t.id ? 0 : -1}
            onclick={() => (tab = t.id)} disabled={t.id === 'pages' && !pages.length}>{t.label}</button>
        {/each}
      </div>
    {/if}

    <div class="sheet" class:busy id={`pane-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
      {#if editing}
        <label class="visually-hidden" for="note-md">Note text (Markdown)</label>
        <textarea id="note-md" class="editor" bind:this={area} bind:value={draftText} oninput={grow} spellcheck="true"></textarea>
        <p class="t-small faint mdhint"># Heading · **bold** · - list · 1. numbered</p>
      {:else if tab === 'note'}
        {#if note.unclear}
          <div class="unclear"><Notice tone="warn" title="Some parts were hard to read">{note.unclear}</Notice></div>
        {/if}
        <div class="prose">{@html render(note.organized)}</div>
      {:else if tab === 'original'}
        <p class="t-small faint lead">Exactly as Gemini read it from the page, before formatting.</p>
        <div class="raw">{note.transcription}</div>
      {:else if tab === 'summary'}
        {#if note.summary.length}
          <ol class="summary">{#each note.summary as s}<li class="t-read">{s}</li>{/each}</ol>
        {:else}<p class="t-body dim">No summary for this note.</p>{/if}
      {:else if tab === 'pages'}
        <ol class="pages">
          {#each pages as p, i (p.id)}
            <li><button class="pg" onclick={() => (viewing = p)} aria-label={`Open page ${i + 1}`}><img src={store.url(p)} alt={`Page ${i + 1}`} loading="lazy" /><span>{i + 1}</span></button></li>
          {/each}
        </ol>
      {/if}
    </div>
  </main>

  <Dialog bind:open={rereadOpen} label="Read again" width={460}>
    <div class="dlg">
      <h2 class="t-h2">Read again</h2>
      <p class="t-body dim">Gemini reads the same pages again in the style you pick. The text replaces what’s here now{note.updatedAt - note.createdAt > 60000 ? ', including your edits' : ''}. The title stays.</p>
      <Segmented label="Style" options={STYLES} bind:value={rereadStyle} />
      <p class="t-small dim">{STYLES.find((s) => s.value === rereadStyle)?.hint}</p>
      {#if !pages.length}<Notice tone="warn" title="No pages saved with this note">Notes imported from Scribe 1 don’t include their images, so they can’t be read again.</Notice>{/if}
      <div class="row end">
        <Button variant="ghost" onclick={() => (rereadOpen = false)}>Cancel</Button>
        <Button variant="primary" onclick={reread} disabled={!pages.length || !store.settings.apiKey || !ui.online}>Read again</Button>
      </div>
      {#if !store.settings.apiKey}<p class="t-small faint">Add your Gemini key in Settings first.</p>
      {:else if !ui.online}<p class="t-small faint">Reading needs a connection.</p>{/if}
    </div>
  </Dialog>

  <Dialog bind:open={confirmLeave} label="Leave without saving?" width={400}>
    <div class="dlg">
      <h2 class="t-h2">Leave without saving?</h2>
      <p class="t-body dim">Your changes to this note will be lost.</p>
      <div class="row end">
        <Button variant="ghost" onclick={() => (confirmLeave = false)}>Keep editing</Button>
        <Button variant="danger" onclick={() => { confirmLeave = false; editing = false; ui.back(''); }}>Leave</Button>
      </div>
    </div>
  </Dialog>

  {#if viewing}
    {@const i = pages.findIndex((p) => p.id === viewing!.id)}
    <div class="viewer" role="dialog" aria-modal="true" aria-label={`Page ${i + 1} of ${pages.length}`}>
      <div class="vbar">
        <span class="t-label">Page {i + 1} of {pages.length}</span>
        <span class="spacer"></span>
        <IconButton icon="caret-left" label="Previous page" variant="onimage" disabled={i <= 0} onclick={() => (viewing = pages[i - 1])} />
        <IconButton icon="caret-right" label="Next page" variant="onimage" disabled={i >= pages.length - 1} onclick={() => (viewing = pages[i + 1])} />
        <IconButton icon="x" label="Close" variant="onimage" onclick={() => (viewing = null)} />
      </div>
      <button class="vimg" onclick={() => (viewing = null)} aria-label="Close"><img src={store.url(viewing, 'full')} alt={`Page ${i + 1}`} /></button>
    </div>
  {/if}
{/if}

<svelte:window onkeydown={(e) => {
  if (viewing) {
    const i = pages.findIndex((p) => p.id === viewing!.id);
    if (e.key === 'Escape') viewing = null;
    else if (e.key === 'ArrowLeft' && i > 0) viewing = pages[i - 1];
    else if (e.key === 'ArrowRight' && i < pages.length - 1) viewing = pages[i + 1];
  } else if (editing && (e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (dirty) saveEdit(); }
}} />

<style>
  .missing { max-width: 440px; margin: 0 auto; padding: 80px 20px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
  .note { max-width: calc(var(--measure) + 32px); margin: 0 auto; padding: 4px 16px calc(64px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 18px; }
  .head { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; }
  .title { width: 100%; border: 0; padding: 4px 8px; margin: 0 -8px; border-radius: var(--r-sm); background: transparent; color: var(--text); resize: none; overflow: hidden;
    field-sizing: content; transition: background var(--fast) var(--ease); }
  .title:hover:not(:disabled) { background: var(--field); }
  .title:focus { outline: none; background: var(--field); box-shadow: 0 0 0 2px var(--accent); }
  .meta { display: flex; flex-wrap: wrap; gap: 6px; }
  .tags { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .tags li { padding: 3px 10px; border-radius: var(--r-pill); background: var(--field); color: var(--text-2); }
  .tabs { display: flex; gap: 2px; border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; outline: none; }
  .tabs button { position: relative; padding: 12px 14px; border: 0; background: none; color: var(--text-3); font: 600 14px/1 var(--sans); cursor: pointer; white-space: nowrap;
    transition: color var(--fast) var(--ease); }
  .tabs button:hover:not(:disabled) { color: var(--text); }
  .tabs button:disabled { opacity: .4; cursor: default; }
  .tabs button[aria-selected='true'] { color: var(--text); }
  .tabs button[aria-selected='true']::after { content: ''; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 2px; border-radius: 2px; background: var(--accent); }
  .sheet { animation: fade-in var(--base) var(--ease); transition: opacity var(--base) var(--ease); }
  .sheet.busy { opacity: .45; pointer-events: none; }
  .unclear { margin-bottom: 20px; }
  .lead { margin-bottom: 14px; }
  .raw { font: 400 17px/28px var(--serif); white-space: pre-wrap; word-break: break-word; color: var(--text); }
  .summary { margin: 0; padding: 0 0 0 0; list-style: none; counter-reset: s; display: flex; flex-direction: column; gap: 16px; }
  .summary li { counter-increment: s; display: grid; grid-template-columns: 32px 1fr; }
  .summary li::before { content: counter(s); font: 600 14px/30px var(--sans); color: var(--accent-text); }
  .pages { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; }
  .pg { position: relative; display: block; width: 100%; padding: 0; border: 1px solid var(--line); border-radius: var(--r-sm); overflow: hidden; cursor: zoom-in; background: var(--surface);
    aspect-ratio: 3 / 4; box-shadow: var(--shadow-1); }
  .pg img { width: 100%; height: 100%; object-fit: cover; }
  .pg span { position: absolute; left: 8px; top: 8px; min-width: 24px; height: 24px; border-radius: 12px; background: var(--text); color: var(--bg); font: 700 12px/24px var(--sans); text-align: center; }
  .editor { width: 100%; min-height: 50dvh; padding: 16px; border: 1px solid var(--line-strong); border-radius: var(--r-md); background: var(--surface); color: var(--text);
    font: 400 15px/24px var(--mono); resize: vertical; outline: none; }
  .editor:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
  .mdhint { margin-top: 8px; }
  .dlg { display: flex; flex-direction: column; gap: 14px; }
  .end { justify-content: flex-end; margin-top: 6px; }

  /* The note itself: a reading measure, serif, generous leading. */
  .prose { font: 400 18px/30px var(--serif); color: var(--text); overflow-wrap: break-word; }
  .prose :global(h1) { font: 560 28px/34px var(--serif); letter-spacing: -.5px; margin: 0 0 16px; }
  .prose :global(h2) { font: 560 22px/28px var(--serif); letter-spacing: -.3px; margin: 32px 0 10px; }
  .prose :global(h3) { font: 600 16px/24px var(--sans); margin: 24px 0 6px; }
  .prose :global(h1 + h2) { margin-top: 8px; }
  .prose :global(p) { margin: 0 0 16px; }
  .prose :global(ul), .prose :global(ol) { margin: 0 0 16px; padding-left: 24px; }
  .prose :global(li) { margin: 0 0 6px; padding-left: 2px; }
  .prose :global(li::marker) { color: var(--text-3); }
  .prose :global(strong) { font-weight: 650; }
  .prose :global(blockquote) { margin: 0 0 16px; padding: 2px 0 2px 16px; border-left: 3px solid var(--accent); color: var(--text-2); }
  .prose :global(code) { font: 14px/1 var(--mono); background: var(--field); padding: 2px 5px; border-radius: 5px; }
  .prose :global(pre) { background: var(--field); padding: 14px; border-radius: var(--r-sm); overflow-x: auto; }
  .prose :global(pre code) { background: none; padding: 0; line-height: 20px; }
  .prose :global(hr) { border: 0; border-top: 1px solid var(--line-strong); margin: 28px 0; }
  .prose :global(table) { border-collapse: collapse; width: 100%; margin: 0 0 16px; font: 400 15px/22px var(--sans); display: block; overflow-x: auto; }
  .prose :global(th), .prose :global(td) { border: 1px solid var(--line-strong); padding: 6px 10px; text-align: left; }
  .prose :global(th) { background: var(--field); font-weight: 600; }
  .prose :global(> :last-child) { margin-bottom: 0; }

  .viewer { position: fixed; inset: 0; z-index: 150; background: #0e0e0d; color: #edeae2; display: flex; flex-direction: column; animation: fade-in var(--base) var(--ease);
    padding: var(--safe-top) 0 var(--safe-bottom); }
  .vbar { display: flex; align-items: center; gap: 6px; padding: 10px 12px 10px 20px; }
  .vimg { flex: 1; min-height: 0; display: grid; place-items: center; padding: 12px; border: 0; background: none; cursor: zoom-out; }
  .vimg img { max-width: 100%; max-height: calc(100dvh - 90px); object-fit: contain; }
</style>
