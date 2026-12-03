<script lang="ts">
  // Add pages (scan, photo, upload, drop or paste), put them in order, fix any that need it, pick a style, read.
  import { onMount } from 'svelte';
  import TopBar from '../components/TopBar.svelte';
  import CropEditor from '../components/CropEditor.svelte';
  import JobStatus from '../components/JobStatus.svelte';
  import Button from '../ui/Button.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import Icon from '../ui/Icon.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import Notice from '../ui/Notice.svelte';
  import Spinner from '../ui/Spinner.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import { store } from '../lib/store.svelte';
  import { ui } from '../lib/ui.svelte';
  import { isImage } from '../lib/image';
  import { native, scan, scannerAvailable } from '../lib/platform';
  import { takeShared } from '../lib/inbox';
  import { STYLES, type Page, type Style } from '../lib/types';

  const MAX = 10;
  let style = $state<Style>(store.settings.style);
  let canScan = $state(false);
  let adding = $state(0);
  let dragOver = $state(false);
  let editing = $state<Page | null>(null);
  let leaving = $state(false);
  let camInput = $state<HTMLInputElement>();
  let fileInput = $state<HTMLInputElement>();

  const pages = $derived(store.draft);
  const room = $derived(MAX - pages.length);
  const busy = $derived(store.job.state === 'preparing' || store.job.state === 'reading');
  const hasKey = $derived(!!store.settings.apiKey);
  const hint = $derived(STYLES.find((s) => s.value === style)?.hint ?? '');

  onMount(() => {
    scannerAvailable().then((ok) => (canScan = ok));
    takeShared().then((shared) => { if (shared.length) add(shared); });
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter(isImage);
      if (files.length) { e.preventDefault(); add(files); }
    };
    addEventListener('paste', paste);
    return () => removeEventListener('paste', paste);
  });

  // Keep the snackbar clear of the Read button.
  $effect(() => {
    if (!pages.length) return;
    document.documentElement.style.setProperty('--snack-lift', '104px');
    return () => document.documentElement.style.removeProperty('--snack-lift');
  });

  async function add(blobs: Blob[]) {
    if (!blobs.length) return;
    const take = blobs.slice(0, Math.max(0, room));
    if (take.length < blobs.length) ui.snack(`A note can have up to ${MAX} pages. Added the first ${take.length}.`);
    if (!take.length) return;
    adding = take.length;
    try { await store.addImages(take); }
    catch { ui.snack('One of those images couldn’t be opened. Try a JPEG or PNG.'); }
    adding = 0;
  }
  function picked(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    const imgs = files.filter(isImage);
    if (imgs.length < files.length) ui.snack('Only images can be read. PDFs and other files were skipped.');
    add(imgs);
  }
  async function doScan() {
    const r = await scan(room);
    if (r.ok) add(r.images);
    else if (r.reason === 'unavailable') { canScan = false; ui.snack('The scanner isn’t available on this phone. Use Take photo instead.'); }
    else if (r.reason === 'failed') ui.snack('The scanner closed unexpectedly. Try again, or use Take photo.');
  }
  function drop(e: DragEvent) {
    e.preventDefault(); dragOver = false;
    add([...(e.dataTransfer?.files ?? [])].filter(isImage));
  }

  async function read() {
    if (!hasKey) { ui.go('settings'); return; }
    if (style !== store.settings.style) store.saveSettings({ style });
    const note = await store.read(style);
    if (note) { ui.snack('Note saved'); ui.go(`note/${encodeURIComponent(note.id)}`, true); }
  }
  async function discard() {
    await store.clearDraft();
    leaving = false;
    ui.back('');
  }
</script>

<svelte:window ondragover={(e) => { e.preventDefault(); dragOver = true; }} ondragleave={(e) => { if (!e.relatedTarget) dragOver = false; }} ondrop={drop} />

