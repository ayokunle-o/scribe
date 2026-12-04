<script lang="ts">
  // Getting a Gemini key and checking it. Used on the welcome screen and in Settings.
  import Field from '../ui/Field.svelte';
  import Button from '../ui/Button.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import Icon from '../ui/Icon.svelte';
  import { store } from '../lib/store.svelte';
  import { GeminiError, looksLikeKey } from '../lib/gemini';
  import { ui } from '../lib/ui.svelte';

  let { onsaved, compact = false }: { onsaved?: () => void; compact?: boolean } = $props();
  let key = $state('');
  let show = $state(false);
  let busy = $state(false);
  let error = $state('');

  async function save(e?: Event) {
    e?.preventDefault();
    error = '';
    const k = key.trim();
    if (!k) { error = 'Paste your key first.'; return; }
    if (!looksLikeKey(k)) { error = 'That doesn’t look like a Gemini key. Copy the whole key from Google AI Studio, with no spaces.'; return; }
    if (!ui.online) { error = 'You’re offline. Connect, then check the key.'; return; }
    busy = true;
    try {
      await store.setKey(k);
      key = '';
      ui.snack('Key saved. You’re ready to read pages.');
      onsaved?.();
    } catch (err) {
      const g = err as GeminiError;
      error = g.kind === 'key' ? 'Google didn’t accept that key. Check you copied all of it, and that it hasn’t been deleted.'
        : g.kind === 'offline' ? 'You’re offline. Connect, then check the key.'
        : g.kind === 'quota' ? 'Google accepted the key but says it’s over its limit right now. Try again in a minute.'
        : 'Couldn’t reach Google to check the key. Try again in a moment.';
    } finally { busy = false; }
  }
</script>

<form class="key" onsubmit={save} novalidate>
  {#if !compact}
    <ol class="steps t-body">
      <li><span class="n">1</span><span>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio <Icon name="arrow-up-right" size={14} /></a> and sign in with a Google account.</span></li>
      <li><span class="n">2</span><span>Choose <b>Create API key</b>. It’s free; no card needed.</span></li>
      <li><span class="n">3</span><span>Copy the key and paste it below.</span></li>
    </ol>
  {/if}
  <Field label="Gemini API key" bind:value={key} type={show ? 'text' : 'password'} placeholder="Paste your key" mono icon="key" {error}
    autocomplete="off" hint="Stored only on this device. Sent only to Google.">
    {#snippet trailing()}
      <IconButton icon={show ? 'eye' : 'lock-simple'} label={show ? 'Hide key' : 'Show key'} size={36} onclick={() => (show = !show)} />
    {/snippet}
  </Field>
  <Button variant="primary" type="submit" size="lg" full {busy}>{busy ? 'Checking with Google…' : 'Check and save key'}</Button>
</form>

<style>
  .key { display: flex; flex-direction: column; gap: 20px; }
  .steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; color: var(--text-2); }
  .steps li { display: flex; gap: 12px; align-items: flex-start; }
  .steps b { color: var(--text); font-weight: 600; }
  .n { flex: none; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: var(--field); color: var(--text);
    font: 600 12px/1 var(--sans); margin-top: -1px; }
  a { font-weight: 600; white-space: nowrap; }
</style>
