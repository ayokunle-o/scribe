# Scribe

Handwriting in. Notes out. Take pictures of handwritten pages; Gemini reads them and Scribe gives back clean notes you can edit, copy and keep.
Everything is stored on the device. Each user brings their own free Gemini key.

I designed Scribe and made the product decisions. The code was written with Claude, and I tested and refined it through real use.

- Web app: https://scribe.ayokunleoriolowo.com
- Android: https://github.com/ayokunle-o/scribe/releases/latest

One codebase (Svelte 5, Vite, TypeScript), two outputs: the web app, and an Android app wrapped with Capacitor that uses Google's ML Kit document scanner.

## Run it
```
npm install
npm run dev        # http://localhost:5173
npm run check      # type and accessibility checks
npm run build      # web app into dist/
```

## Where things are
| Path | What |
|---|---|
| `src/app.css` | Point of view, tokens (colour, type, radii, motion), type scale. Start here. |
| `src/ui/` | The component kit: Button, IconButton, Field, Segmented, Dialog, Menu, Card, Notice, Spinner, Snackbar, Logo, Icon |
| `src/components/` | App pieces: TopBar, KeySetup, NoteCard, CropEditor, JobStatus, PageArt |
| `src/routes/` | Screens: Welcome, Library, NewNote, NoteView, Settings |
| `src/lib/gemini.ts` | Gemini calls, prompts, response schema, error meanings, model list (update model IDs here) |
| `src/lib/store.svelte.ts` | App state and the reading job |
| `src/lib/db.ts` | IndexedDB (notes, page images, settings) and persistent-storage request |
| `src/lib/image.ts` | Resize, rotate, perspective crop, clean-up, page stamps |
| `src/lib/platform.ts` | Web vs Android: scanner, saving and sharing files, clipboard |
| `src/lib/backup.ts` | Backup files (reads Scribe 1 exports too) |
| `public/sw.js` | Offline support and the share target |
| `brand/` | Logo and icon sources (SVG) |
| `android-res/` | Android icons, splash and `apply.sh`, which sets up signing (the key itself is a GitHub secret) |
| `media-src/` | Promo graphics and portfolio clip, rendered from `promo.html` by `render.py` |
| `test/e2e.py` | End-to-end run with Gemini mocked; saves screenshots of every state |

Icons are Phosphor, inlined: add a name to `scripts/icons.mjs` and run `npm run icons`.

Contact: hello@ayokunleoriolowo.com · ayokunleoriolowo.com
