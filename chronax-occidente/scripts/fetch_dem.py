"""Descarga teselas de elevación Terrarium (AWS Open Data, Mapzen/Tilezen) y arma un mosaico.

Uso: python3 scripts/fetch_dem.py <zoom> <lon0> <lat0> <lon1> <lat1> <salida.npy> <cache_dir>
Escribe un .npy (float32, metros) y un .json con el encuadre en píxeles Web Mercator del zoom dado.
"""
import io, json, math, os, sys, time, urllib.request
import numpy as np
from PIL import Image

def lonlat_to_px(lon, lat, z):
    n = 256 * 2 ** z
    x = (lon + 180) / 360 * n
    s = math.sin(math.radians(lat))
    y = (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n
    return x, y

def main():
    z = int(sys.argv[1]); lon0, lat0, lon1, lat1 = map(float, sys.argv[2:6]); out = sys.argv[6]; cache = sys.argv[7]
    os.makedirs(cache, exist_ok=True)
    x0, y1 = lonlat_to_px(lon0, lat0, z); x1, y0 = lonlat_to_px(lon1, lat1, z)
    tx0, tx1 = int(x0 // 256), int(x1 // 256); ty0, ty1 = int(y0 // 256), int(y1 // 256)
    W = (tx1 - tx0 + 1) * 256; H = (ty1 - ty0 + 1) * 256
    mosaic = np.zeros((H, W), np.float32)
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            p = os.path.join(cache, f"{z}_{tx}_{ty}.png")
            if not os.path.exists(p):
                url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{tx}/{ty}.png"
                for a in range(4):
                    try:
                        data = urllib.request.urlopen(url, timeout=60).read(); open(p, "wb").write(data); break
                    except Exception as e:
                        time.sleep(2 + 3 * a)
            im = np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
            elev = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
            mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = elev
    # recorte exacto al encuadre pedido
    cx0 = int(round(x0 - tx0 * 256)); cy0 = int(round(y0 - ty0 * 256))
    cx1 = int(round(x1 - tx0 * 256)); cy1 = int(round(y1 - ty0 * 256))
    crop = mosaic[cy0:cy1, cx0:cx1]
    np.save(out, crop)
    meta = {"zoom": z, "origin_px": [round(x0), round(y0)], "size": [crop.shape[1], crop.shape[0]],
            "bbox": [lon0, lat0, lon1, lat1], "source": "Terrarium elevation tiles, AWS Open Data (Mapzen/Tilezen): SRTM, GMTED2010, ETOPO1 y otras fuentes"}
    json.dump(meta, open(out.replace(".npy", ".json"), "w"), indent=1)
    print(out, crop.shape, float(crop.min()), float(crop.max()))

main()
