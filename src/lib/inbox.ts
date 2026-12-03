// Picks up images that were shared to Scribe from another app (see share_target in the manifest and public/sw.js).
export async function takeShared(): Promise<Blob[]> {
  if (!('caches' in globalThis)) return [];
  try {
    if (!(await caches.has('scribe-inbox'))) return [];
    const inbox = await caches.open('scribe-inbox');
    const keys = await inbox.keys();
    const blobs: Blob[] = [];
    for (const k of keys) { const r = await inbox.match(k); if (r) blobs.push(await r.blob()); await inbox.delete(k); }
    return blobs;
  } catch { return []; }
}
