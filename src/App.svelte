<script lang="ts">
  import { onMount } from 'svelte';
  import { store } from './lib/store.svelte';
  import { ui, applyTheme } from './lib/ui.svelte';
  import { handleHardwareBack } from './lib/platform';
  import Snackbar from './ui/Snackbar.svelte';
  import Spinner from './ui/Spinner.svelte';
  import Notice from './ui/Notice.svelte';
  import Logo from './ui/Logo.svelte';
  import Library from './routes/Library.svelte';
  import NewNote from './routes/NewNote.svelte';
  import NoteView from './routes/NoteView.svelte';
  import Settings from './routes/Settings.svelte';
  import Welcome from './routes/Welcome.svelte';

  onMount(() => { store.load(); handleHardwareBack(); });

  // Theme follows the setting, and the system when set to System.
  $effect(() => {
    const t = store.settings.theme;
    applyTheme(t);
    if (t !== 'system') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });

  // First run goes to the welcome screens; after that, never again.
  $effect(() => {
    if (store.ready && !store.storageError && !store.settings.onboarded && ui.route.name !== 'welcome') ui.go('welcome', true);
  });
</script>

{#if !store.ready}
  <div class="boot" aria-busy="true"><Logo size={48} /><Spinner size={20} label="Opening Scribe" /></div>
{:else if store.storageError}
  <main class="boot">
    <Logo size={48} />
    <div class="fatal"><Notice tone="error" title="Scribe can’t save notes here">{store.storageError}</Notice></div>
  </main>
{:else}
  {#if !ui.online}
    <div class="offline" role="status"><span>You’re offline. Your notes are all here; reading new pages needs a connection.</span></div>
  {/if}
  {#key ui.route.name}
    <div class="screen">
      {#if ui.route.name === 'welcome'}<Welcome />
      {:else if ui.route.name === 'new'}<NewNote />
      {:else if ui.route.name === 'note'}<NoteView id={ui.route.id} />
      {:else if ui.route.name === 'settings'}<Settings />
      {:else}<Library />{/if}
    </div>
  {/key}
{/if}
<Snackbar />

<style>
  .boot { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; color: var(--text-3); padding: 24px; }
  .fatal { max-width: 440px; }
  .screen { animation: fade-in var(--base) var(--ease); }
  .offline { position: sticky; top: 0; z-index: 50; padding: calc(8px + var(--safe-top)) 16px 8px; background: var(--text); color: var(--bg);
    font: 500 13px/18px var(--sans); text-align: center; }
</style>
