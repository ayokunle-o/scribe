<script lang="ts">
  // The bar at the top of every screen. Becomes solid once you scroll.
  import type { Snippet } from 'svelte';
  import IconButton from '../ui/IconButton.svelte';
  import { ui } from '../lib/ui.svelte';
  let { back, title, children, onback }: { back?: string; title?: string; children?: Snippet; onback?: () => void } = $props();
  let scrolled = $state(false);
  $effect(() => {
    const on = () => (scrolled = scrollY > 4);
    on(); addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  });
</script>

<header class:scrolled>
  <div class="in">
    {#if back !== undefined}<IconButton icon="arrow-left" label="Back" onclick={() => (onback ? onback() : ui.back(back))} />{/if}
    {#if title}<h1 class="t-h3 title">{title}</h1>{/if}
    {@render children?.()}
  </div>
</header>

<style>
  header { position: sticky; top: 0; z-index: 40; padding-top: var(--safe-top); background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-bottom: 1px solid transparent; transition: border-color var(--base) var(--ease); }
  header.scrolled { border-bottom-color: var(--line); }
  .in { display: flex; align-items: center; gap: 4px; height: 60px; max-width: var(--app-w); margin: 0 auto; padding: 0 12px; }
  .title { margin-left: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
