<script lang="ts">
  // An inline message strip: info, warning, error or success. Optional action on the right.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';
  let { tone = 'info', icon, title, children, action }: { tone?: 'info' | 'warn' | 'error' | 'ok'; icon?: IconName; title?: string; children?: Snippet; action?: Snippet } = $props();
  const glyph = $derived(icon ?? (tone === 'error' ? 'warning-circle' : tone === 'ok' ? 'check-circle' : tone === 'warn' ? 'warning-circle' : 'info'));
</script>

<div class={`notice ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
  <span class="ic"><Icon name={glyph} size={20} /></span>
  <div class="txt">
    {#if title}<p class="t-label head">{title}</p>{/if}
    {#if children}<div class="t-small body">{@render children()}</div>{/if}
  </div>
  {#if action}<div class="act">{@render action()}</div>{/if}
</div>

<style>
  .notice { display: flex; align-items: flex-start; gap: 12px; padding: 12px 14px; border-radius: var(--r-md); background: var(--field); }
  .ic { display: grid; place-items: center; height: 20px; color: var(--text-2); }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; padding-top: 1px; }
  .head { color: var(--text); font-size: 14px; line-height: 18px; }
  .body { color: var(--text-2); }
  .act { align-self: center; }
  .info { background: var(--accent-soft); } .info .ic { color: var(--accent-text); }
  .warn { background: var(--warn-soft); } .warn .ic { color: var(--warn); }
  .error { background: var(--alarm-soft); } .error .ic { color: var(--alarm); }
  .ok { background: var(--ok-soft); } .ok .ic { color: var(--ok); }
</style>
