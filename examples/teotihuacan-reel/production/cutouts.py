"""Recorta piezas fotografiadas sobre fondo liso (fotos del Met): combina el mapa de
profundidad con la distancia de color al fondo para obtener un canal alfa suave.
Uso: python3 cutouts.py foto.jpg ...  ->  foto.cut.png"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage


def otsu(x):
    h, e = np.histogram(x, 256, (0, 1))
    p = h / h.sum()
    w = np.cumsum(p)
    mu = np.cumsum(p * (e[:-1] + e[1:]) / 2)
    var = (mu[-1] * w - mu) ** 2 / np.maximum(w * (1 - w), 1e-9)
    return e[np.argmax(var)]


for path in sys.argv[1:]:
    base = path.rsplit(".", 1)[0]
    im = Image.open(path).convert("RGB")
    im = im.crop((6, 6, im.width - 6, im.height - 6))  # quita marcos finos del escaneo
    rgb = np.asarray(im, np.float32) / 255
    d = np.asarray(Image.open(base + ".depth.png").convert("L").resize(im.size, Image.BICUBIC), np.float32) / 255
    # fondo = región de gradiente bajo conectada con el borde (fondo continuo + piso + sombras suaves)
    H, W, _ = rgb.shape
    sm = ndimage.gaussian_filter(rgb, (3.0, 3.0, 0))
    gy = ndimage.sobel(sm, 0); gx = ndimage.sobel(sm, 1)
    grad = np.sqrt((gx ** 2 + gy ** 2).sum(2))
    edge_cols = np.concatenate([sm[:, :6].reshape(-1, 3), sm[:, -6:].reshape(-1, 3), sm[:6].reshape(-1, 3), sm[-6:].reshape(-1, 3)])
    lo, hi = np.percentile(edge_cols, 2, 0) - 0.24, np.percentile(edge_cols, 98, 0) + 0.08
    near_bg = np.all((sm > lo) & (sm < hi), 2)
    sat = sm.max(2) - sm.min(2)
    gb = np.concatenate([grad[:12].ravel(), grad[-12:].ravel(), grad[:, :12].ravel(), grad[:, -12:].ravel()])
    thr = max(0.02, float(np.percentile(gb, 75)) * 2.2)
    flat = (grad < thr) & near_bg & (sat < 0.14)
    lab, n = ndimage.label(flat)
    band = np.concatenate([lab[:10].ravel(), lab[-10:].ravel(), lab[:, :10].ravel(), lab[:, -10:].ravel()])
    border_labels = np.unique(band)
    bg = np.isin(lab, border_labels[border_labels > 0])
    bg = ndimage.binary_closing(bg, iterations=2, border_value=1)
    fg = ndimage.binary_fill_holes(~bg)
    fg &= d > otsu(d) * 0.8  # las sombras sobre el fondo quedan lejos en el mapa de profundidad
    fg = ndimage.binary_opening(fg, iterations=2)
    lab, n = ndimage.label(fg)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
        fg = np.isin(lab, 1 + np.where(sizes > sizes.max() * 0.1)[0])
    a = ndimage.gaussian_filter(fg.astype(np.float32), 1.3)
    a = np.clip((a - 0.25) / 0.5, 0, 1)
    out = np.dstack([rgb, a])
    img = Image.fromarray((out * 255).astype(np.uint8), "RGBA")
    bbox = img.getbbox()
    if bbox:
        pad = 20
        bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(W, bbox[2] + pad), min(H, bbox[3] + pad))
        img = img.crop(bbox)
    img.thumbnail((1200, 1200), Image.LANCZOS)
    img.save(base + ".cut.png", optimize=True)
    print("cut", base, img.size)
