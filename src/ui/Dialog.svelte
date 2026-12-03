<script lang="ts">
  // Modal dialog. Moves focus in on open and back to where it was on close; Escape and the scrim close it.
  // On narrow screens it becomes a bottom sheet.
  import type { Snippet } from 'svelte';
  import IconButton from './IconButton.svelte';
  let { open = $bindable(false), label, width = 460, children, onclose, dismissable = true }:
    { open?: boolean; label: string; width?: number; children: Snippet; onclose?: () => void; dismissable?: boolean } = $props();
  let box = $state<HTMLElement>();
  const close = () => { if (!dismissable) return; open = false; onclose?.(); };
  $effect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    queueMicrotask(() => (box?.querySelector<HTMLElement>('[autofocus], input, textarea, button:not(.x button)') ?? box)?.focus());
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab' && box) {
        const f = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, textarea, select, [tabindex]:not([tabindex="-1"])')];
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', key, true);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key, true); document.body.style.overflow = ''; back?.focus?.(); };
  });
</script>

{#if open}
  <div class="scrim" role="presentation" onclick={close}></div>
  <div class="dialog" role="dialog" aria-modal="true" aria-label={label} tabindex="-1" bind:this={box} style={`--w:${width}px`}>
    {#if dismissable}<span class="x"><IconButton icon="x" label="Close" size={36} onclick={close} /></span>{/if}
    {@render children()}
  </div>
{/if}

<style>
  .scrim { position: fixed; inset: 0; z-index: 100; background: var(--scrim); animation: fade-in var(--base) var(--ease); }
  .dialog { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 101; width: min(var(--w), calc(100vw - 24px));
    max-height: calc(100dvh - 32px); overflow: auto; padding: 28px; border-radius: var(--r-xl); background: var(--raised); color: var(--text);
    box-shadow: var(--shadow-float); outline: none; animation: pop var(--slow) var(--ease); }
  .x { position: absolute; top: 14px; right: 14px; color: var(--text-2); }
  @keyframes pop { from { opacity: 0; transform: translate(-50%, calc(-50% + 10px)); } }
  @media (max-width: 560px) {
    .dialog { left: 0; right: 0; top: auto; bottom: 0; transform: none; width: 100%; max-height: 88dvh; border-radius: var(--r-xl) var(--r-xl) 0 0;
      padding: 24px 20px calc(24px + var(--safe-bottom)); animation: sheet var(--slow) var(--ease); }
    @keyframes sheet { from { transform: translateY(24px); opacity: 0; } }
  }
</style>
