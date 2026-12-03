<script lang="ts">
  // Round icon-only button. The label is required: it's the tooltip and what screen readers say.
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';
  let {
    icon, label, onclick, variant = 'plain', size = 40, active = false, disabled = false, pressed, type = 'button', class: cls = '', href,
  }: {
    icon: IconName; label: string; onclick?: (e: MouseEvent) => void; variant?: 'plain' | 'soft' | 'solid' | 'onimage';
    size?: number; active?: boolean; disabled?: boolean; pressed?: boolean; type?: 'button' | 'submit'; class?: string; href?: string;
  } = $props();
</script>

{#if href}
  <a class={`ib ${variant} ${cls}`} {href} aria-label={label} title={label} style={`width:${size}px;height:${size}px`}>
    <Icon name={icon} size={Math.round(size * 0.5)} />
  </a>
{:else}
  <button class={`ib ${variant} ${cls}`} class:active {type} {disabled} aria-label={label} title={label} aria-pressed={pressed}
    style={`width:${size}px;height:${size}px`} {onclick}>
    <Icon name={icon} fill={active} size={Math.round(size * 0.5)} />
  </button>
{/if}

<style>
  .ib { display: inline-grid; place-items: center; flex: none; padding: 0; border: 0; border-radius: 50%; cursor: pointer; color: var(--text);
    background: transparent; text-decoration: none; transition: background var(--fast) var(--ease), color var(--fast) var(--ease); }
  .ib:hover:not(:disabled) { background: var(--field); }
  .ib:disabled { opacity: .35; cursor: default; }
  .soft { background: var(--field); }
  .soft:hover:not(:disabled) { background: var(--hover); }
  .solid { background: var(--accent); color: var(--on-accent); }
  .solid:hover:not(:disabled) { background: var(--accent-hi); }
  .onimage { background: rgba(20, 20, 19, .62); color: #fff; backdrop-filter: blur(6px); }
  .onimage:hover:not(:disabled) { background: rgba(20, 20, 19, .8); }
  .active { color: var(--accent-text); }
</style>
