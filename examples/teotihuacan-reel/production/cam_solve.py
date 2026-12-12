"""Busca posiciones de cámara para los mapas 3D de world.html: dado un conjunto de sitios
(lon, lat) y la posición deseada en pantalla (px), ajusta objetivo, distancia, azimut y elevación.

    python3 cam_solve.py '{"map":"cuenca","S0":0.01,"shots":[{"name":"a","targets":[[lon,lat,x,y]],"x0":[tx,tz,dist,az,el]}]}'
"""
import json, math, sys
import numpy as np
from scipy.optimize import minimize

from pathlib import Path

maps = json.load(open(Path(__file__).resolve().parent.parent / 'assets' / 'maps' / 'maps.json'))
W, H = 1080, 1920


def uv(meta, lon, lat):
    n = 256 * 2 ** meta['z']
    x = (lon + 180) / 360 * n
    lr = math.radians(lat)
    y = (1 - math.log(math.tan(lr) + 1 / math.cos(lr)) / math.pi) / 2 * n
    return (x - meta['px0']) / meta['w'], (y - meta['py0']) / meta['h']


def at(name, S0, lon, lat, yv=0.0):
    m = maps[name]
    u, v = uv(m, lon, lat)
    return np.array([(u - 0.5) * m['widthMeters'] * S0, yv, (v - 0.5) * m['heightMeters'] * S0])


def lonlat_of(name, S0, x, z):
    m = maps[name]
    u = x / (m['widthMeters'] * S0) + 0.5
    v = z / (m['heightMeters'] * S0) + 0.5
    n = 256 * 2 ** m['z']
    px = u * m['w'] + m['px0']
    py = v * m['h'] + m['py0']
    lon = px / n * 360 - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * py / n))))
    return lon, lat


def basis(pos, tgt):
    f = tgt - pos
    f = f / np.linalg.norm(f)
    up = np.array([0, 1.0, 0])
    r = np.cross(f, up)
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    return f, r, u


def project(pos, tgt, fov, p):
    f, r, u = basis(pos, tgt)
    d = p - pos
    zc = d @ f
    t = math.tan(math.radians(fov) / 2)
    xn = (d @ r) / (zc * t * W / H)
    yn = (d @ u) / (zc * t)
    return np.array([(xn * 0.5 + 0.5) * W, (-yn * 0.5 + 0.5) * H]), zc


def ground_hit(pos, tgt, fov, sx, sy):
    f, r, u = basis(pos, tgt)
    t = math.tan(math.radians(fov) / 2)
    xn = sx / W * 2 - 1
    yn = -(sy / H * 2 - 1)
    d = f + r * xn * t * W / H + u * yn * t
    if d[1] >= -1e-6:
        return None
    k = -pos[1] / d[1]
    return pos + d * k


def cam_from(params):
    tx, tz, dist, az, el = params
    tgt = np.array([tx, 0, tz])
    a = math.radians(az)
    e = math.radians(el)
    off = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)]) * dist
    return tgt + off, tgt


def solve(name, S0, targets, x0, fov=38, bounds_margin=0.0):
    m = maps[name]
    pts = [(at(name, S0, lo, la), np.array(sc)) for (lo, la), sc in targets]

    def cost(p):
        pos, tgt = cam_from(p)
        c = 0
        for P, S in pts:
            s, zc = project(pos, tgt, fov, P)
            if zc <= 0:
                return 1e9
            c += np.sum((s - S) ** 2)
        # keep frame corners on the map
        for sx, sy in [(0, 0), (W, 0), (0, H), (W, H)]:
            g = ground_hit(pos, tgt, fov, sx, sy)
            if g is None:
                c += 1e6
                continue
            lo, la = lonlat_of(name, S0, g[0], g[2])
            over = max(0, m['lon0'] + bounds_margin - lo) + max(0, lo - m['lon1'] + bounds_margin) + max(0, m['lat0'] + bounds_margin - la) + max(0, la - m['lat1'] + bounds_margin)
            c += (over * 4000) ** 2
        if p[4] < 48 or p[4] > 86:
            c += 1e6
        return c

    r = minimize(cost, x0, method='Nelder-Mead', options={'maxiter': 8000, 'xatol': 0.1, 'fatol': 1})
    pos, tgt = cam_from(r.x)
    out = {'pos': [round(float(v), 1) for v in pos], 'tgt': [round(float(v), 1) for v in tgt], 'cost': round(float(r.fun))}
    for (lo, la), sc in targets:
        s, _ = project(pos, tgt, fov, at(name, S0, lo, la))
        out.setdefault('proj', []).append([round(float(s[0])), round(float(s[1]))])
    return out


if __name__ == '__main__':
    spec = json.loads(sys.argv[1])
    for shot in spec['shots']:
        res = solve(spec['map'], spec['S0'], [((t[0], t[1]), (t[2], t[3])) for t in shot['targets']], shot['x0'], bounds_margin=spec.get('margin', 0))
        print(shot['name'], json.dumps(res))
