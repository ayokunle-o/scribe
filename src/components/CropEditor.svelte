<script lang="ts">
  // Crop and straighten one page: drag the four corners onto the page's corners, rotate if it's sideways,
  // optionally clean it up (greyscale, whiter paper, darker ink). Corners also move with the arrow keys.
  import Button from '../ui/Button.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import Spinner from '../ui/Spinner.svelte';
  import { store } from '../lib/store.svelte';
  import { ui } from '../lib/ui.svelte';
  import type { Page } from '../lib/types';
  import type { Quad } from '../lib/image';

  let { page, onclose }: { page: Page; onclose: () => void } = $props();

  const inset = 0.04;
  const initial = (): Quad => [{ x: inset, y: inset }, { x: 1 - inset, y: inset }, { x: 1 - inset, y: 1 - inset }, { x: inset, y: 1 - inset }];
  let q = $state<Quad>(initial()); // in 0–1 of the image
  let clean = $state(false);
  let busy = $state<'' | 'rotate' | 'apply'>('');
  let stage = $state<HTMLElement>();
  let img = $state<HTMLImageElement>();
  let box = $state({ w: 0, h: 0 });
  let dragging = $state(-1);
  const current = $derived(store.draft.find((p) => p.id === page.id) ?? page);
  const src = $derived(store.url(current, 'full'));
  const names = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];

  function measure() { if (img) box = { w: img.clientWidth, h: img.clientHeight }; }
  $effect(() => {
    if (!img) return;
    const ro = new ResizeObserver(measure);
    ro.observe(img);
    return () => ro.disconnect();
  });
  $effect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onclose(); };
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  });

  function point(e: PointerEvent) {
    const r = img!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  }
  function down(i: number, e: PointerEvent) {
    dragging = i;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function move(e: PointerEvent) { if (dragging >= 0) q[dragging] = point(e); }
  function up() { dragging = -1; }
  function nudge(i: number, e: KeyboardEvent) {
    const step = e.shiftKey ? 0.05 : 0.01;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    q[i] = { x: Math.min(1, Math.max(0, q[i].x + d[0])), y: Math.min(1, Math.max(0, q[i].y + d[1])) };
  }

  async function turn(t: number) {
    busy = 'rotate';
    try { await store.rotatePage(page.id, t); q = initial(); } catch { ui.snack('Couldn’t rotate that page.'); }
    busy = '';
  }
  async function apply() {
    busy = 'apply';
    try {
      const quad = q.map((p) => ({ x: p.x * current.w, y: p.y * current.h })) as Quad;
      await store.cropPage(page.id, quad, clean);
      onclose();
    } catch { ui.snack('Couldn’t crop that page. Try again.'); }
    busy = '';
  }
  const path = $derived(q.map((p, i) => `${i ? 'L' : 'M'}${p.x * box.w} ${p.y * box.h}`).join(' ') + 'Z');
</script>

<div class="crop" role="dialog" aria-modal="true" aria-label="Crop and straighten page">
  <header>
    <IconButton icon="x" label="Cancel" onclick={onclose} disabled={!!busy} />
    <h2 class="t-h3">Crop and straighten</h2>
    <span class="spacer"></span>
    <Button variant="primary" size="sm" icon="check" onclick={apply} busy={busy === 'apply'} disabled={busy === 'rotate'}>Apply</Button>
  </header>

  <p class="t-small hint">Drag each corner to a corner of the page. Arrow keys nudge a selected corner.</p>

  <div class="stage" role="application" aria-label="Page corners" bind:this={stage} onpointermove={move} onpointerup={up} onpointercancel={up} class:filter={clean}>
    <div class="frame">
      <img bind:this={img} {src} alt="The page being cropped" onload={measure} draggable="false" />
      {#if box.w}
        <svg class="overlay" width={box.w} height={box.h} aria-hidden="true">
          <path class="shade" d={`M0 0H${box.w}V${box.h}H0Z ${path}`} fill-rule="evenodd" />
          <path class="edge" d={path} />
        </svg>
        {#each q as p, i}
          <button class="handle" class:active={dragging === i} style={`left:${p.x * box.w}px;top:${p.y * box.h}px`} aria-label={`${names[i]} corner`}
            onpointerdown={(e) => down(i, e)} onkeydown={(e) => nudge(i, e)}><span></span></button>
        {/each}
      {/if}
      {#if busy === 'rotate'}<div class="wait"><Spinner size={28} label="Rotating" /></div>{/if}
    </div>
  </div>

  <footer>
    <IconButton icon="arrow-counter-clockwise" label="Rotate left" variant="soft" onclick={() => turn(-1)} disabled={!!busy} />
    <IconButton icon="arrow-clockwise" label="Rotate right" variant="soft" onclick={() => turn(1)} disabled={!!busy} />
    <Button variant="ghost" size="sm" onclick={() => (q = initial())} disabled={!!busy}>Reset corners</Button>
    <span class="spacer"></span>
    <label class="toggle t-label">
      <input type="checkbox" bind:checked={clean} disabled={!!busy} />
      <span class="track" aria-hidden="true"><span></span></span>
      Clean up
    </label>
  </footer>
</div>

<style>
  .crop { position: fixed; inset: 0; z-index: 150; display: flex; flex-direction: column; background: #121211; color: #edeae2; animation: fade-in var(--base) var(--ease);
    padding: var(--safe-top) 0 var(--safe-bottom); --text: #edeae2; --field: #2a2a27; --hover: #34342f; --line-strong: rgba(237, 234, 226, .15); }
  header, footer { display: flex; align-items: center; gap: 8px; padding: 10px 12px; }
  header h2 { margin-left: 4px; }
  .hint { color: #a9a59b; text-align: center; padding: 0 16px 8px; }
  .stage { flex: 1; min-height: 0; display: grid; place-items: center; padding: 20px; touch-action: none; user-select: none; }
  .frame { position: relative; max-width: 100%; max-height: 100%; display: grid; }
  img { max-width: 100%; max-height: calc(100dvh - 230px); object-fit: contain; border-radius: 2px; -webkit-user-drag: none; }
  .filter img { filter: grayscale(1) contrast(1.35) brightness(1.08); }
  .overlay { position: absolute; left: 0; top: 0; pointer-events: none; }
  .shade { fill: rgba(0, 0, 0, .55); }
  .edge { fill: none; stroke: #8e9cff; stroke-width: 2; }
  .handle { position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px; padding: 0; border: 0; background: transparent; cursor: grab; touch-action: none;
    display: grid; place-items: center; border-radius: 50%; }
  .handle span { width: 20px; height: 20px; border-radius: 50%; background: #fff; border: 3px solid #8e9cff; box-shadow: 0 2px 8px rgba(0, 0, 0, .5);
    transition: transform var(--fast) var(--ease); }
  .handle.active span, .handle:focus-visible span { transform: scale(1.3); }
  .handle:focus-visible { outline: 2px solid #fff; outline-offset: 0; }
  .wait { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0, 0, 0, .4); }
  footer { flex-wrap: wrap; }
  .toggle { display: inline-flex; align-items: center; gap: 10px; cursor: pointer; padding: 6px 4px; }
  .toggle input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .track { width: 40px; height: 24px; border-radius: 12px; background: #3a3a35; position: relative; transition: background var(--fast) var(--ease); }
  .track span { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #edeae2; transition: transform var(--base) var(--ease); }
  .toggle input:checked + .track { background: #8e9cff; }
  .toggle input:checked + .track span { transform: translateX(16px); background: #10153d; }
  .toggle input:focus-visible + .track { outline: 2px solid #fff; outline-offset: 2px; }
</style>
