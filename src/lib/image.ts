// Page images: load, shrink, rotate, straighten (perspective crop), clean up, and stamp page numbers before sending.
// Everything runs on the device, on a canvas.

export const MAX_SIDE = 2200;  // long side of a stored page. Enough for small handwriting; keeps requests and storage light.
const THUMB_SIDE = 420;
const QUALITY = 0.86;

export type Pt = { x: number; y: number };
export type Quad = [Pt, Pt, Pt, Pt]; // top-left, top-right, bottom-right, bottom-left (in source pixels)

export async function bitmap(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch {
    // Older WebViews and HEIC on some browsers: fall back to an <img>.
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return img;
    } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
}

const size = (b: ImageBitmap | HTMLImageElement) => ({ w: 'naturalWidth' in b ? b.naturalWidth : b.width, h: 'naturalHeight' in b ? b.naturalHeight : b.height });

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d', { willReadFrequently: false })!;
  ctx.imageSmoothingQuality = 'high';
  return { c, ctx };
}

const toBlob = (c: HTMLCanvasElement, q = QUALITY) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', q));

function fit(w: number, h: number, max: number) {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

/** Turns any photo or upload into a stored page: upright, long side at most MAX_SIDE, JPEG, plus a thumbnail. */
export async function toPage(input: Blob | ImageBitmap | HTMLImageElement | HTMLCanvasElement) {
  const src = input instanceof Blob ? await bitmap(input) : input;
  const s = input instanceof HTMLCanvasElement ? { w: input.width, h: input.height } : size(src as ImageBitmap);
  const big = fit(s.w, s.h, MAX_SIDE);
  const a = canvas(big.w, big.h);
  a.ctx.fillStyle = '#fff'; a.ctx.fillRect(0, 0, big.w, big.h); // transparent PNGs become white paper, not black
  a.ctx.drawImage(src as CanvasImageSource, 0, 0, big.w, big.h);
  const t = fit(big.w, big.h, THUMB_SIDE);
  const b = canvas(t.w, t.h);
  b.ctx.drawImage(a.c, 0, 0, t.w, t.h);
  if ('close' in src && typeof src.close === 'function') src.close();
  return { blob: await toBlob(a.c), thumb: await toBlob(b.c, 0.8), w: big.w, h: big.h };
}

export async function rotate(blob: Blob, quarterTurns: number) {
  const src = await bitmap(blob);
  const { w, h } = size(src);
  const turns = ((quarterTurns % 4) + 4) % 4;
  const swap = turns % 2 === 1;
  const o = canvas(swap ? h : w, swap ? w : h);
  o.ctx.translate(o.c.width / 2, o.c.height / 2);
  o.ctx.rotate((turns * Math.PI) / 2);
  o.ctx.drawImage(src as CanvasImageSource, -w / 2, -h / 2);
  return toPage(o.c);
}

/* ---------- Perspective crop ---------- */

// Solves the 8 unknowns of the homography that maps the output rectangle onto the chosen quad.
function homography(from: Pt[], to: Pt[]): number[] {
  const A: number[][] = [], B: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = from[i], { x: u, y: v } = to[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
  }
  // Gaussian elimination with partial pivoting.
  const n = 8;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      B[r] -= f * B[c];
    }
  }
  const h = new Array(8).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = B[r];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * h[k];
    h[r] = s / A[r][r];
  }
  return [...h, 1];
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Cuts the quad out of the image and flattens it into a rectangle. Optionally cleans the page up for reading. */
export async function warp(blob: Blob, q: Quad, opts: { clean?: boolean } = {}) {
  const src = await bitmap(blob);
  const { w: sw, h: sh } = size(src);
  const read = canvas(sw, sh);
  read.ctx.drawImage(src as CanvasImageSource, 0, 0);
  const sd = read.ctx.getImageData(0, 0, sw, sh).data;

  const outW0 = Math.max(dist(q[0], q[1]), dist(q[3], q[2]));
  const outH0 = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
  const { w: ow, h: oh } = fit(outW0, outH0, MAX_SIDE);
  const H = homography([{ x: 0, y: 0 }, { x: ow, y: 0 }, { x: ow, y: oh }, { x: 0, y: oh }], q);
  const out = canvas(ow, oh);
  const img = out.ctx.createImageData(ow, oh);
  const d = img.data;

  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const z = H[6] * x + H[7] * y + 1;
      const u = (H[0] * x + H[1] * y + H[2]) / z;
      const v = (H[3] * x + H[4] * y + H[5]) / z;
      const i = (y * ow + x) * 4;
      if (u < 0 || v < 0 || u >= sw - 1 || v >= sh - 1) { d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = 255; continue; }
      // Bilinear sample.
      const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0;
      const a = (y0 * sw + x0) * 4, b = a + 4, c = a + sw * 4, e = c + 4;
      for (let k = 0; k < 3; k++) {
        d[i + k] = (sd[a + k] * (1 - fx) + sd[b + k] * fx) * (1 - fy) + (sd[c + k] * (1 - fx) + sd[e + k] * fx) * fy;
      }
      d[i + 3] = 255;
    }
  }
  if (opts.clean) cleanUp(d);
  out.ctx.putImageData(img, 0, 0);
  if ('close' in src && typeof src.close === 'function') src.close();
  return toPage(out.c);
}

