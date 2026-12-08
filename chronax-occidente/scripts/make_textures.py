"""Texturas y escaneos alineados para las escenas.

- assets/ill/papel_claro.jpg y papel_oscuro.jpg: papel generado con ruido determinista (semilla fija).
- assets/maps/atlas_p105.png y atlas_p196.png: los escaneos del Atlas (cita).
- mapas/scan_to_west.json: matriz afín de píxel del escaneo a píxel de west_relief (Web Mercator z9), a partir de
  la georreferenciación de scripts/georef_atlas.py, para superponer cada escaneo sobre el relieve.
"""
import json
import math
import os
import shutil

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def paper(w, h, base, seed, out, fibers=1400, dark=False):
    r = np.random.default_rng(seed)
    img = np.ones((h, w, 3)) * np.array(base, float)
    # nubes de baja frecuencia
    for sigma, amp in ((180, 10), (60, 6), (14, 4)):
        n = ndimage.gaussian_filter(r.standard_normal((h, w)), sigma)
        n /= np.abs(n).max() + 1e-9
        img += (n * amp)[..., None]
    # grano fino
    img += r.standard_normal((h, w))[..., None] * (3.0 if not dark else 2.2)
    # fibras
    fib = np.zeros((h, w))
    for _ in range(fibers):
        x, y = r.uniform(0, w), r.uniform(0, h)
        a = r.uniform(0, math.pi)
        L = r.uniform(8, 40)
        for t in np.linspace(0, L, int(L)):
            xi, yi = int(x + t * math.cos(a)), int(y + t * math.sin(a))
            if 0 <= xi < w and 0 <= yi < h:
                fib[yi, xi] += 1
    fib = ndimage.gaussian_filter(fib, 0.6)
    img += (fib * (-14 if not dark else 10))[..., None]
    # viñeta suave del pliego
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    img *= (1 - 0.10 * np.clip(d - 0.4, 0, 1) ** 1.5)[..., None]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(out, quality=88)


def merc(lon, lat, z):
    n = 256 * 2 ** z
    x = (lon + 180) / 360 * n
    s = math.sin(math.radians(lat))
    y = (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n
    return x, y


def main():
    ill = os.path.join(ROOT, 'assets', 'ill')
    os.makedirs(ill, exist_ok=True)
    paper(1080, 1920, (232, 219, 192), 3, os.path.join(ill, 'papel_claro.jpg'))
    paper(1080, 1920, (27, 26, 25), 5, os.path.join(ill, 'papel_oscuro.jpg'), fibers=900, dark=True)
    for p in ('p105', 'p196'):
        shutil.copy(os.path.join(ROOT, 'mapas', f'atlas_{p}_scan.png'), os.path.join(ROOT, 'assets', 'maps', f'atlas_{p}.png'))
    res = json.load(open(os.path.join(ROOT, 'mapas', 'georef_residuales.json')))
    west = json.load(open(os.path.join(ROOT, 'mapas', 'west_paths.json')))
    ox, oy = west['origin_px']
    out = {}
    for p in ('p105', 'p196'):
        M = np.array(res[f'matrix_{p}'])            # [x, y, 1] @ M -> [lon, lat]
        src, dst = [], []
        for sx in np.linspace(50, 1000, 12):
            for sy in np.linspace(400, 1300, 12):
                lon, lat = np.array([sx, sy, 1.0]) @ M
                wx, wy = merc(lon, lat, west['zoom'])
                src.append([sx, sy, 1.0])
                dst.append([wx - ox, wy - oy])
        A, *_ = np.linalg.lstsq(np.array(src), np.array(dst), rcond=None)
        err = np.abs(np.array(src) @ A - np.array(dst)).max()
        # SVG matrix(a b c d e f): x' = a x + c y + e ; y' = b x + d y + f
        a, b = A[0]
        c, d = A[1]
        e, f = A[2]
        out[p] = {'svg_matrix': [round(v, 6) for v in (a, b, c, d, e, f)], 'max_err_px': round(float(err), 2)}
    json.dump(out, open(os.path.join(ROOT, 'mapas', 'scan_to_west.json'), 'w'), indent=2)
    print(out)


if __name__ == '__main__':
    main()
