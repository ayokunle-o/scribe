<script lang="ts">
  // A pen-stroke arc that turns. Inherits colour from its parent.
  let { size = 24, label = 'Loading' }: { size?: number; label?: string } = $props();
</script>

<svg class="spin" width={size} height={size} viewBox="0 0 24 24" role="progressbar" aria-label={label}>
  <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="2.2" />
  <path d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
</svg>

<style>
  .spin { flex: none; animation: turn .8s linear infinite; }
  @keyframes turn { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .spin { animation: turn 2.4s linear infinite !important; animation-iteration-count: infinite !important; } }
</style>
