<script lang="ts">
  // A sheet of paper on the desk. Pass `onclick` to make the whole card one button.
  import type { Snippet } from 'svelte';
  let { children, onclick, label, pad = 20, class: cls = '' }: { children: Snippet; onclick?: () => void; label?: string; pad?: number; class?: string } = $props();
</script>

{#if onclick}
  <button class={`card press ${cls}`} style={`--pad:${pad}px`} aria-label={label} {onclick}>{@render children()}</button>
{:else}
  <section class={`card ${cls}`} style={`--pad:${pad}px`} aria-label={label}>{@render children()}</section>
{/if}

<style>
  .card { display: block; width: 100%; padding: var(--pad); border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surface);
    box-shadow: var(--shadow-1); color: var(--text); text-align: left; font: inherit; }
  .press { cursor: pointer; transition: border-color var(--fast) var(--ease), transform var(--base) var(--ease), box-shadow var(--base) var(--ease); }
  .press:hover { border-color: var(--line-strong); box-shadow: var(--page-shadow); }
  .press:active { transform: scale(.995); }
</style>
