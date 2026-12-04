// What differs between the web app and the Android (or later iOS) app. Everything else is shared.
import { Capacitor } from '@capacitor/core';

export const native = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // 'web' | 'android' | 'ios'

/* ---------- Document scanner (Android: Google ML Kit. iOS: VisionKit, once an iOS build exists) ---------- */

export type ScanOutcome = { ok: true; images: Blob[] } | { ok: false; reason: 'cancelled' | 'unavailable' | 'failed'; message?: string };

export async function scannerAvailable(): Promise<boolean> {
  if (!native || platform !== 'android') return false; // iOS: wire a VisionKit plugin here when the iOS app is built
  try {
    const { DocumentScanner } = await import('@capacitor-mlkit/document-scanner');
    const { available } = await DocumentScanner.isGoogleDocumentScannerModuleAvailable();
    if (!available) await DocumentScanner.installGoogleDocumentScannerModule(); // one-time download from Google Play services
    return true;
  } catch { return false; }
}

export async function scan(pageLimit = 20): Promise<ScanOutcome> {
  try {
    const { DocumentScanner } = await import('@capacitor-mlkit/document-scanner');
    const r = await DocumentScanner.scanDocument({ galleryImportAllowed: true, pageLimit, resultFormats: 'JPEG', scannerMode: 'FULL' });
    const images: Blob[] = [];
    for (const uri of r.scannedImages ?? []) {
      const res = await fetch(Capacitor.convertFileSrc(uri));
      images.push(await res.blob());
    }
    return images.length ? { ok: true, images } : { ok: false, reason: 'cancelled' };
  } catch (e) {
    const m = String((e as Error)?.message ?? e);
    if (/cancel/i.test(m)) return { ok: false, reason: 'cancelled' };
    if (/unavailable|not available|module/i.test(m)) return { ok: false, reason: 'unavailable', message: m };
    return { ok: false, reason: 'failed', message: m };
  }
}

/* ---------- Saving and sharing files ---------- */

const safeName = (s: string) => s.replace(/[^\p{L}\p{N} ._-]+/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Scribe note';
export const fileName = (title: string, ext: string) => `${safeName(title)}.${ext}`;

/** Web: downloads the file. Android: writes it to the cache and opens the share sheet (Save to Files, Drive, email...). */
export async function saveFile(name: string, data: Blob | string, mime: string): Promise<'saved' | 'shared' | 'cancelled'> {
  const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data;
  if (native) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const isText = typeof data === 'string';
    const written = await Filesystem.writeFile({
      path: name, directory: Directory.Cache, recursive: true,
      data: isText ? (data as string) : await blobToB64(blob),
      ...(isText ? { encoding: (await import('@capacitor/filesystem')).Encoding.UTF8 } : {}),
    });
    try { await Share.share({ title: name, files: [written.uri] }); return 'shared'; }
    catch { return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'saved';
}

/** Share text through the system sheet where there is one. Returns false when sharing isn't available. */
export async function shareText(title: string, text: string): Promise<boolean | 'cancelled'> {
  try {
    if (native) { const { Share } = await import('@capacitor/share'); await Share.share({ title, text }); return true; }
    if (navigator.share) { await navigator.share({ title, text }); return true; }
    return false;
  } catch (e) { return (e as Error)?.name === 'AbortError' || /cancel/i.test(String(e)) ? 'cancelled' : false; }
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    // Clipboard API refused (permission or an older WebView): fall back to a hidden textarea.
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

function blobToB64(b: Blob): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] ?? ''); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
}

/* ---------- Android back button and back gesture ---------- */

/** Back steps through Scribe the way the on-screen Back does: it closes whatever is open on top (a dialog, menu,
 *  the crop editor, the page viewer), otherwise goes back one screen (through each screen's own Back, so unsaved-edit
 *  checks still apply). Only on the home screen does it leave, and then it sends Scribe to the background, not closes it. */
/** One step back. Returns false when there's nothing left to go back to (the home screen). */
export function backStep(): boolean {
  const overlay = document.querySelector('[role="dialog"], [role="menu"]');
  if (overlay) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    return true;
  }
  const back = document.querySelector<HTMLButtonElement>('button[aria-label="Back"]:not(:disabled)');
  if (back) { back.click(); return true; }
  return false;
}

export async function handleHardwareBack() {
  (window as any).__scribeBack = backStep; // used by test/e2e.py to check the same steps in a browser
  if (!native) return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => { if (!backStep()) App.minimizeApp(); });
}
