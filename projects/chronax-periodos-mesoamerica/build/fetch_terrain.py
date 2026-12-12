"""Descarga las teselas Terrarium (AWS Open Data, zoom 6) que cubren Mesoamérica y arma h.npy.

Cubre x 13-17, y 27-30 a zoom 6: longitud -106.875 a -78.75, latitud 27.06 a 5.62 (Mercator),
1280 × 1024 muestras en metros. Después: python3 -I build/bake_map.py <dir>/h.npy assets/map

uso: python3 -I build/fetch_terrain.py <directorio de trabajo>
"""

import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
Z, XS, YS = 6, range(13, 18), range(27, 31)
rows = []
for y in YS:
    row = []
    for x in XS:
        f = out / f"t_{x}_{y}.png"
        if not f.exists():
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png"
            subprocess.run(["curl", "-sf", "--retry", "3", "-o", str(f), url], check=True)
        a = np.asarray(Image.open(f).convert("RGB")).astype(np.float64)
        row.append(a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768)
    rows.append(np.concatenate(row, axis=1))
h = np.concatenate(rows, axis=0).astype(np.float32)
np.save(out / "h.npy", h)
print("h.npy", h.shape, float(h.min()), float(h.max()))
