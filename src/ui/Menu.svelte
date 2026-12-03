<script lang="ts">
  // Small menu opened from an icon button. Arrow keys move, Escape closes, choosing an item runs it.
  import IconButton from './IconButton.svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';

  export interface MenuItem { label: string; icon: IconName; onclick?: () => void; href?: string; danger?: boolean; divider?: boolean }
  let { items, icon = 'dots-three-vertical', label = 'More', align = 'right', up = false }:
    { items: MenuItem[]; icon?: IconName; label?: string; align?: 'left' | 'right'; up?: boolean } = $props();
  let open = $state(false);
  let root = $state<HTMLElement>();
  const list = () => [...(root?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
  $effect(() => {
    if (!open) return;
    queueMicrotask(() => list()[0]?.focus());
    const away = (e: Event) => { if (root && !root.contains(e.target as Node)) open = false; };
    const key = (e: KeyboardEvent) => {
      const els = list(), i = els.indexOf(document.activeElement as HTMLElement);
      if (e.key === 'Escape') { open = false; root?.querySelector<HTMLElement>('.ib')?.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
    };
    document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', key); };
  });
</script>

<span class="menu" bind:this={root}>
  <IconButton {icon} {label} onclick={() => (open = !open)} pressed={open} />
  {#if open}
    <div class="list" class:left={align === 'left'} class:up role="menu" aria-label={label}>
      {#each items as it}
        {#if it.divider}<hr />{/if}
        {#if it.href}
          <a class="item" class:danger={it.danger} role="menuitem" href={it.href} target="_blank" rel="noopener" onclick={() => (open = false)}>
            <Icon name={it.icon} size={18} />{it.label}
          </a>
        {:else}
          <button class="item" class:danger={it.danger} role="menuitem" onclick={() => { open = false; it.onclick?.(); }}>
            <Icon name={it.icon} size={18} />{it.label}
          </button>
        {/if}
      {/each}
    </div>
  {/if}
</span>

<style>
  .menu { position: relative; display: inline-flex; }
  .list { position: absolute; top: calc(100% + 6px); right: 0; z-index: 60; min-width: 220px; padding: 5px; border-radius: var(--r-md);
    background: var(--raised); border: 1px solid var(--line); box-shadow: var(--shadow-float); animation: drop var(--fast) var(--ease); transform-origin: top right; }
  .list.left { right: auto; left: 0; transform-origin: top left; }
  .list.up { top: auto; bottom: calc(100% + 6px); transform-origin: bottom right; }
  @keyframes drop { from { opacity: 0; transform: scale(.97) translateY(-3px); } }
  .item { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 12px; border: 0; border-radius: 9px; background: none; color: var(--text);
    font: 500 15px/20px var(--sans); text-align: left; text-decoration: none; cursor: pointer; }
  .item :global(.icon) { color: var(--text-3); }
  .item:hover, .item:focus-visible { background: var(--field); outline: none; }
  .item.danger, .item.danger :global(.icon) { color: var(--alarm); }
  hr { border: 0; border-top: 1px solid var(--line); margin: 5px 6px; }
</style>
