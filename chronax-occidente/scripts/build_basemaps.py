"""Relieves y capas vectoriales para las escenas cartográficas.

Entrada: DEM (.npy/.json de fetch_dem.py), Natural Earth (GeoJSON) y mapas/capas_atlas.geojson.
Salida: assets/maps/*.jpg|png (relieves y bandas de altitud) y mapas/*_paths.json (trazos SVG en
píxeles de cada lámina, misma proyección Web Mercator que el relieve).
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEO = sys.argv[1]
OUT_IMG = os.path.join(ROOT, "assets", "maps"); OUT_VEC = os.path.join(ROOT, "mapas")
os.makedirs(OUT_IMG, exist_ok=True)
rng = np.random.default_rng(7)

def hexc(h): h = h.lstrip("#"); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)

class Sheet:
    def __init__(self, name):
        self.dem = np.load(os.path.join(GEO, f"{name}.npy"))
        self.meta = json.load(open(os.path.join(GEO, f"{name}.json")))
        self.z = self.meta["zoom"]; self.ox, self.oy = self.meta["origin_px"]
        self.W, self.H = self.meta["size"]
    def px(self, lon, lat):
        n = 256 * 2 ** self.z
        x = (lon + 180) / 360 * n
        s = math.sin(math.radians(lat))
        y = (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n
        return x - self.ox, y - self.oy
    def m_per_px(self):
        lat = (self.meta["bbox"][1] + self.meta["bbox"][3]) / 2
        return 40075016.7 * math.cos(math.radians(lat)) / (256 * 2 ** self.z)

def hillshade(dem, mpp, az=315, alt=40, zf=1.6):
    gy, gx = np.gradient(dem, mpp)
    slope = np.arctan(zf * np.hypot(gx, gy)); aspect = np.arctan2(-gx, gy)
    azr, altr = math.radians(360 - az + 90), math.radians(alt)
    hs = np.sin(altr) * np.cos(slope) + np.cos(altr) * np.sin(slope) * np.cos(azr - aspect)
    return np.clip(hs, 0, 1)

STOPS = [(-6000, "#0f0f0e"), (-200, "#151514"), (0, "#1d1d1b"),
         (1, "#5b3b2b"), (600, "#6a4632"), (1000, "#59583f"), (1800, "#6f6a52"), (2800, "#9a8f72"), (4000, "#c9bc9c")]

def tint(dem):
    xs = np.array([s[0] for s in STOPS], np.float32); cols = np.stack([hexc(s[1]) for s in STOPS])
    out = np.zeros(dem.shape + (3,), np.float32)
    for c in range(3): out[..., c] = np.interp(dem, xs, cols[:, c])
    return out

def relief(sheet, out_name, land_mask=None, light=1.0):
    dem = sheet.dem.astype(np.float32)
    land = dem > 0.5 if land_mask is None else land_mask
    hs = hillshade(np.where(land, dem, 0), sheet.m_per_px())
    base = tint(dem)
    shade = 0.45 + 0.85 * hs[..., None]
    img = np.where(land[..., None], base * shade * light, base)
    # costa: halo cálido suave sobre el mar
    dist = ndimage.distance_transform_edt(~land)
    glow = np.exp(-dist / 6.0)[..., None] * (~land)[..., None]
    img = img + glow * hexc("#3a2a20") * 0.6
    # grano de papel horneado (determinista)
    grain = rng.normal(0, 4.0, dem.shape).astype(np.float32)
    grain = ndimage.gaussian_filter(grain, 0.6)
    img = np.clip(img + grain[..., None], 0, 255).astype(np.uint8)
    Image.fromarray(img).save(os.path.join(OUT_IMG, out_name), quality=92)
    return land

def band_mask(sheet, lo, hi, color, out_name, alpha=0.75):
    dem = sheet.dem
    m = ((dem >= lo) & (dem < hi)).astype(np.float32)
    m = ndimage.gaussian_filter(m, 1.2)
    rgba = np.zeros(dem.shape + (4,), np.uint8)
    rgba[..., :3] = hexc(color).astype(np.uint8)
    rgba[..., 3] = np.clip(m * 255 * alpha, 0, 255).astype(np.uint8)
    Image.fromarray(rgba, "RGBA").save(os.path.join(OUT_IMG, out_name), optimize=True)

def load(name): return json.load(open(os.path.join(GEO, name + ".geojson")))

def rings_of(g):
    if g["type"] == "Polygon": return g["coordinates"]
    if g["type"] == "MultiPolygon": return [r for p in g["coordinates"] for r in p]
    if g["type"] == "LineString": return [g["coordinates"]]
    if g["type"] == "MultiLineString": return g["coordinates"]
    return []

def path_d(sheet, coords_list, closed, pad=400, simplify=0.8):
    parts = []
    for coords in coords_list:
        pts = [sheet.px(x, y) for x, y in coords]
        if not any(-pad < x < sheet.W + pad and -pad < y < sheet.H + pad for x, y in pts): continue
        out = [pts[0]]
        for p in pts[1:]:
            if math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) >= simplify: out.append(p)
        if len(out) < 2: continue
        parts.append("M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in out) + (" Z" if closed else ""))
    return " ".join(parts)

def features(fc, pred):
    return [f for f in fc["features"] if f["geometry"] and pred(f["properties"])]

LAKE_KEEP = {"Lago de Chapala", "Lago Cuitzeo", "Lago de Pátzcuaro", "Laguna Sayula", "Lago Yuriria", "Laguna Atotonilco"}

def vectors(sheet, extra_points):
    lakes = features(load("ne_10m_lakes"), lambda p: p.get("name") in LAKE_KEEP) + \
            features(load("ne_10m_lakes_north_america"), lambda p: p.get("name") in LAKE_KEEP)
    seen = set(); lake_paths = {}
    for f in lakes:
        n = f["properties"]["name"]
        if n in seen: continue
        seen.add(n); lake_paths[n] = path_d(sheet, rings_of(f["geometry"]), True, simplify=0.5)
    rivers_main = {}
    for f in features(load("ne_10m_rivers_lake_centerlines"), lambda p: p.get("name") in ("Lerma", "Ro Grande de Santiago", "Balsas")):
        key = {"Ro Grande de Santiago": "Santiago"}.get(f["properties"]["name"], f["properties"]["name"])
        rivers_main[key] = (rivers_main.get(key, "") + " " + path_d(sheet, rings_of(f["geometry"]), False)).strip()
    tribs = " ".join(path_d(sheet, rings_of(f["geometry"]), False, simplify=1.5)
                     for f in features(load("ne_10m_rivers_north_america"), lambda p: True))
    coast = " ".join(path_d(sheet, rings_of(f["geometry"]), False, simplify=0.6) for f in load("ne_10m_coastline")["features"])
    states = {}
    for f in features(load("ne_10m_admin_1_states_provinces"), lambda p: p.get("adm0_a3") == "MEX"):
        d = path_d(sheet, rings_of(f["geometry"]), True, simplify=1.2)
        if d: states[f["properties"]["name"]] = d
    atlas = {}
    for f in json.load(open(os.path.join(OUT_VEC, "capas_atlas.geojson")))["features"]:
        g = f["geometry"]; closed = g["type"] == "Polygon"
        atlas[f["properties"]["id"]] = path_d(sheet, rings_of(g), closed, simplify=0.5)
    pts = {k: [round(c, 1) for c in sheet.px(*v)] for k, v in extra_points.items()}
    return {"size": [sheet.W, sheet.H], "zoom": sheet.z, "origin_px": [sheet.ox, sheet.oy],
            "coast": coast, "lakes": lake_paths, "rivers": rivers_main, "tributaries": tribs,
            "states": states, "atlas": atlas, "points": pts}

POINTS_WEST = {
    "San Blas": (-105.29, 21.54), "Chametla": (-105.95, 22.86), "Bolaños": (-103.78, 21.83), "Tomatlán": (-105.25, 19.93),
    "Teuchitlán": (-103.84, 20.69), "Zacapu": (-101.79, 19.82), "Apatzingán": (-102.35, 19.09), "Jiquilpan": (-102.72, 19.99),
    "Amapa": (-105.24, 21.79), "Ixtlán del Río": (-104.37, 21.04), "Autlán": (-104.37, 19.77), "Tamazula": (-103.25, 19.68),
    "El Chanal": (-103.71, 19.29), "Tzintzuntzan": (-101.578, 19.628), "Ihuatzio": (-101.612, 19.556), "Pátzcuaro": (-101.609, 19.516),
    "Taximaroa": (-100.56, 19.69), "Zacatula": (-102.17, 17.98), "Sayula": (-103.60, 19.88), "Colima": (-103.72, 19.24),
    "Lago de Chapala": (-103.05, 20.22), "Lago de Cuitzeo": (-101.10, 19.95), "Lago de Pátzcuaro": (-101.66, 19.60),
    "Laguna de Sayula": (-103.57, 20.00), "Tepic": (-104.89, 21.50), "Huetamo": (-100.89, 18.63),
}

def main():
    west = Sheet("dem_west_z9")
    relief(west, "west_relief.jpg")
    band_mask(west, 100, 1000, "#B65C38", "west_band_caliente.png")
    band_mask(west, 1000, 1800, "#8E9A62", "west_band_templada.png")
    band_mask(west, 1800, 2800, "#E8DBC0", "west_band_fria.png", alpha=0.7)
    v = vectors(west, POINTS_WEST)
    json.dump(v, open(os.path.join(OUT_VEC, "west_paths.json"), "w"), ensure_ascii=False)

    mex = Sheet("dem_mex_z6")
    relief(mex, "mex_relief.jpg")
    vm = vectors(mex, {"Ciudad de México": (-99.13, 19.43)})
    json.dump(vm, open(os.path.join(OUT_VEC, "mex_paths.json"), "w"), ensure_ascii=False)

    patz = Sheet("dem_patz_z11")
    dem = patz.dem
    # lago: superficie casi plana alrededor de su cota (SRTM toma el espejo de agua como plano)
    gy, gx = np.gradient(dem); flat = np.hypot(gx, gy) < 0.35
    lake = flat & (dem > 2030) & (dem < 2045)
    lab, n = ndimage.label(lake); sizes = ndimage.sum(lake, lab, range(1, n + 1))
    lake = lab == (int(np.argmax(sizes)) + 1); lake = ndimage.binary_closing(lake, iterations=2)
    land = ~lake
    d2 = dem.copy(); d2[lake] = -50
    patz.dem = d2
    relief(patz, "patz_relief.jpg", land_mask=land, light=1.05)
    vp = vectors(patz, {k: POINTS_WEST[k] for k in ("Tzintzuntzan", "Ihuatzio", "Pátzcuaro")})
    json.dump(vp, open(os.path.join(OUT_VEC, "patz_paths.json"), "w"), ensure_ascii=False)
    print("ok", west.W, west.H, mex.W, mex.H, patz.W, patz.H, int(lake.sum()))

main()
