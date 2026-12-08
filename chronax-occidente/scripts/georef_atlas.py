"""Georreferencia los mapas del Atlas (pp. 105 y 196) y extrae sus capas temáticas.

Ajuste afín por mínimos cuadrados entre puntos de control leídos en el escaneo (px) y
coordenadas geográficas de esos lugares. Los mapas del libro son esquemáticos: las capas
resultantes representan zonas de extensión aproximada, no límites precisos.

Salida: mapas/capas_atlas.geojson (lon/lat WGS84) y mapas/georef_residuales.json
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEO = sys.argv[1] if len(sys.argv) > 1 else "/tmp/geo"

def centroid(name, files):
    for f in files:
        d = json.load(open(os.path.join(GEO, f)))
        for ft in d["features"]:
            if (ft["properties"].get("name") or "") == name:
                g = ft["geometry"]; rings = g["coordinates"] if g["type"] == "Polygon" else [p[0] for p in g["coordinates"]]
                pts = np.array(rings[0]); return [float(pts[:, 0].mean()), float(pts[:, 1].mean())]
    raise KeyError(name)

LAKES = ["ne_10m_lakes.geojson", "ne_10m_lakes_north_america.geojson"]
chapala = centroid("Lago de Chapala", LAKES)
cuitzeo = centroid("Lago Cuitzeo", LAKES)
patz = centroid("Lago de Pátzcuaro", LAKES)

# Puntos de control: (x, y) en el escaneo -> (lon, lat). Lugares cuyo punto o figura es legible.
CP105 = [
    ((150, 565), (-105.29, 21.54)),   # San Blas (costa)
    ((75, 745), (-105.69, 20.41)),    # Cabo Corrientes (saliente costera)
    ((505, 780), tuple(chapala)),     # Lago de Chapala (centro)
    ((805, 830), tuple(cuitzeo)),     # Lago de Cuitzeo
    ((712, 885), tuple(patz)),        # Lago de Pátzcuaro
    ((692, 912), (-101.74, 19.44)),   # Lago de Zirahuén
    ((622, 1157), (-102.18, 17.96)),  # Desembocadura del Balsas
    ((312, 987), (-104.13, 18.96)),   # Laguna de Cuyutlán
]
CP196 = [
    ((651, 887), (-102.31, 19.95)),   # Xacona (Jacona)
    ((760, 899), (-101.79, 19.82)),   # Tzacapu (Zacapu)
    ((791, 945), (-101.58, 19.63)),   # Tzintzuntzan
    ((944, 931), (-100.56, 19.69)),   # Taximaroa (Cd. Hidalgo)
    # Apatzingán (701,1074) se excluye: el punto del libro queda ~30 km fuera, distorsiona el ajuste
    ((916, 1112), (-100.89, 18.63)),  # Huetamo
    ((888, 1147), (-100.98, 18.46)),  # Zirándaro
    ((939, 1160), (-100.66, 18.36)),  # Pungarabato (Cd. Altamirano)
    ((686, 1216), (-102.17, 17.98)),  # Zacatula (desembocadura del Balsas)
    ((381, 1050), (-104.13, 18.96)),  # Laguna de Cuyutlán
    ((137, 805), (-105.69, 20.41)),   # Cabo Corrientes
    ((570, 845), tuple(chapala)),     # Lago de Chapala
    ((868, 885), tuple(cuitzeo)),     # Lago de Cuitzeo
]

def fit(cps):
    A = np.array([[x, y, 1] for (x, y), _ in cps], float)
    B = np.array([ll for _, ll in cps], float)
    M, *_ = np.linalg.lstsq(A, B, rcond=None)
    pred = A @ M
    res_km = np.hypot((pred[:, 0] - B[:, 0]) * 111 * np.cos(np.radians(B[:, 1])), (pred[:, 1] - B[:, 1]) * 111)
    return M, res_km

def apply(M, pts):
    P = np.array([[x, y, 1] for x, y in pts], float) @ M
    return [[round(float(a), 4), round(float(b), 4)] for a, b in P]

def hatch_zones(png, boxes):
    """Zonas tramadas: densidad local de trazo oscuro, cerrada y rellenada, dentro de cajas guía."""
    im = np.asarray(Image.open(png).convert("L")).astype(np.float32) / 255
    dark = (im < 0.5).astype(np.float32)
    dens = ndimage.uniform_filter(dark, 19)
    zones = {}
    for name, (x0, y0, x1, y1) in boxes.items():
        m = np.zeros_like(dens, bool)
        m[y0:y1, x0:x1] = dens[y0:y1, x0:x1] > 0.17
        m = ndimage.binary_closing(m, iterations=6)
        m = ndimage.binary_fill_holes(m)
        m = ndimage.binary_opening(m, iterations=3)
        lab, n = ndimage.label(m)
        if n == 0: continue
        sizes = ndimage.sum(m, lab, range(1, n + 1)); k = int(np.argmax(sizes)) + 1
        comp = lab == k
        zones[name] = contour(comp)
    return zones

def contour(mask):
    """Contorno ordenado por ángulo desde el centroide (zonas casi convexas), suavizado."""
    ys, xs = np.nonzero(mask ^ ndimage.binary_erosion(mask))
    cy, cx = ys.mean(), xs.mean()
    ang = np.arctan2(ys - cy, xs - cx)
    bins = np.linspace(-np.pi, np.pi, 73)
    pts = []
    for a0, a1 in zip(bins[:-1], bins[1:]):
        sel = (ang >= a0) & (ang < a1)
        if not sel.any(): continue
        r = np.hypot(ys[sel] - cy, xs[sel] - cx); i = np.argmax(r)
        pts.append((float(xs[sel][i]), float(ys[sel][i])))
    P = np.array(pts)
    # suavizado circular
    Ps = (np.roll(P, 1, 0) + 2 * P + np.roll(P, -1, 0)) / 4
    return [tuple(p) for p in Ps]

def band(center, half):
    """Polígono de una franja de ancho 2*half px alrededor de una polilínea."""
    C = np.array(center, float); L, R = [], []
    for i in range(len(C)):
        a = C[max(i - 1, 0)]; b = C[min(i + 1, len(C) - 1)]
        t = (b - a) / np.linalg.norm(b - a); n = np.array([-t[1], t[0]])
        L.append(C[i] + n * half); R.append(C[i] - n * half)
    return [tuple(p) for p in L + R[::-1]]

def main():
    out = {"type": "FeatureCollection", "features": []}
    report = {}
    def add(name, geom_type, coords, src, note):
        out["features"].append({"type": "Feature", "properties": {"id": name, "fuente": src, "nota": note},
                                "geometry": {"type": geom_type, "coordinates": coords}})

    M105, r105 = fit(CP105); M196, r196 = fit(CP196)
    report["p105_residual_km"] = [round(float(v), 1) for v in r105]
    report["p196_residual_km"] = [round(float(v), 1) for v in r196]

    p105 = os.path.join(ROOT, "mapas", "atlas_p105_scan.png")
    zones = hatch_zones(p105, {"tumbas_de_tiro": (205, 615, 500, 990),
                               "bajio": (690, 660, 935, 875),
                               "balsas_medio": (655, 975, 980, 1165)})
    labels = {"tumbas_de_tiro": "Tradición de las Tumbas de Tiro", "bajio": "Tradición del Bajío",
              "balsas_medio": "Tradición de Tierra Caliente (Balsas medio)"}
    for k, pts in zones.items():
        ring = apply(M105, pts); ring.append(ring[0])
        add(k, "Polygon", [ring], "Atlas, p. 105", labels[k] + "; extensión aproximada según el mapa del libro")

    frontier105 = [(92,160),(130,200),(165,225),(205,232),(240,225),(275,200),(300,185),(340,173),(380,178),(420,200),
                   (460,245),(500,280),(540,310),(570,340),(600,400),(630,440),(660,480),(690,510),(720,540),(760,550),
                   (800,545),(840,525),(880,495),(910,470),(945,447)]
    add("frontera_clasico", "LineString", apply(M105, frontier105), "Atlas, p. 105", "Frontera mesoamericana durante el Clásico (trazo del libro)")

    frontier196 = [(78,140),(100,175),(130,215),(160,260),(190,300),(220,340),(250,380),(280,420),(305,470),(330,530),
                   (360,590),(395,640),(430,680),(470,710),(520,735),(580,760),(640,775),(700,778),(760,778),(820,785),
                   (880,795),(940,805),(1000,818)]
    add("frontera_posclasico", "LineString", apply(M196, frontier196), "Atlas, p. 196", "Frontera mesoamericana en el Postclásico (trazo del libro)")

    empire = [(655,802),(700,792),(750,790),(800,792),(850,800),(900,810),(950,820),(985,830),(995,845),(1000,875),(997,910),
              (992,950),(985,985),(975,1020),(962,1060),(945,1090),(935,1120),(942,1150),(965,1170),(987,1185),(995,1205),
              (987,1225),(970,1230),(920,1215),(870,1202),(820,1195),(780,1187),(750,1191),(725,1200),(712,1217),(695,1222),
              (660,1215),(645,1180),(625,1130),(595,1095),(575,1070),(562,1035),(560,1000),(550,970),(540,935),(535,900),
              (540,880),(557,867),(590,860),(620,855),(637,842),(655,802)]
    add("imperio_purhepecha", "Polygon", [apply(M196, empire)], "Atlas, p. 196", "Extensión aproximada del imperio purhépecha según el mapa del libro")

    west = band([(545,858),(535,900),(540,935),(550,970),(557,1003)], 16)
    east = band([(1005,850),(1000,900),(992,950),(982,1000),(968,1050),(955,1090),(948,1120),(958,1150),(972,1165)], 20)
    for k, poly in (("conflicto_oeste", west), ("conflicto_este", east)):
        ring = apply(M196, poly); ring.append(ring[0])
        add(k, "Polygon", [ring], "Atlas, p. 196", "Zona de conflicto (rayado en el mapa del libro); posición aproximada")

    os.makedirs(os.path.join(ROOT, "mapas"), exist_ok=True)
    json.dump(out, open(os.path.join(ROOT, "mapas", "capas_atlas.geojson"), "w"), ensure_ascii=False)
    report["matrix_p105"] = M105.tolist(); report["matrix_p196"] = M196.tolist()
    report["zones_found"] = list(zones)
    json.dump(report, open(os.path.join(ROOT, "mapas", "georef_residuales.json"), "w"), indent=1)
    print(json.dumps({k: v for k, v in report.items() if "matrix" not in k}, indent=1))

main()
