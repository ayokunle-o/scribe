<script lang="ts">
  // One note in the library: title, the first lines, when and how it was read, and the first page as a thumbnail.
  import { onMount } from 'svelte';
  import { store } from '../lib/store.svelte';
  import { ui, fmtDate } from '../lib/ui.svelte';
  import { plain } from '../lib/markdown';
  import { styleLabel, type Note } from '../lib/types';
  let { note }: { note: Note } = $props();
  let thumb = $state<string | null>(null);
  // First lines of body text: headings are skipped, they mostly repeat the title.
  const excerpt = $derived(plain(note.organized.split('\n').filter((l) => !/^#{1,6}\s/.test(l.trim())).join('\n')).replace(/\s+/g, ' ').slice(0, 220));
  onMount(async () => {
    const pages = await store.pagesOf(note);
    if (pages[0]) thumb = store.url(pages[0]);
  });
</script>

<a class="note" href={`#/note/${encodeURIComponent(note.id)}`} onclick={(e) => { e.preventDefault(); ui.go(`note/${encodeURIComponent(note.id)}`); }}>
  <div class="txt">
    <h2 class="t-h2 title">{note.title}</h2>
    {#if excerpt}<p class="ex t-body dim">{excerpt}</p>{/if}
    <p class="meta t-small faint">
      <span>{fmtDate(note.createdAt)}</span><span aria-hidden="true">·</span><span>{styleLabel(note.style)}</span>
      {#each note.tags.slice(0, 3) as t}<span class="tag">#{t}</span>{/each}
    </p>
  </div>
  {#if thumb}<img class="thumb" src={thumb} alt="" loading="lazy" />{/if}
</a>

<style>
  .note { display: flex; gap: 16px; align-items: flex-start; padding: 18px 20px; border-radius: var(--r-lg); background: var(--surface); border: 1px solid var(--line);
    color: var(--text); text-decoration: none; box-shadow: var(--shadow-1);
    transition: border-color var(--fast) var(--ease), box-shadow var(--base) var(--ease), transform var(--base) var(--ease); }
  .note:hover { border-color: var(--line-strong); box-shadow: var(--page-shadow); }
  .note:active { transform: scale(.995); }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .title { font-size: 20px; line-height: 26px; }
  .ex { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
  .tag { color: var(--text-3); }
  .thumb { flex: none; width: 64px; height: 84px; object-fit: cover; border-radius: 8px; border: 1px solid var(--line); background: var(--field);
    transform: rotate(1.5deg); box-shadow: var(--shadow-1); }
  @media (max-width: 420px) { .thumb { width: 52px; height: 68px; } }
</style>
