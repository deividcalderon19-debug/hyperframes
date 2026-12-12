import * as THREE from "three";
import { makeBlock, lerp, accentFor } from "./common.js";

// Columna con horizontes que se subdividen en periodos con nombre.
// spec: [{ t, sub, parts: [..], h }]; devuelve objetos y una función update(kSplit, kIn[i]).
export function splitColumn(
  scene,
  spec,
  { x, base = 0.3, w = 5, gap = 0.1, sgap = 0.05, accentOf } = {},
) {
  const n = spec.length;
  let y = base;
  const groups = spec.map((s, i) => {
    const accent = accentOf ? accentOf(i, n) : accentFor(i, n);
    const H = s.h;
    const parent = makeBlock({ w, h: H, d: 1, text: s.t, sub: s.sub, accent });
    const cy = y + H / 2;
    parent.position.set(x, cy, 0);
    parent.userData.home = parent.position.clone();
    parent.userData.setOpacity(0);
    scene.add(parent);
    const k = s.parts ? s.parts.length : 0;
    const slices = [];
    if (k > 1) {
      const sh = (H - sgap * (k - 1)) / k;
      s.parts.forEach((p, j) => {
        const b = makeBlock({ w, h: sh, d: 1, text: p, sub: s.t, accent, serif: true });
        const yy = y + sh / 2 + j * (sh + sgap);
        b.position.set(x, yy, 0);
        b.userData.home = b.position.clone();
        b.userData.closed = new THREE.Vector3(x, y + H / 2 - (H / 2 - (sh / 2 + j * (H / k))), 0);
        b.userData.setOpacity(0);
        scene.add(b);
        slices.push(b);
      });
    }
    const g = { parent, slices, y0: y, H, accent };
    y += H + gap;
    return g;
  });
  return { groups, top: y - gap };
}

// kIn: aparición del horizonte; kS: subdivisión (0 bloque entero, 1 periodos separados).
export function updateGroup(g, kIn, kS, dy = 0, dx = 0, op = 1) {
  const p = g.parent;
  const h = p.userData.home;
  p.position.set(h.x + dx, h.y + dy - 0.4 * (1 - kIn), h.z + 0.4 * (1 - kIn));
  const hasSlices = g.slices.length > 0;
  p.userData.setOpacity(op * kIn * (hasSlices ? 1 - kS : 1));
  g.slices.forEach((b) => {
    const c = b.userData.closed;
    const hh = b.userData.home;
    b.position.set(hh.x + dx, lerp(c.y, hh.y, kS) + dy, 0.25 * Math.sin(kS * Math.PI) + hh.z);
    b.userData.setOpacity(op * kIn * kS);
  });
}
