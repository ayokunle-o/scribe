// App-wide UI state: the current screen (hash routes, so it works the same on the web and inside the Android app),
// the snackbar, theme and connectivity.
export type Route =
  | { name: 'library' }
  | { name: 'new' }
  | { name: 'note'; id: string }
  | { name: 'settings' }
  | { name: 'welcome' };

function parse(): Route {
  const h = location.hash.replace(/^#\/?/, '');
  const [a, b] = h.split('/');
  if (a === 'new') return { name: 'new' };
  if (a === 'note' && b) return { name: 'note', id: decodeURIComponent(b) };
  if (a === 'settings') return { name: 'settings' };
  if (a === 'welcome') return { name: 'welcome' };
  return { name: 'library' };
}

class UI {
  route = $state<Route>(parse());
  toast = $state<{ text: string; id: number; action?: { label: string; run: () => void } } | null>(null);
  online = $state(typeof navigator === 'undefined' ? true : navigator.onLine);
  private depth = 0;       // screens visited inside the app, so Back never leaves it
  private pushing = false;
  constructor() {
    addEventListener('hashchange', () => {
      if (this.pushing) this.pushing = false; else this.depth = Math.max(0, this.depth - 1); // browser or hardware Back
      this.route = parse(); scrollTo(0, 0);
    });
    addEventListener('online', () => (this.online = true));
    addEventListener('offline', () => (this.online = false));
  }
  go(path: string, replace = false) {
    const h = `#/${path.replace(/^\//, '')}`;
    if (location.hash === h) return;
    if (replace) { history.replaceState(null, '', h); this.route = parse(); scrollTo(0, 0); }
    else { this.depth++; this.pushing = true; location.hash = h; }
  }
  back(fallback = '') {
    if (this.depth > 0) history.back();
    else this.go(fallback, true);
  }
  snack(text: string, action?: { label: string; run: () => void }, ms = action ? 6000 : 3200) {
    const id = Date.now() + Math.random();
    this.toast = { text, id, action };
    setTimeout(() => { if (this.toast?.id === id) this.toast = null; }, ms);
  }
}
export const ui = new UI();

export function applyTheme(choice: 'system' | 'light' | 'dark') {
  const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141413' : '#f6f2e9');
}

export const uid = () => (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

export function fmtDate(t: number) {
  const d = new Date(t), now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const y = new Date(now); y.setDate(now.getDate() - 1);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (sameDay) return `Today, ${time}`;
  if (d.toDateString() === y.toDateString()) return `Yesterday, ${time}`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
export function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}