/** Greyscale and stretch the levels so ink is dark and paper is white. Helps with dim or yellowed photos. */
function cleanUp(d: Uint8ClampedArray) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const g = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
    d[i] = g; hist[g]++;
  }
  const total = d.length / 4;
  let lo = 0, hi = 255, acc = 0;
  for (; lo < 255 && (acc += hist[lo]) < total * 0.01; lo++);
  acc = 0;
  for (; hi > 0 && (acc += hist[hi]) < total * 0.06; hi--);
  const span = Math.max(24, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    let g = ((d[i] - lo) / span) * 255;
    g = g < 0 ? 0 : g > 255 ? 255 : g;
    g = 255 * Math.pow(g / 255, 1.25); // a touch darker in the midtones so pencil holds up
    d[i] = d[i + 1] = d[i + 2] = g;
  }
}

export async function dimensions(blob: Blob) {
  const b = await bitmap(blob);
  const s = size(b);
  if ('close' in b && typeof b.close === 'function') b.close();
  return s;
}

/** Base64 JPEG for the request. With more than one page, stamps "PAGE X OF Y" in the corner so Gemini keeps the order. */
export async function forRequest(blob: Blob, n: number, total: number): Promise<string> {
  let out: Blob = blob;
  if (total > 1) {
    const src = await bitmap(blob);
    const { w, h } = size(src);
    const o = canvas(w, h);
    o.ctx.drawImage(src as CanvasImageSource, 0, 0);
    const label = `PAGE ${n} OF ${total}`;
    const fs = Math.max(20, Math.round(w * 0.032));
    o.ctx.font = `700 ${fs}px ui-monospace, Menlo, monospace`;
    const pad = Math.round(fs * 0.55);
    const tw = o.ctx.measureText(label).width;
    o.ctx.fillStyle = 'rgba(0,0,0,.8)';
    o.ctx.fillRect(0, 0, tw + pad * 2, fs + pad * 2);
    o.ctx.fillStyle = '#fff';
    o.ctx.textBaseline = 'top';
    o.ctx.fillText(label, pad, pad);
    out = await toBlob(o.c, 0.9);
    if ('close' in src && typeof src.close === 'function') src.close();
  }
  return blobToBase64(out);
}

export function blobToBase64(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}
export async function base64ToBlob(data: string, type = 'image/jpeg'): Promise<Blob> {
  const bin = atob(data);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type });
}

export const isImage = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(f.name);
