<script lang="ts">
  // The Scribe logo. `lockup` (default): the handwritten word above the typeset word. `word`: typeset only.
  // `mark`: the handwritten S. Below 24px tall the lockup switches to `word`, where the script would turn into a smudge.
  import { LOCKUP, WORD, S_MARK } from './brand';
  let { size = 32, variant = 'lockup' }: { size?: number; variant?: 'lockup' | 'word' | 'mark' } = $props();
  const v = $derived(variant === 'lockup' && size < 24 ? 'word' : variant);
  const ratio = (vb: string) => { const [, , w, h] = vb.split(' ').map(Number); return w / h; };
  const vb = $derived(v === 'lockup' ? LOCKUP.viewBox : v === 'word' ? WORD.viewBox : S_MARK.viewBox);
</script>

<svg class="logo" role="img" aria-label="Scribe" viewBox={vb} height={size} width={Math.round(size * ratio(vb))}>
  {#if v === 'lockup'}
    {#each LOCKUP.paths as d}<path {d} />{/each}
  {:else if v === 'word'}
    <g transform={`translate(0 ${WORD.dy})`}>{#each WORD.shifted as d}<path {d} />{/each}</g>
    {#each WORD.paths as d}<path {d} />{/each}
  {:else}
    <path d={S_MARK.path} />
  {/if}
</svg>

<style>
  .logo { display: inline-block; flex: none; fill: currentColor; color: var(--text); vertical-align: middle; }
</style>
