"""Texturas de color y alturas para los mapas 3D, a partir del modelo de elevación
(Terrain Tiles de AWS Open Data / Mapzen; fuentes SRTM, GMTED, ETOPO1 y otras).

Salidas en assets/maps/: <nombre>_color.jpg, <nombre>_height.png (altura en 16 bits
codificada en los canales R y G) y maps.json (extensión y escala de cada mapa)."""
import json, math, os
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "assets", "maps")
os.makedirs(OUT, exist_ok=True)
META = json.load(open(os.path.join(HERE, "dem", "meta.json")))
rng = np.random.default_rng(5)


def hex2rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def ramp(z, stops):
    zs = np.array([s[0] for s in stops], np.float32)
    cs = np.stack([hex2rgb(s[1]) for s in stops])
    out = np.empty(z.shape + (3,), np.float32)
    for c in range(3):
        out[..., c] = np.interp(z, zs, cs[:, c])
    return out


def hillshade(z, px_m, az=315, alt=38, exag=1.0):
    gy, gx = np.gradient(z * exag, px_m)
    slope = np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    a, al = math.radians(az), math.radians(alt)
    hs = np.sin(al) * np.cos(slope) + np.cos(al) * np.sin(slope) * np.cos(a - aspect)
    return np.clip(hs, 0, 1), slope


def px_meters(m):
    lat = (m["lat0"] + m["lat1"]) / 2
    return 156543.03 * math.cos(math.radians(lat)) / 2 ** m["z"]


def lonlat_uv(m, lon, lat):
    n = 256 * 2 ** m["z"]
    x = (lon + 180) / 360 * n
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return (x - m["px0"]) / m["w"], (y - m["py0"]) / m["h"]


def save_height(name, z, size, zmin, zmax):
    zz = np.asarray(Image.fromarray(z.astype(np.float32)).resize(size, Image.BILINEAR))
    q = np.clip((zz - zmin) / (zmax - zmin), 0, 1) * 65535
    q = q.astype(np.uint16)
    rgb = np.stack([(q >> 8).astype(np.uint8), (q & 255).astype(np.uint8), np.zeros_like(q, np.uint8)], -1)
    Image.fromarray(rgb).save(os.path.join(OUT, f"{name}_height.png"))


def save_color(name, rgb, scale=2):
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8))
    im = im.resize((im.width * scale, im.height * scale), Image.LANCZOS)
    im.save(os.path.join(OUT, f"{name}_color.jpg"), quality=90)
    return im.size


maps_json = {}

# ------------------------------------------------------------- cuenca de México
m = META["cuenca"]
z = np.load(os.path.join(HERE, "dem", "cuenca.npy"))
pxm = px_meters(m)
hs, slope = hillshade(z, pxm, exag=1.6)
col = ramp(z, [(600, "#5f5a3e"), (1400, "#7d6a4c"), (2230, "#cdb894"), (2350, "#c4a370"), (2700, "#a7804f"),
               (3000, "#6e6a48"), (3600, "#55573f"), (4300, "#6f6458"), (5000, "#d9d1c3")])
lake = (z < 2246.5)
# componentes del fondo de la cuenca (sistema lacustre aproximado: Zumpango-Xaltocan-Texcoco-Xochimilco-Chalco)
lab, nlab = ndimage.label(lake)
keep = np.zeros_like(lake)
for k, sl in enumerate(ndimage.find_objects(lab), 1):
    comp = lab[sl] == k
    if comp.sum() < 250:
        continue
    cy, cx = ndimage.center_of_mass(comp)
    cy += sl[0].start; cx += sl[1].start
    lon = m["lon0"] + (cx / m["w"]) * (m["lon1"] - m["lon0"])
    lat = m["lat1"] - (cy / m["h"]) * (m["lat1"] - m["lat0"])
    if -99.32 < lon < -98.80 and 19.15 < lat < 19.92:
        keep |= lab == k
