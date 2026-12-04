<script lang="ts">
  import { onMount } from 'svelte';
  import TopBar from '../components/TopBar.svelte';
  import KeySetup from '../components/KeySetup.svelte';
  import Card from '../ui/Card.svelte';
  import Button from '../ui/Button.svelte';
  import Segmented from '../ui/Segmented.svelte';
  import Notice from '../ui/Notice.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import Logo from '../ui/Logo.svelte';
  import Icon from '../ui/Icon.svelte';
  import { store } from '../lib/store.svelte';
  import { ui, fmtBytes } from '../lib/ui.svelte';
  import { MODELS, modelOrder } from '../lib/gemini';
  import { estimate, persist } from '../lib/db';
  import { makeBackup, readBackup, BackupError } from '../lib/backup';
  import { saveFile, native } from '../lib/platform';
  import { STYLES, type ModelChoice, type Style, type ThemeChoice } from '../lib/types';

  const SITE = 'https://ayokunleoriolowo.com';
  const RELEASES = 'https://github.com/ayokunle-o/scribe/releases/latest';

  let replacing = $state(false);
  let confirmKey = $state(false);
  let confirmWipe = $state(false);
  let usage = $state<{ used: number; quota: number } | null>(null);
  let withImages = $state(true);
  let backingUp = $state(false);
  let importing = $state(false);
  let fileInput = $state<HTMLInputElement>();

  let model = $state<ModelChoice>(store.settings.model);
  let style = $state<Style>(store.settings.style);
  let theme = $state<ThemeChoice>(store.settings.theme);
  $effect(() => { if (model !== store.settings.model) store.saveSettings({ model }); });
  $effect(() => { if (style !== store.settings.style) store.saveSettings({ style }); });
  $effect(() => { if (theme !== store.settings.theme) store.saveSettings({ theme }); });

  const key = $derived(store.settings.apiKey);
  const modelInUse = $derived(modelOrder(model, store.settings.available)[0]);
  onMount(refresh);
  async function refresh() { usage = await estimate(); }

  async function backup() {
    backingUp = true;
    try {
      const json = await makeBackup($state.snapshot(store.notes), (n) => store.pagesOf(n), withImages);
      const name = `Scribe backup ${new Date().toISOString().slice(0, 10)}.json`;
      const r = await saveFile(name, json, 'application/json');
      if (r === 'saved') ui.snack(`Saved ${name}`);
    } catch { ui.snack('Couldn’t make the backup. Try without page images.'); }
    backingUp = false;
  }
  async function restore(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    importing = true;
    try {
      const { notes, pages } = await readBackup(await file.text());
      const n = await store.importNotes(notes, pages);
      ui.snack(n ? `Added ${n} ${n === 1 ? 'note' : 'notes'}` : 'Nothing new: those notes are already here.');
      refresh();
    } catch (err) {
      ui.snack(err instanceof BackupError ? err.message : 'Couldn’t read that file.');
    }
    importing = false;
  }
  async function wipe() {
    await store.removeAll();
    confirmWipe = false;
    refresh();
    ui.snack('All notes deleted');
  }
  async function askPersist() {
    const ok = await persist();
    await store.saveSettings({ persisted: ok });
    ui.snack(ok ? 'Your notes are now protected from automatic clean-up.' : 'Your browser said no. Install Scribe as an app, or back up regularly.');
  }
</script>

<TopBar back="" title="Settings" />

