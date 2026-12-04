<script lang="ts">
  // First run. Two steps: what Scribe does, then the key. The key can wait; the app works without it, it just can't read yet.
  import Logo from '../ui/Logo.svelte';
  import Button from '../ui/Button.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import PageArt from '../components/PageArt.svelte';
  import KeySetup from '../components/KeySetup.svelte';
  import { store } from '../lib/store.svelte';
  import { ui } from '../lib/ui.svelte';

  let step = $state<1 | 2>(store.settings.apiKey ? 2 : 1);
  async function finish(to = '') {
    await store.saveSettings({ onboarded: true });
    ui.go(to, true);
  }
</script>

<main class="welcome">
  {#if step === 1}
    <section class="one" aria-labelledby="w-title">
      <Logo size={64} />
      <div class="art"><PageArt size={340} /></div>
      <div class="copy">
        <h1 id="w-title" class="t-display">Handwriting in.<br />Notes out.</h1>
        <p class="t-read dim">Take a picture of your handwritten notes. Scribe reads them and gives you clean text you can edit, copy and keep.</p>
      </div>
      <div class="cta">
        <Button variant="primary" size="lg" full onclick={() => (step = 2)}>Get started</Button>
        <p class="t-small faint">Your notes stay on this device. No account.</p>
      </div>
    </section>
  {:else}
    <section class="two" aria-labelledby="k-title">
      <div class="bar"><IconButton icon="arrow-left" label="Back" onclick={() => (step = 1)} /></div>
      <div class="copy">
        <p class="t-micro faint">One-time setup</p>
        <h1 id="k-title" class="t-h1">Connect your Gemini key</h1>
        <p class="t-body dim">Scribe uses Google’s Gemini to read handwriting. It runs on your own free key, so pages go straight from this device to Google and nowhere else, and nobody else pays for or sees your usage.</p>
      </div>
      <KeySetup onsaved={() => finish('new')} />
      <Button variant="ghost" full onclick={() => finish('')}>I’ll do this later</Button>
    </section>
  {/if}
</main>

<style>
  .welcome { min-height: 100dvh; display: grid; place-items: center; padding: calc(24px + var(--safe-top)) 20px calc(24px + var(--safe-bottom)); }
  section { width: 100%; max-width: 440px; display: flex; flex-direction: column; gap: 28px; animation: rise-in var(--slow) var(--ease); }
  .one { align-items: center; text-align: center; }
  .art { margin: 8px 0 0; }
  .copy { display: flex; flex-direction: column; gap: 12px; }
  .cta { width: 100%; display: flex; flex-direction: column; gap: 12px; align-items: center; }
  .two { gap: 24px; }
  .bar { margin: -8px 0 -8px -10px; }
  .two .copy p.t-micro { margin-bottom: -4px; }
</style>
