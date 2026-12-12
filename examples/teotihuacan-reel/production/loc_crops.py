"""Recorta en vertical una de las dos vistas de las estereografías de la Library of Congress.

Las esquinas superiores del recorte caen fuera del arco de la tarjeta; ese gris se
sustituye por el color del cielo de la misma fila y se funde con el cielo real.

    python3 loc_crops.py <master.tif> <salida.jpg> x0 y0 x1 y1
"""

import sys

import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None


def main():
    src, out = sys.argv[1], sys.argv[2]
    x0, y0, x1, y1 = (int(v) for v in sys.argv[3:7])
    im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
    crop = im[y0:y1, x0:x1].copy()
    lum = crop.mean(axis=2)
    sat = crop.max(axis=2) - crop.min(axis=2)
    # la cartulina es gris neutra y más oscura que el cielo
    card = (lum < 150) & (sat < 18)
    card = ndimage.binary_opening(card, iterations=3)
    # solo las regiones de cartulina conectadas al borde superior
    lab, n = ndimage.label(card)
    top = set(np.unique(lab[:4])) - {0}
    card = np.isin(lab, list(top))
    card = ndimage.binary_dilation(card, iterations=10)
    h, w = lum.shape
    fill = crop.copy()
    for y in range(h):
        row = card[y]
        if not row.any():
            continue
        good = ~row
        if good.sum() < 20:
            continue
        col = np.median(crop[y, good][:: max(1, good.sum() // 200)], axis=0)
        fill[y, row] = col
    # suaviza verticalmente el relleno para que no se note fila por fila
    blurred = ndimage.gaussian_filter(fill, sigma=(18, 18, 0))
    soft = ndimage.gaussian_filter(card.astype(np.float32), 12)[..., None]
    outimg = crop * (1 - soft) + blurred * soft
    # grano leve en la zona rellenada para igualar la textura de la emulsión
    rng = np.random.default_rng(7)
    outimg += rng.normal(0, 3.0, outimg.shape) * soft
    res = Image.fromarray(np.clip(outimg, 0, 255).astype(np.uint8))
    if res.height > 2400:
        res = res.resize((round(res.width * 2400 / res.height), 2400), Image.LANCZOS)
    res.save(out, quality=90)
    print(out, res.size)


if __name__ == "__main__":
    main()
