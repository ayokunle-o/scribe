"""Renders Scribe's promo stills and the portfolio clip from promo.html.
Usage: python3 media-src/render.py <out-dir>   (needs Playwright with Chromium, and ffmpeg for the clip)
page.jpg = a photo of a handwritten page; note.png = a full-length phone screenshot of the note Scribe made from it."""
import sys, pathlib, subprocess, shutil
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
SIZES = {'og': (1200, 630), 'feature': (1024, 500), 'cover': (1600, 1000), 'clip': (1080, 1350)}
FPS, SECONDS = 30, 12
with sync_playwright() as p:
    b = p.chromium.launch(args=['--allow-file-access-from-files'])
    for mode in ['og', 'feature', 'cover', 'clip']:
        w, h = SIZES[mode]
        pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1)
        pg.goto(f'file://{here}/promo.html?mode={mode}'); pg.evaluate('window.ready')
        if mode != 'clip':
            pg.screenshot(path=str(out / f'scribe-{mode}.png')); continue
        frames = out / '_frames'; shutil.rmtree(frames, ignore_errors=True); frames.mkdir()
        for i in range(FPS * SECONDS):
            pg.evaluate(f'seek({i * 1000 / FPS})'); pg.screenshot(path=str(frames / f'{i:04d}.png'))
            if i in (45, 120, 200, 260, 340): pg.screenshot(path=str(out / f'_clip-{i:04d}.png'))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', str(frames / '%04d.png'),
                        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                        str(out / 'scribe-clip.mp4')], check=True)
        shutil.rmtree(frames)
    b.close()
print('done')
