import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { C, accentFor } from "./palette.js";
import { blockLabel, headerLabel, freeLabel } from "./labels.js";
import { SCHEMES } from "./data.js";

const geoCache = new Map();
function rbox(w, h, d) {
  const k = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
  if (!geoCache.has(k))
    geoCache.set(k, new RoundedBoxGeometry(w, h, d, 2, Math.min(0.05, h * 0.08)));
  return geoCache.get(k);
}
const planeGeo = new THREE.PlaneGeometry(1, 1);
const GOLD = new THREE.Color(C.gold);

// Un bloque cronológico: cuerpo de piedra oscura, filo de color y rótulo frontal.
export function makeBlock({
  w = 5,
  h = 0.8,
  d = 1,
  text,
  num,
  sub,
  accent = C.gold,
  base = C.obsidian3,
  serif = true,
  center = false,
  labelColor,
}) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: base,
    roughness: 0.5,
    metalness: 0.22,
    transparent: true,
    emissive: 0x000000,
  });
  const body = new THREE.Mesh(rbox(w, h, d), bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const stripMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    toneMapped: false,
  });
  const strip = new THREE.Mesh(planeGeo, stripMat);
  strip.scale.set(0.06, h * 0.74, 1);
  strip.position.set(-w / 2 + 0.11, 0, d / 2 + 0.006);
  g.add(strip);
  const topMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: 0.55,
    toneMapped: false,
  });
  const top = new THREE.Mesh(planeGeo, topMat);
  top.scale.set(w * 0.96, 0.012, 1);
  top.position.set(0, h / 2 - 0.02, d / 2 + 0.006);
  g.add(top);
  let labelMat = null;
  if (text) {
    const lw = w - 0.3;
    const tex = blockLabel({
      w: lw,
      h: h * 0.94,
      text,
      num,
      sub,
      serif,
      center,
      color: labelColor,
    });
    labelMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const label = new THREE.Mesh(planeGeo, labelMat);
    label.scale.set(lw, h * 0.94, 1);
    label.position.set(0.12, 0, d / 2 + 0.008);
    label.renderOrder = 2;
    g.add(label);
  }
  const mats = [bodyMat, stripMat, topMat, labelMat].filter(Boolean);
  const baseOp = mats.map((m) => m.opacity);
  g.userData = {
    w,
    h,
    d,
    body,
    mats,
    text,
    sub,
    isBlock: true,
    setOpacity(o) {
      mats.forEach((m, i) => (m.opacity = baseOp[i] * o));
      g.visible = o > 0.003;
    },
    setGlow(k) {
      bodyMat.emissive.copy(GOLD).multiplyScalar(0.55 * k);
    },
  };
  return g;
}

// Placa de cabecera con investigador y año.
export function makeHeader({ w = 5, h = 1.1, who, year, scope }) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    map: headerLabel({ w, h, who, year, scope }),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const p = new THREE.Mesh(planeGeo, mat);
  p.scale.set(w, h, 1);
  g.add(p);
  const lineMat = new THREE.MeshBasicMaterial({
    color: C.gold,
    transparent: true,
    toneMapped: false,
  });
  const line = new THREE.Mesh(planeGeo, lineMat);
  line.scale.set(w * 0.5, 0.014, 1);
  line.position.y = -h / 2 - 0.02;
  g.add(line);
  g.userData = {
    setOpacity(o) {
      mat.opacity = o;
      lineMat.opacity = o;
      g.visible = o > 0.003;
    },
  };
  return g;
}

export function makeText({ lines, w, h, align = "center" }) {
  const mat = new THREE.MeshBasicMaterial({
    map: freeLabel({ lines, w, h, align }),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const m = new THREE.Mesh(planeGeo, mat);
  m.scale.set(w, h, 1);
  m.renderOrder = 3;
  m.userData = {
    setOpacity(o) {
      mat.opacity = o;
      m.visible = o > 0.003;
    },
  };
  return m;
}

// Línea dorada fina entre dos puntos (equivalencias, marcas).
export function makeLink(color = C.gold, width = 0.035) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
  });
  const m = new THREE.Mesh(planeGeo, mat);
  m.renderOrder = 4;
  m.userData = {
    set(a, b, k = 1) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) * k;
      const ang = Math.atan2(dy, dx);
      m.scale.set(Math.max(0.0001, len), width, 1);
      m.rotation.z = ang;
      m.position.set(a.x + (Math.cos(ang) * len) / 2, a.y + (Math.sin(ang) * len) / 2, a.z);
    },
    setOpacity(o) {
      mat.opacity = o;
      m.visible = o > 0.003;
    },
  };
  return m;
}

// Columna completa de un esquema, para la tabla final.
export function makeColumn(key, { w = 5, h = 0.7, d = 1, gap = 0.07 } = {}) {
  const s = SCHEMES[key];
  const g = new THREE.Group();
  const n = s.blocks.length;
  const blocks = s.blocks.map((b, i) => {
    let sub = b.sub;
    if (b.parts && b.parts.length) sub = b.parts.join(" · ");
    if (b.count) sub = `${b.count} periodos`;
    if (b.range) sub = b.range;
    const blk = makeBlock({ w, h, d, text: b.t, num: b.num, sub, accent: accentFor(i, n) });
    blk.position.y = h / 2 + i * (h + gap);
    g.add(blk);
    return blk;
  });
  const top = n * (h + gap);
  const header = makeHeader({ w: w * 1.05, h: 1.15, who: s.who, year: s.year, scope: s.scope });
  header.position.y = top + 0.75;
  header.position.z = d / 2;
  g.add(header);
  g.userData = { blocks, header, height: top, key };
  return g;
}
