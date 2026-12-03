<script lang="ts">
  // The welcome illustration: a handwritten page on the left becomes a typed note on the right.
  // The ink writes itself in, then the typed lines settle in one by one.
  let { size = 320 }: { size?: number } = $props();
</script>

<svg class="art" width={size} height={size * 0.62} viewBox="0 0 320 198" role="img" aria-label="A handwritten page becoming a typed note">
  <g class="sheet left">
    <rect x="8" y="14" width="132" height="172" rx="10" />
    <g class="ink" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path style="--d:0" d="M26 44c8-6 14 4 20-2s10-6 16 0 12 3 18-2 10 1 16-1 8-2 14 1" />
      <path style="--d:1" d="M26 70c6-5 12 3 18-1s9-5 15 0 10 2 15-2 9 2 14-1" />
      <path style="--d:2" d="M26 92c7-5 13 4 19-1s11-5 17 0 9 3 15-1 11 1 18-1 6 0 9 1" />
      <path style="--d:3" d="M26 114c6-4 11 3 17-1s9-4 14 0" />
      <path style="--d:4" d="M26 144c8-6 13 4 20-1s10-6 17 0 11 2 17-2 9 1 15-1" />
      <path style="--d:5" d="M26 166c6-5 12 3 18-1s9-4 14 0 8 2 12-1" />
    </g>
  </g>
  <g class="arrow"><path d="M150 99h18m-6-6 6 6-6 6" fill="none" stroke-linecap="round" stroke-linejoin="round" /></g>
  <g class="sheet right">
    <rect x="180" y="14" width="132" height="172" rx="10" />
    <g class="type">
      <rect style="--d:0" class="h" x="196" y="36" width="76" height="9" rx="3" />
      <rect style="--d:1" x="196" y="60" width="96" height="5" rx="2.5" />
      <rect style="--d:2" x="196" y="72" width="88" height="5" rx="2.5" />
      <rect style="--d:3" x="196" y="84" width="60" height="5" rx="2.5" />
      <rect style="--d:4" class="b" x="196" y="106" width="6" height="6" rx="3" /><rect style="--d:4" x="208" y="106.5" width="74" height="5" rx="2.5" />
      <rect style="--d:5" class="b" x="196" y="120" width="6" height="6" rx="3" /><rect style="--d:5" x="208" y="120.5" width="64" height="5" rx="2.5" />
      <rect style="--d:6" x="196" y="144" width="96" height="5" rx="2.5" />
      <rect style="--d:7" x="196" y="156" width="70" height="5" rx="2.5" />
      <rect style="--d:7" class="cursor" x="268" y="153" width="20" height="3.5" rx="1.75" />
    </g>
  </g>
</svg>

<style>
  .art { display: block; max-width: 100%; height: auto; overflow: visible; }
  .sheet rect:first-child { fill: var(--surface); stroke: var(--line-strong); stroke-width: 1; }
  .left { transform: rotate(-2.5deg); transform-origin: 74px 100px; }
  .ink path { stroke: var(--text); stroke-width: 2.4; stroke-dasharray: 160; stroke-dashoffset: 160;
    animation: write 900ms var(--ease) forwards; animation-delay: calc(var(--d) * 260ms + 200ms); }
  .arrow path { stroke: var(--text-3); stroke-width: 2; opacity: 0; animation: fade-in var(--slow) var(--ease) 1.8s forwards; }
  .type rect { fill: var(--text-3); opacity: 0; transform: translateY(3px); animation: settle var(--slow) var(--ease) forwards; animation-delay: calc(var(--d) * 110ms + 2s); }
  .type .h { fill: var(--text); }
  .type .b { fill: var(--text-2); }
  .type .cursor { fill: var(--accent); }
  @keyframes write { to { stroke-dashoffset: 0; } }
  @keyframes settle { to { opacity: 1; transform: none; } }
  @keyframes fade-in { to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) {
    .ink path { stroke-dashoffset: 0; animation: none !important; }
    .arrow path, .type rect { opacity: 1; transform: none; animation: none !important; }
  }
</style>
