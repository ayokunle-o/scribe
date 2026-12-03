<script lang="ts">
  // Text field with a visible label above it. Optional hint below; an error replaces the hint.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';
  let {
    label, value = $bindable(''), placeholder = '', type = 'text', icon, hint = '', error = '', autocomplete = 'off', inputmode,
    input = $bindable(), onkeydown, oninput, trailing, hideLabel = false, id = `f-${Math.random().toString(36).slice(2, 8)}`, mono = false,
  }: {
    label: string; value?: string; placeholder?: string; type?: string; icon?: IconName; hint?: string; error?: string; autocomplete?: string;
    inputmode?: 'url' | 'text' | 'email' | 'search'; input?: HTMLInputElement; onkeydown?: (e: KeyboardEvent) => void; oninput?: (e: Event) => void;
    trailing?: Snippet; hideLabel?: boolean; id?: string; mono?: boolean;
  } = $props();
</script>

<div class="field" class:has-error={!!error}>
  <label for={id} class="t-label" class:visually-hidden={hideLabel}>{label}</label>
  <span class="box">
    {#if icon}<span class="lead"><Icon name={icon} size={18} /></span>{/if}
    <input {id} bind:this={input} bind:value {type} {placeholder} autocomplete={autocomplete as AutoFill} {inputmode} {onkeydown} {oninput}
      class:mono aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-msg` : undefined} spellcheck="false" />
    {@render trailing?.()}
  </span>
  {#if error}<span id={`${id}-msg`} class="t-small err" role="alert">{error}</span>
  {:else if hint}<span id={`${id}-msg`} class="t-small faint">{hint}</span>{/if}
</div>

<style>
  .field { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  label { color: var(--text-2); }
  .box { display: flex; align-items: center; gap: 4px; height: 48px; padding: 0 6px 0 14px; border-radius: var(--r-md); background: var(--field);
    border: 1px solid transparent; transition: border-color var(--fast) var(--ease), box-shadow var(--fast) var(--ease), background var(--fast) var(--ease); }
  .box:hover { border-color: var(--line-strong); }
  .box:focus-within { border-color: var(--accent); background: var(--surface); box-shadow: 0 0 0 3px var(--accent-soft); }
  .has-error .box { border-color: var(--alarm); }
  .lead { color: var(--text-3); display: grid; place-items: center; margin-right: 4px; }
  input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: var(--text); font: 400 16px/1 var(--sans); }
  input.mono { font-family: var(--mono); font-size: 14px; letter-spacing: .2px; }
  input::placeholder { color: var(--text-3); opacity: 1; }
  input[type='search']::-webkit-search-cancel-button { display: none; }
</style>