keep = ndimage.binary_opening(keep, iterations=2)
keep = ndimage.binary_closing(keep, iterations=3)
soft = ndimage.gaussian_filter(keep.astype(np.float32), 1.6)
shade = 0.42 + 0.78 * hs[..., None]
rgb = col * shade
water = hex2rgb("#3f6a63") * (0.9 + 0.1 * hs[..., None])
rgb = rgb * (1 - soft[..., None]) + water * soft[..., None]
rgb *= 1 + 0.03 * rng.standard_normal(z.shape)[..., None]
size = save_color("cuenca", rgb)
zf = z.copy()
zf[keep] = 2238  # superficie del agua plana
save_height("cuenca", zf, (m["w"] // 2, m["h"] // 2), 100, 5450)
maps_json["cuenca"] = dict(lon0=m["lon0"], lat0=m["lat0"], lon1=m["lon1"], lat1=m["lat1"], z=m["z"], px0=m["px0"],
                           py0=m["py0"], w=m["w"], h=m["h"], zmin=100, zmax=5450,
                           widthMeters=m["w"] * pxm, heightMeters=m["h"] * pxm)

# ------------------------------------------------------------- Mesoamérica
m = META["meso"]
z = np.load(os.path.join(HERE, "dem", "meso.npy"))
pxm = px_meters(m)
land = z > 0
hs, slope = hillshade(np.maximum(z, 0), pxm, exag=4.0)
col = ramp(z, [(0, "#48563c"), (150, "#56603f"), (600, "#8a7a4c"), (1200, "#a7804f"), (2000, "#b08a5a"),
               (2800, "#7c6650"), (4000, "#a39784"), (5300, "#d9d1c3")])
rgb = col * (0.45 + 0.75 * hs[..., None])
depth = np.clip(-z / 4000, 0, 1)
sea = ramp(depth, [(0, "#34484b"), (0.06, "#26373b"), (1, "#18262b")])
coast = ndimage.binary_dilation(land, iterations=1) & ~land
lm = ndimage.gaussian_filter(land.astype(np.float32), 0.7)
rgb = rgb * lm[..., None] + sea * (1 - lm[..., None])
rgb[coast] = rgb[coast] * 0.5 + hex2rgb("#b9975b") * 0.5
size = save_color("meso", rgb, scale=1)
save_height("meso", np.maximum(z, -50), (m["w"] // 2, m["h"] // 2), -50, 5400)
maps_json["meso"] = dict(lon0=m["lon0"], lat0=m["lat0"], lon1=m["lon1"], lat1=m["lat1"], z=m["z"], px0=m["px0"],
                         py0=m["py0"], w=m["w"], h=m["h"], zmin=-50, zmax=5400,
                         widthMeters=m["w"] * pxm, heightMeters=m["h"] * pxm)

# ------------------------------------------------------------- valle de Teotihuacan (suelo de la ciudad)
m = META["valle"]
z = np.load(os.path.join(HERE, "dem", "valle.npy"))
pxm = px_meters(m)
# aplana la zona urbana para retirar las pirámides actuales del modelo de elevación
cu, cv = lonlat_uv(m, -98.8445, 19.6900)
H, W = z.shape
yy, xx = np.mgrid[0:H, 0:W]
dx = (xx - cu * W) * pxm
dy = (yy - cv * H) * pxm
r = np.hypot(dx / 3400, dy / 3000)
smooth = ndimage.gaussian_filter(ndimage.median_filter(z, size=31), 12)
w = np.clip((r - 0.75) / 0.35, 0, 1)
z2 = smooth * (1 - w) + z * w
hs, slope = hillshade(z2, pxm, exag=1.4)
base = ramp(z2, [(2200, "#c2a676"), (2300, "#bf9f6c"), (2450, "#a98c5e"), (2700, "#7d7650"), (3060, "#6a6a49")])
noise = ndimage.gaussian_filter(rng.standard_normal(z.shape), 1.2)
rgb = base * (0.55 + 0.55 * hs[..., None]) * (1 + 0.05 * noise[..., None])
save_color("valle", rgb)
save_height("valle", z2, (844, 711), 2200, 3100)
maps_json["valle"] = dict(lon0=m["lon0"], lat0=m["lat0"], lon1=m["lon1"], lat1=m["lat1"], z=m["z"], px0=m["px0"],
                          py0=m["py0"], w=m["w"], h=m["h"], zmin=2200, zmax=3100,
                          widthMeters=m["w"] * pxm, heightMeters=m["h"] * pxm,
                          cityUV=[cu, cv], cityElev=float(smooth[int(cv * H), int(cu * W)]))

json.dump(maps_json, open(os.path.join(OUT, "maps.json"), "w"), indent=1)
print(json.dumps(maps_json, indent=1))
