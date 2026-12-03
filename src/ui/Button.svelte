<script lang="ts">
  // primary = the one main action on a screen (ink blue). secondary = useful, outlined. ghost = quiet. danger = destructive.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import Spinner from './Spinner.svelte';
  import type { IconName } from './icons';

  let {
    variant = 'secondary', size = 'md', icon, href, target, type = 'button', disabled = false, busy = false, full = false,
    onclick, children, label, class: cls = '',
  }: {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg'; icon?: IconName; href?: string; target?: string;
    type?: 'button' | 'submit'; disabled?: boolean; busy?: boolean; full?: boolean; onclick?: (e: MouseEvent) => void;
    children?: Snippet; label?: string; class?: string;
  } = $props();
  const iconSize = $derived(size === 'lg' ? 20 : size === 'sm' ? 16 : 18);
</script>

{#if href && !disabled}
  <a class={`btn ${variant} ${size} ${cls}`} class:full {href} {target} rel={target === '_blank' ? 'noopener' : undefined} aria-label={label} {onclick}>
    {#if icon}<Icon name={icon} size={iconSize} />{/if}{#if children}<span>{@render children()}</span>{/if}
  </a>
{:else}
  <button class={`btn ${variant} ${size} ${cls}`} class:full {type} disabled={disabled || busy} aria-busy={busy || undefined} aria-label={label} {onclick}>
    {#if busy}<Spinner size={iconSize} />{:else if icon}<Icon name={icon} size={iconSize} />{/if}{#if children}<span>{@render children()}</span>{/if}
  </button>
{/if}

<style>
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid transparent; border-radius: var(--r-md);
    font: 600 15px/1 var(--sans); letter-spacing: -.1px; text-decoration: none; cursor: pointer; white-space: nowrap; user-select: none;
    transition: background var(--fast) var(--ease), border-color var(--fast) var(--ease), color var(--fast) var(--ease), transform var(--fast) var(--ease); }
  .btn:active:not(:disabled) { transform: scale(.98); }
  .btn:disabled { cursor: default; opacity: .45; }
  .full { width: 100%; }
  .sm { height: 34px; padding: 0 12px; font-size: 13px; gap: 6px; border-radius: var(--r-sm); }
  .md { height: 44px; padding: 0 18px; }
  .lg { height: 54px; padding: 0 24px; font-size: 16px; border-radius: var(--r-lg); }

  .primary { background: var(--accent); color: var(--on-accent); }
  .primary:hover:not(:disabled) { background: var(--accent-hi); }
  .secondary { background: transparent; color: var(--text); border-color: var(--line-strong); }
  .secondary:hover:not(:disabled) { background: var(--field); border-color: var(--strong); }
  .ghost { background: transparent; color: var(--text); }
  .ghost:hover:not(:disabled) { background: var(--field); }
  .danger { background: var(--alarm); color: var(--on-alarm); }
  .danger:hover:not(:disabled) { filter: brightness(1.06); }
</style>