<TopBar back="" title="New note" onback={() => (busy ? store.cancel() : ui.back(''))}>
  <span class="spacer"></span>
  {#if pages.length && !busy}<Button variant="ghost" size="sm" onclick={() => (leaving = true)}>Discard</Button>{/if}
</TopBar>

<input bind:this={camInput} class="visually-hidden" type="file" accept="image/*" capture="environment" onchange={picked} tabindex="-1" aria-hidden="true" />
<input bind:this={fileInput} class="visually-hidden" type="file" accept="image/*" multiple onchange={picked} tabindex="-1" aria-hidden="true" />

<main class="new" class:drag={dragOver}>
  {#if pages.length === 0}
    <section class="start" aria-labelledby="s-title">
      <div class="glyph" aria-hidden="true"><Icon name="file-text" size={34} /></div>
      <h1 id="s-title" class="t-h1">Add the pages to read</h1>
      <p class="t-body dim">Flat, bright, the whole page in frame. Up to {MAX} pages become one note.</p>
      <div class="adds">
        {#if canScan}
          <Button variant="primary" size="lg" icon="scan" full onclick={doScan}>Scan pages</Button>
          <Button variant="secondary" size="lg" icon="images" full onclick={() => fileInput?.click()}>Choose from photos</Button>
        {:else}
          <Button variant="primary" size="lg" icon="camera" full onclick={() => camInput?.click()}>Take a photo</Button>
          <Button variant="secondary" size="lg" icon="images" full onclick={() => fileInput?.click()}>Choose images</Button>
        {/if}
      </div>
      {#if !native}<p class="t-small faint drop-hint">Or drop images anywhere on this page, or paste one.</p>{/if}
      {#if adding}<p class="t-small dim row"><Spinner size={16} /> Adding {adding} {adding === 1 ? 'page' : 'pages'}…</p>{/if}
    </section>
  {:else}
    <section aria-labelledby="p-title" class="block">
      <div class="block-head">
        <h2 id="p-title" class="t-h3">{pages.length} {pages.length === 1 ? 'page' : 'pages'}</h2>
        <span class="t-small faint">{pages.length > 1 ? 'Read in this order' : 'Tap a page to crop or rotate it'}</span>
      </div>
      <ol class="grid">
        {#each pages as p, i (p.id)}
          <li class="tile">
            <button class="thumb" onclick={() => (editing = p)} disabled={busy} aria-label={`Page ${i + 1}: crop or rotate`}>
              <img src={store.url(p)} alt="" />
              <span class="num">{i + 1}</span>
            </button>
            <div class="tools">
              {#if pages.length > 1}
                <IconButton icon="caret-left" label={`Move page ${i + 1} earlier`} size={32} disabled={i === 0 || busy} onclick={() => store.movePage(p.id, -1)} />
                <IconButton icon="caret-right" label={`Move page ${i + 1} later`} size={32} disabled={i === pages.length - 1 || busy} onclick={() => store.movePage(p.id, 1)} />
              {/if}
              <IconButton icon="crop" label={`Crop page ${i + 1}`} size={32} disabled={busy} onclick={() => (editing = p)} />
              <IconButton icon="trash" label={`Remove page ${i + 1}`} size={32} disabled={busy} onclick={() => store.removePage(p.id)} />
            </div>
          </li>
        {/each}
        {#if room > 0 && !busy}
          <li class="tile">
            <div class="more">
              {#if adding}<Spinner size={22} label="Adding pages" />
              {:else}
                {#if canScan}<Button variant="ghost" size="sm" icon="scan" onclick={doScan}>Scan</Button>
                {:else}<Button variant="ghost" size="sm" icon="camera" onclick={() => camInput?.click()}>Photo</Button>{/if}
                <Button variant="ghost" size="sm" icon="images" onclick={() => fileInput?.click()}>{canScan ? 'Photos' : 'Images'}</Button>
              {/if}
            </div>
          </li>
        {/if}
      </ol>
    </section>

    <section class="block" aria-labelledby="st-title">
      <div class="block-head"><h2 id="st-title" class="t-h3">Style</h2></div>
      <Segmented label="Note style" options={STYLES} bind:value={style} disabled={busy} />
      <p class="t-small dim">{hint}</p>
    </section>

    <div class="go">
      <JobStatus />
      {#if !hasKey}
        <Notice tone="info" icon="key" title="Add your Gemini key to read these pages">Your pages are saved here while you do.</Notice>
      {/if}
      {#if !busy}
        <Button variant="primary" size="lg" full icon={hasKey ? undefined : 'key'} onclick={read} disabled={hasKey && !ui.online}>
          {hasKey ? `Read ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}` : 'Add your key'}
        </Button>
        {#if hasKey && !ui.online}<p class="t-small faint center">Reading needs a connection.</p>{/if}
      {/if}
    </div>
  {/if}
</main>

{#if dragOver}<div class="dropzone" aria-hidden="true"><p class="t-h2">Drop to add pages</p></div>{/if}
{#if editing}<CropEditor page={editing} onclose={() => (editing = null)} />{/if}

<Dialog bind:open={leaving} label="Discard these pages?" width={400}>
  <div class="confirm">
    <h2 class="t-h2">Discard {pages.length} {pages.length === 1 ? 'page' : 'pages'}?</h2>
    <p class="t-body dim">They haven’t been read yet, so there’s no note to keep.</p>
    <div class="row end"><Button variant="ghost" onclick={() => (leaving = false)}>Keep</Button><Button variant="danger" onclick={discard}>Discard</Button></div>
  </div>
</Dialog>

<style>
  .new { max-width: 720px; margin: 0 auto; padding: 8px 16px calc(40px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 28px; }
  .start { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 12px; padding: 48px 4px 24px; }
  .glyph { width: 72px; height: 72px; border-radius: 22px; display: grid; place-items: center; background: var(--surface); border: 1px solid var(--line);
    box-shadow: var(--page-shadow); color: var(--text); transform: rotate(-3deg); margin-bottom: 10px; }
  .adds { width: 100%; max-width: 340px; display: flex; flex-direction: column; gap: 10px; margin-top: 18px; }
  .drop-hint { margin-top: 6px; }
  .block { display: flex; flex-direction: column; gap: 12px; }
  .block-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 14px; }
  .tile { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .thumb { position: relative; padding: 0; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface); overflow: hidden; cursor: pointer;
    aspect-ratio: 3 / 4; box-shadow: var(--shadow-1); transition: box-shadow var(--base) var(--ease), border-color var(--fast) var(--ease); animation: rise-in var(--base) var(--ease); }
  .thumb:hover:not(:disabled) { box-shadow: var(--page-shadow); border-color: var(--line-strong); }
  .thumb img { width: 100%; height: 100%; object-fit: cover; }
  .num { position: absolute; left: 8px; top: 8px; min-width: 24px; height: 24px; padding: 0 7px; border-radius: 12px; background: var(--text); color: var(--bg);
    font: 700 12px/24px var(--sans); text-align: center; }
  .tools { display: flex; justify-content: center; gap: 0; color: var(--text-2); }
  .more { aspect-ratio: 3 / 4; border: 1.5px dashed var(--line-strong); border-radius: var(--r-sm); display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 4px; padding: 8px; }
  .go { display: flex; flex-direction: column; gap: 12px; position: sticky; bottom: 0; padding: 16px 0 calc(8px + var(--safe-bottom));
    background: linear-gradient(to bottom, transparent, var(--bg) 24px); }
  .center { text-align: center; }
  .drag { opacity: .5; }
  .dropzone { position: fixed; inset: 12px; z-index: 90; display: grid; place-items: center; border: 2px dashed var(--accent); border-radius: var(--r-xl);
    background: color-mix(in srgb, var(--bg) 80%, transparent); pointer-events: none; animation: fade-in var(--fast) var(--ease); }
  .confirm { display: flex; flex-direction: column; gap: 12px; }
  .end { justify-content: flex-end; margin-top: 12px; }
</style>
