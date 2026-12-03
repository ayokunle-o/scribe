"""Builds every icon from brand/s-mark.svg (the handwritten S). Run: python3 scripts/brand.py  (needs rsvg-convert)
Outputs: brand/icon*.svg, public/ favicons and PWA icons, android-res/ launcher icons and vectors."""
import re, subprocess, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'brand/s-mark.svg').read_text()
vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', src).group(1).split()]
d = re.search(r' d="([^"]+)"', src).group(1)
sx, sy, sw, sh = vb
PAPER, INK = '#F6F2E9', '#1B1A17'

def place(scale, size=512):
    k = size * scale / sw
    return k, size / 2 - (sx + sw / 2) * k, size / 2 - (sy + sh / 2) * k

def tile(rx, scale, css=''):
    k, tx, ty = place(scale)
    rect = f'<rect class="t" width="512" height="512" rx="{rx}" fill="{PAPER}"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{css}{rect}<path class="i" transform="translate({tx:.2f} {ty:.2f}) scale({k:.5f})" d="{d}" fill="{INK}"/></svg>\n'

w = lambda p, s: (root / p).write_text(s)
w('brand/icon.svg', tile(116, .68))
w('brand/icon-square.svg', tile(0, .68))
w('brand/icon-maskable.svg', tile(0, .52))
w('public/favicon.svg', tile(116, .74, '<style>@media (prefers-color-scheme:dark){.t{fill:#242421}.i{fill:#EDEAE2}}</style>'))

def png(svg, size, out):
    subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), str(root / svg), '-o', str(root / out)], check=True)
png('brand/icon.svg', 192, 'public/icon-192.png'); png('brand/icon.svg', 512, 'public/icon-512.png')
png('brand/icon-maskable.svg', 512, 'public/icon-maskable-512.png'); png('brand/icon-square.svg', 180, 'public/apple-touch-icon.png')
png('public/favicon.svg', 32, 'public/favicon-32.png'); png('brand/icon.svg', 1024, 'brand/icon-1024.png')
for dpi, s in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
    (root / f'android-res/res/mipmap-{dpi}').mkdir(parents=True, exist_ok=True)
    for n in ['ic_launcher', 'ic_launcher_round']: png('brand/icon.svg', s, f'android-res/res/mipmap-{dpi}/{n}.png')

# Android adaptive icon: the S inside the 66% safe zone. Same shape for the themed (monochrome) icon.
k, tx, ty = place(.5)
def vector(color, note):
    return (f'<?xml version="1.0" encoding="utf-8"?>\n<!-- {note} -->\n'
            '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" '
            'android:viewportWidth="512" android:viewportHeight="512">\n'
            f'  <group android:translateX="{tx:.2f}" android:translateY="{ty:.2f}" android:scaleX="{k:.5f}" android:scaleY="{k:.5f}">\n'
            f'    <path android:fillColor="{color}" android:pathData="{d}"/>\n  </group>\n</vector>\n')
w('android-res/res/drawable/ic_scribe_fg.xml', vector('#FF1B1A17', 'Scribe launcher foreground: the handwritten S, inside the adaptive-icon safe zone.'))
w('android-res/res/drawable/ic_scribe_mono.xml', vector('#FF000000', 'Themed (Material You) icon: one colour, Android tints it.'))
print('icons built')
