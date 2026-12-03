<script lang="ts">
  import { ui } from '../lib/ui.svelte';
</script>

<div class="wrap" aria-live="polite">
  {#if ui.toast}
    {#key ui.toast.id}
      <div class="snack" role="status">
        <span>{ui.toast.text}</span>
        {#if ui.toast.action}<button onclick={() => { ui.toast?.action?.run(); ui.toast = null; }}>{ui.toast.action.label}</button>{/if}
      </div>
    {/key}
  {/if}
</div>

<style>
  .wrap { position: fixed; left: 0; right: 0; bottom: calc(var(--snack-lift, 24px) + var(--safe-bottom)); z-index: 200; display: flex; justify-content: center; pointer-events: none; padding: 0 16px; }
  .snack { display: flex; align-items: center; gap: 16px; max-width: 520px; padding: 12px 18px; border-radius: var(--r-md); background: var(--snack-bg); color: var(--snack-text);
    box-shadow: var(--shadow-float); font: 500 14px/20px var(--sans); pointer-events: auto; animation: rise-in var(--base) var(--ease); }
  button { border: 0; background: none; color: inherit; font: 700 14px/20px var(--sans); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; padding: 0; }
</style>