<main class="settings">
  <Card label="Gemini key">
    <div class="sec">
      <div class="sh">
        <h2 class="t-h3">Gemini key</h2>
        {#if key}<span class="pill ok t-small"><Icon name="check-circle" size={14} fill /> Connected</span>{/if}
      </div>
      {#if key && !replacing}
        <p class="t-body dim">Using the key ending <b class="mono">…{key.slice(-4)}</b>. It’s stored only on this device and sent only to Google.</p>
        <div class="row wrap">
          <Button size="sm" variant="secondary" onclick={() => (replacing = true)}>Replace key</Button>
          <Button size="sm" variant="ghost" onclick={() => (confirmKey = true)}>Remove</Button>
          <Button size="sm" variant="ghost" href="https://aistudio.google.com/apikey" target="_blank" icon="arrow-square-out">Manage in AI Studio</Button>
        </div>
      {:else}
        <p class="t-body dim">Scribe reads handwriting with Google’s Gemini, using your own free key.</p>
        <KeySetup compact={!!key} onsaved={() => (replacing = false)} />
        {#if replacing}<Button size="sm" variant="ghost" onclick={() => (replacing = false)}>Keep the current key</Button>{/if}
      {/if}
    </div>
  </Card>

  <Card label="Reading">
    <div class="sec">
      <h2 class="t-h3">Reading</h2>
      <div class="field">
        <span class="t-label dim" id="m-l">Model</span>
        <Segmented label="Model" options={(Object.keys(MODELS) as ModelChoice[]).map((k) => ({ value: k, label: MODELS[k].label }))} bind:value={model} />
        <p class="t-small dim">{MODELS[model].hint} <span class="faint">Uses <span class="mono">{modelInUse}</span>.</span></p>
      </div>
      <div class="field">
        <span class="t-label dim">Default style</span>
        <Segmented label="Default style" options={STYLES} bind:value={style} />
        <p class="t-small dim">{STYLES.find((s) => s.value === style)?.hint}</p>
      </div>
    </div>
  </Card>

  <Card label="Appearance">
    <div class="sec">
      <h2 class="t-h3">Appearance</h2>
      <Segmented label="Theme" options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} bind:value={theme} />
    </div>
  </Card>

  <Card label="Storage and backup">
    <div class="sec">
      <h2 class="t-h3">Storage and backup</h2>
      <p class="t-body dim">
        {store.notes.length} {store.notes.length === 1 ? 'note' : 'notes'}{#if usage}, using {fmtBytes(usage.used)} on this device{/if}.
        Notes live only here. Back up to move them to another device or keep a copy.
      </p>
      {#if store.settings.persisted === false && !native}
        <Notice tone="warn" title="Your browser may clear notes when it’s short of space">
          Install Scribe as an app, or allow persistent storage, and back up now and then.
          {#snippet action()}<Button size="sm" variant="secondary" onclick={askPersist}>Allow</Button>{/snippet}
        </Notice>
      {/if}
      <label class="check t-body">
        <input type="checkbox" bind:checked={withImages} />
        <span>Include page images <span class="faint t-small">(bigger file; needed to read notes again later)</span></span>
      </label>
      <div class="row wrap">
        <Button variant="secondary" icon="download-simple" onclick={backup} busy={backingUp} disabled={!store.notes.length}>Back up notes</Button>
        <Button variant="secondary" icon="upload-simple" onclick={() => fileInput?.click()} busy={importing}>Restore from backup</Button>
      </div>
      <p class="t-small faint">Restore adds notes from a backup and skips any already here. Scribe 1 exports work too.</p>
      <input bind:this={fileInput} type="file" accept="application/json,.json" class="visually-hidden" onchange={restore} tabindex="-1" aria-hidden="true" />
      <hr />
      <div class="row wrap between">
        <div><p class="t-label">Delete all notes</p><p class="t-small faint">Removes every note and page from this device.</p></div>
        <Button variant="secondary" size="sm" class="danger-text" onclick={() => (confirmWipe = true)} disabled={!store.notes.length && !store.draft.length}>Delete all</Button>
      </div>
    </div>
  </Card>

  <Card label="About">
    <div class="sec about">
      <Logo size={40} />
      <p class="t-body dim">Version {__VERSION__}. Turns pictures of handwritten pages into notes you can edit, copy and keep.</p>
      <p class="t-small dim">
        <b>Privacy.</b> Notes, page images and your key stay on this device. When you read a page, the images go from here to Google’s Gemini API
        under <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noopener">Google’s terms</a>. Scribe has no server, no account and no analytics.
      </p>
      <div class="links">
        {#if !native}<a class="t-label" href={RELEASES} target="_blank" rel="noopener"><Icon name="download-simple" size={16} /> Get the Android app</a>{/if}
        <a class="t-label" href="mailto:hello@ayokunleoriolowo.com"><Icon name="envelope-simple" size={16} /> hello@ayokunleoriolowo.com</a>
      </div>
      <p class="t-small faint by">Designed and built by <a href={SITE} target="_blank" rel="noopener">Ayokunle Oriolowo</a></p>
    </div>
  </Card>
</main>

<Dialog bind:open={confirmKey} label="Remove your key?" width={420}>
  <div class="dlg">
    <h2 class="t-h2">Remove your key?</h2>
    <p class="t-body dim">Your notes stay. Scribe can’t read new pages until you add a key again.</p>
    <div class="row end">
      <Button variant="ghost" onclick={() => (confirmKey = false)}>Cancel</Button>
      <Button variant="danger" onclick={async () => { await store.removeKey(); confirmKey = false; ui.snack('Key removed'); }}>Remove key</Button>
    </div>
  </div>
</Dialog>

<Dialog bind:open={confirmWipe} label="Delete all notes?" width={420}>
  <div class="dlg">
    <h2 class="t-h2">Delete all {store.notes.length} {store.notes.length === 1 ? 'note' : 'notes'}?</h2>
    <p class="t-body dim">This can’t be undone. If you might want them later, back up first.</p>
    <div class="row end">
      <Button variant="ghost" onclick={() => (confirmWipe = false)}>Cancel</Button>
      <Button variant="danger" onclick={wipe}>Delete everything</Button>
    </div>
  </div>
</Dialog>

<style>
  .settings { max-width: 640px; margin: 0 auto; padding: 8px 16px calc(48px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 14px; }
  .sec { display: flex; flex-direction: column; gap: 14px; }
  .sh { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .field { display: flex; flex-direction: column; gap: 8px; }
  .pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: var(--r-pill); font-weight: 600; }
  .pill.ok { background: var(--ok-soft); color: var(--ok); }
  .mono { font-family: var(--mono); font-size: .92em; }
  b.mono { color: var(--text); font-weight: 600; }
  .wrap { flex-wrap: wrap; }
  .between { justify-content: space-between; }
  .check { display: flex; gap: 10px; align-items: flex-start; cursor: pointer; }
  .check input { width: 18px; height: 18px; margin: 2px 0 0; accent-color: var(--accent); flex: none; }
  hr { border: 0; border-top: 1px solid var(--line); margin: 4px 0; width: 100%; }
  :global(.danger-text) { color: var(--alarm) !important; }
  .about { gap: 12px; }
  .about b { color: var(--text); font-weight: 600; }
  .links { display: flex; flex-direction: column; gap: 10px; }
  .links a { display: inline-flex; align-items: center; gap: 8px; text-decoration: none; }
  .by { margin-top: 4px; }
  .dlg { display: flex; flex-direction: column; gap: 12px; }
  .end { justify-content: flex-end; margin-top: 8px; }
</style>
