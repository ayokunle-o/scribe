<script lang="ts">
  // Home: every note, newest first, with search. The one main action is starting a new note.
  import TopBar from '../components/TopBar.svelte';
  import NoteCard from '../components/NoteCard.svelte';
  import Logo from '../ui/Logo.svelte';
  import Button from '../ui/Button.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import Field from '../ui/Field.svelte';
  import Notice from '../ui/Notice.svelte';
  import PageArt from '../components/PageArt.svelte';
  import { store } from '../lib/store.svelte';
  import { ui } from '../lib/ui.svelte';

  let q = $state('');
  const terms = $derived(q.toLowerCase().trim().split(/\s+/).filter(Boolean));
  const list = $derived(terms.length
    ? store.notes.filter((n) => { const hay = `${n.title} ${n.organized} ${n.tags.join(' ')}`.toLowerCase(); return terms.every((t) => hay.includes(t.replace(/^#/, ''))); })
    : store.notes);
  const hasKey = $derived(!!store.settings.apiKey);
  // Lift the snackbar above the New note button while it's on screen.
  $effect(() => {
    if (!store.notes.length) return;
    document.documentElement.style.setProperty('--snack-lift', '96px');
    return () => document.documentElement.style.removeProperty('--snack-lift');
  });
</script>

<TopBar>
  <a class="home" href="#/" aria-label="Scribe, all notes"><Logo size={34} /></a>
  <span class="spacer"></span>
  <IconButton icon="gear-six" label="Settings" onclick={() => ui.go('settings')} />
</TopBar>

<main class="lib">
  {#if !hasKey}
    <Notice tone="info" icon="key" title="Add your Gemini key to start reading pages">
      You can add pages now; Scribe reads them once a key is set.
      {#snippet action()}<Button size="sm" variant="secondary" onclick={() => ui.go('settings')}>Add key</Button>{/snippet}
    </Notice>
  {/if}

  {#if store.draft.length}
    <Notice tone="warn" icon="stack" title={`${store.draft.length} ${store.draft.length === 1 ? 'page is' : 'pages are'} waiting to be read`}>
      You added them earlier and didn’t finish.
      {#snippet action()}<Button size="sm" variant="secondary" onclick={() => ui.go('new')}>Continue</Button>{/snippet}
    </Notice>
  {/if}

  {#if store.notes.length === 0}
    <section class="empty" aria-labelledby="e-title">
      <PageArt size={260} />
      <h1 id="e-title" class="t-h1">No notes yet</h1>
      <p class="t-body dim">Take a picture of a handwritten page and Scribe turns it into a note here.</p>
      <Button variant="primary" size="lg" icon="camera" onclick={() => ui.go('new')}>Read your first page</Button>
    </section>
  {:else}
    <div class="head">
      <h1 class="t-h1">Notes <span class="count faint">{store.notes.length}</span></h1>
      <div class="search">
        <Field label="Search notes" hideLabel type="search" inputmode="search" icon="magnifying-glass" placeholder="Search titles, text and #tags" bind:value={q}>
          {#snippet trailing()}{#if q}<IconButton icon="x" label="Clear search" size={36} onclick={() => (q = '')} />{/if}{/snippet}
        </Field>
      </div>
    </div>
    {#if list.length}
      <ul class="list" aria-label="Notes">
        {#each list as n (n.id)}<li><NoteCard note={n} /></li>{/each}
      </ul>
    {:else}
      <div class="none" role="status">
        <p class="t-h3">Nothing matches “{q}”</p>
        <p class="t-body dim">Search looks in titles, note text and tags.</p>
        <Button variant="ghost" size="sm" onclick={() => (q = '')}>Clear search</Button>
      </div>
    {/if}
  {/if}
</main>

{#if store.notes.length}
  <div class="fab"><Button variant="primary" size="lg" icon="plus" onclick={() => ui.go('new')}>New note</Button></div>
{/if}

<style>
  .home { display: inline-flex; padding: 6px; margin-left: 2px; border-radius: 10px; text-decoration: none; }
  .lib { max-width: var(--app-w); margin: 0 auto; padding: 8px 16px calc(120px + var(--safe-bottom)); display: flex; flex-direction: column; gap: 16px; }
  .head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin: 12px 0 4px; }
  .count { font: 500 17px/1 var(--sans); vertical-align: 6px; margin-left: 4px; }
  .search { flex: 1 1 280px; max-width: 420px; }
  .list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr)); gap: 12px; }
  .empty { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 14px; padding: 48px 8px; max-width: 420px; margin: 0 auto; }
  .empty :global(.art) { margin-bottom: 12px; }
  .empty .t-body { margin-bottom: 10px; }
  .none { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; padding: 56px 16px; }
  .fab { position: fixed; right: max(20px, calc((100vw - var(--app-w)) / 2 + 16px)); bottom: calc(20px + var(--safe-bottom)); z-index: 30; }
  .fab :global(.btn) { box-shadow: var(--shadow-float); }
</style>
