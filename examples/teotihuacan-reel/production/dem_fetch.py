"""Descarga teselas de elevación Terrarium (AWS Open Data, Mapzen Terrain Tiles)
y produce un mosaico recortado a un rectángulo lon/lat (matriz float32 en metros)."""
import io, math, os, sys, urllib.request
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "dem", "tiles")
os.makedirs(CACHE, exist_ok=True)

def lonlat_to_px(lon, lat, z):
    n = 256 * 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return x, y

def tile(z, x, y):
    p = os.path.join(CACHE, f"{z}_{x}_{y}.png")
    if not os.path.exists(p):
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
        urllib.request.urlretrieve(url, p)
    a = np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def mosaic(name, lon0, lat0, lon1, lat1, z):
    x0, y0 = lonlat_to_px(lon0, lat1, z)  # top-left
    x1, y1 = lonlat_to_px(lon1, lat0, z)  # bottom-right
    tx0, ty0, tx1, ty1 = int(x0 // 256), int(y0 // 256), int(x1 // 256), int(y1 // 256)
    big = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            big[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = tile(z, tx, ty)
    cx0, cy0 = int(x0 - tx0 * 256), int(y0 - ty0 * 256)
    cx1, cy1 = int(x1 - tx0 * 256), int(y1 - ty0 * 256)
    dem = big[cy0:cy1, cx0:cx1]
    np.save(os.path.join(HERE, "dem", f"{name}.npy"), dem)
    meta = dict(name=name, lon0=lon0, lat0=lat0, lon1=lon1, lat1=lat1, z=z, w=dem.shape[1], h=dem.shape[0],
                px0=x0, py0=y0, min=float(dem.min()), max=float(dem.max()))
    print(meta)
    return meta

if __name__ == "__main__":
    import json
    metas = {}
    metas["cuenca"] = mosaic("cuenca", -100.15, 18.40, -97.85, 20.65, 10)
    metas["meso"] = mosaic("meso", -108.0, 7.5, -81.5, 27.5, 7)
    metas["valle"] = mosaic("valle", -98.99, 19.60, -98.70, 19.83, 13)
    json.dump(metas, open(os.path.join(HERE, "dem", "meta.json"), "w"), indent=1)
