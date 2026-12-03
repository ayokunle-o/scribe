<script lang="ts">
  // What the reading job is doing, or what went wrong with it. Shared by the new-note screen and "Read again".
  import Spinner from '../ui/Spinner.svelte';
  import Button from '../ui/Button.svelte';
  import Notice from '../ui/Notice.svelte';
  import { store } from '../lib/store.svelte';
  import { ERROR_COPY } from '../lib/gemini';
  import { ui } from '../lib/ui.svelte';

  let { onretry }: { onretry?: () => void } = $props();
  let now = $state(Date.now());
  $effect(() => {
    if (store.job.state !== 'reading' && store.job.state !== 'preparing') return;
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });
  const secs = $derived(store.job.state === 'reading' ? Math.max(0, Math.round((now - store.job.started) / 1000)) : 0);
  const line = $derived(store.job.state === 'preparing' ? 'Preparing pages'
    : secs < 8 ? 'Reading the handwriting' : secs < 20 ? 'Working out the structure' : secs < 45 ? 'Still reading. Long pages take a little while.' : 'Taking longer than usual. You can keep waiting or stop.');
</script>

{#if store.job.state === 'preparing' || store.job.state === 'reading'}
  <div class="busy" role="status" aria-live="polite">
    <Spinner size={22} label="Reading" />
    <div class="txt">
      <p class="t-label">{line}</p>
      <p class="t-small faint">{store.job.pages} {store.job.pages === 1 ? 'page' : 'pages'}{secs ? ` · ${secs}s` : ''}</p>
    </div>
    <Button variant="ghost" size="sm" onclick={() => store.cancel()}>Stop</Button>
  </div>
{:else if store.job.state === 'error'}
  {@const kind = store.job.kind}
  {@const copy = ERROR_COPY[kind]}
  <Notice tone="error" title={copy.title}>
    <p>{copy.body}</p>
    {#if store.job.detail && (kind === 'unknown' || kind === 'unreadable' || kind === 'busy')}
      <details><summary>Details</summary><pre>{store.job.detail}</pre></details>
    {/if}
    <div class="acts">
      {#if kind === 'key' || kind === 'model'}
        <Button size="sm" variant="secondary" onclick={() => { store.dismissError(); ui.go('settings'); }}>Open Settings</Button>
      {/if}
      {#if kind !== 'key' && onretry}<Button size="sm" variant="secondary" icon="arrows-clockwise" onclick={onretry} disabled={!ui.online}>Try again</Button>{/if}
      <Button size="sm" variant="ghost" onclick={() => store.dismissError()}>Dismiss</Button>
    </div>
  </Notice>
{/if}

<style>
  .busy { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: var(--r-md); background: var(--accent-soft); color: var(--accent-text); }
  .txt { flex: 1; min-width: 0; }
  .txt .t-label { color: var(--text); }
  .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  details { margin-top: 8px; }
  summary { cursor: pointer; color: var(--text-2); }
  pre { white-space: pre-wrap; word-break: break-word; font: 12px/16px var(--mono); color: var(--text-2); margin: 6px 0 0; max-height: 140px; overflow: auto; }
</style>
