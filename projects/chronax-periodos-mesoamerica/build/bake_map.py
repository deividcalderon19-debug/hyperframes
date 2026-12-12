# Hornea assets/map/height.png y assets/map/relief.jpg desde teselas Terrarium (AWS Open Data).
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
h = np.load(src).astype(np.float32)  # metros, 1280x1024, Mercator
land = h > 0
hp = np.clip(h, 0, 5700)
H, W = h.shape
# Altura codificada (raíz cuadrada para exagerar tierras bajas)
hv = (np.sqrt(hp / 5700.0) * 255).astype(np.uint8)
Image.fromarray(hv).filter(ImageFilter.GaussianBlur(1.2)).save(f"{out}/height.png")
# Sombreado
z = np.sqrt(hp) * 3.0
gy, gx = np.gradient(z)
az, alt = np.radians(315), np.radians(42)
slope = np.pi / 2 - np.arctan(np.hypot(gx, gy))
aspect = np.arctan2(-gx, gy)
shade = np.sin(alt) * np.sin(slope) + np.cos(alt) * np.cos(slope) * np.cos(az - aspect)
shade = np.clip(shade, 0, 1)
# Paleta hipsométrica en los tonos del reel
stops = [(0, (31, 52, 44)), (300, (52, 74, 56)), (1000, (104, 88, 60)), (2000, (150, 124, 84)), (3000, (196, 176, 134)), (4500, (232, 222, 196))]
def ramp(v):
    out = np.zeros(v.shape + (3,), np.float32)
    for (a, ca), (b, cb) in zip(stops[:-1], stops[1:]):
        m = (v >= a) & (v < b)
        t = ((v - a) / (b - a))[m][:, None]
        out[m] = np.array(ca) * (1 - t) + np.array(cb) * t
    out[v >= stops[-1][0]] = stops[-1][1]
    return out
col = ramp(hp)
col = col * (0.45 + 0.75 * shade[..., None])
sea = np.array([12, 17, 20], np.float32)
depth = np.clip(-h / 4000.0, 0, 1)[..., None]
seacol = sea * (1.15 - 0.5 * depth)
img = np.where(land[..., None], col, seacol)
# Curvas de nivel doradas cada 1000 m y línea de costa
lvl = np.floor(hp / 1000.0)
edge = (np.abs(np.diff(lvl, axis=0, prepend=lvl[:1])) + np.abs(np.diff(lvl, axis=1, prepend=lvl[:, :1]))) > 0
gold = np.array([201, 162, 74], np.float32)
img[edge & land] = img[edge & land] * 0.45 + gold * 0.55
coast = (np.abs(np.diff(land.astype(np.int8), axis=0, prepend=land[:1].astype(np.int8))) + np.abs(np.diff(land.astype(np.int8), axis=1, prepend=land[:, :1].astype(np.int8)))) > 0
img[coast] = gold * 0.95
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(f"{out}/relief.jpg", quality=90)
print("ok", hv.shape, float(h.max()))
