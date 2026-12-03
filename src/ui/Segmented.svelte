<script lang="ts" generics="T extends string">
  // A row of mutually exclusive choices (a radio group that looks like one control). Arrow keys move between options.
  let { label, options, value = $bindable(), disabled = false, size = 'md' }:
    { label: string; options: { value: T; label: string; hint?: string }[]; value: T; disabled?: boolean; size?: 'sm' | 'md' } = $props();
  let root = $state<HTMLElement>();
  function key(e: KeyboardEvent) {
    const i = options.findIndex((o) => o.value === value);
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + options.length) % options.length;
    value = options[n].value;
    (root?.querySelectorAll('button')[n] as HTMLButtonElement | undefined)?.focus();
  }
</script>

<div class={`seg ${size}`} role="radiogroup" aria-label={label} bind:this={root} onkeydown={key} tabindex="-1">
  {#each options as o (o.value)}
    <button type="button" role="radio" aria-checked={value === o.value} tabindex={value === o.value ? 0 : -1} {disabled}
      title={o.hint} onclick={() => (value = o.value)}>{o.label}</button>
  {/each}
</div>

<style>
  .seg { display: flex; padding: 3px; gap: 2px; border-radius: var(--r-md); background: var(--field); outline: none; }
  button { flex: 1; height: 38px; padding: 0 12px; border: 0; border-radius: 11px; background: transparent; color: var(--text-2);
    font: 600 14px/1 var(--sans); cursor: pointer; white-space: nowrap; transition: background var(--fast) var(--ease), color var(--fast) var(--ease), box-shadow var(--fast) var(--ease); }
  .sm button { height: 30px; font-size: 13px; border-radius: 8px; }
  button:hover:not(:disabled):not([aria-checked='true']) { color: var(--text); }
  button[aria-checked='true'] { background: var(--raised); color: var(--text); box-shadow: var(--shadow-1), 0 0 0 1px var(--line); }
  button:disabled { cursor: default; opacity: .5; }
</style>
