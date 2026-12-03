<script lang="ts">
  import { ICONS, type IconName } from './icons';
  let { name, fill = false, size = 20, class: cls = '' }: { name: IconName; fill?: boolean; size?: number; class?: string } = $props();
  const body = $derived(ICONS[fill ? `${name}:fill` : name] ?? ICONS[name] ?? '');
</script>

<svg class={`icon ${cls}`} viewBox="0 0 256 256" width={size} height={size} fill="currentColor" aria-hidden="true" focusable="false">{@html body}</svg>

<style>
  .icon { display: inline-block; flex: none; vertical-align: middle; }
</style>
