import * as THREE from "three";
import { makeBlock, makeHeader, makeText, makeLink } from "../blocks.js";
import { makePhoto, makeCard, makeDoc } from "../props.js";
import { accentFor, C, CSS } from "../palette.js";
import { SCHEMES } from "../data.js";
import { prog, ease, clamp, lerp, track, stagger, mulberry32 } from "../util.js";

// Tiempo local de la n-ésima palabra que empieza con `prefix` en la narración de la escena.
export function cue(T, prefix, n = 0) {
  const norm = (s) => s.toLowerCase().replace(/[¿?¡!,.:;«»"]/g, "");
  const p = norm(prefix);
  let k = 0;
  for (const w of T.words) {
    if (norm(w.text).startsWith(p)) {
      if (k === n) return w.start;
      k++;
    }
  }
  throw new Error(`${T.id}: no encuentro la palabra «${prefix}»`);
}

// Ventana de opacidad: entra en [a, a+fi] y sale en [b-fo, b].
export function win(lt, a, b = 1e9, fi = 0.6, fo = 0.6) {
  return Math.min(ease.outCubic(prog(lt, a, fi)), 1 - ease.inOutQuad(prog(lt, b - fo, fo)));
}

export function columnBlocks(
  scene,
  key,
  { x, z = 0, base = 0.25, w = 5, h = 0.8, d = 1, gap = 0.08, items, serif = true } = {},
) {
  const list = items || SCHEMES[key].blocks;
  const n = list.length;
  return list.map((b, i) => {
    let sub = b.sub;
    if (b.range) sub = b.range;
    const blk = makeBlock({
      w,
      h,
      d,
      text: b.t,
      num: b.num,
      sub,
      accent: b.accent ?? accentFor(i, n),
      serif,
    });
    const y = base + h / 2 + i * (h + gap);
    blk.position.set(x, y, z);
    blk.userData.home = new THREE.Vector3(x, y, z);
    blk.userData.setOpacity(0);
    scene.add(blk);
    return blk;
  });
}

export function header(scene, key, { x, y, z = 0.55, w = 5.2, who, year, scope } = {}) {
  const s = SCHEMES[key] || {};
  const h = makeHeader({
    w,
    h: 1.15,
    who: who || s.who,
    year: year || s.year,
    scope: scope ?? s.scope,
  });
  h.position.set(x, y, z);
  h.userData.header = true;
  h.userData.text = who || s.who || "";
  h.userData.home = h.position.clone();
  h.userData.setOpacity(0);
  scene.add(h);
  return h;
}

// Entrada de un bloque: sube y avanza hacia su sitio.
export function riseIn(blk, lt, start, dur = 0.7, dy = -0.5) {
  const k = ease.outCubic(prog(lt, start, dur));
  const home = blk.userData.home;
  blk.position.set(home.x, home.y + dy * (1 - k), home.z + 0.5 * (1 - k));
  blk.userData.setOpacity(k);
  return k;
}

export function headerIn(h, lt, start, dur = 0.7) {
  const k = ease.outCubic(prog(lt, start, dur));
  const home = h.userData.home;
  h.position.set(home.x, home.y + 0.25 * (1 - k), home.z);
  h.userData.setOpacity(k);
  return k;
}

export function text(scene, lines, { x, y, z = 0.6, w = 5, h = 0.5, align = "center" }) {
  const m = makeText({ lines, w, h, align });
  m.position.set(x, y, z);
  m.userData.home = m.position.clone();
  m.userData.setOpacity(0);
  scene.add(m);
  return m;
}

// Fotografía enmarcada con pie de foto en tipografía monoespaciada.
export function photo(
  ctx,
  key,
  { x, y, z = 0, w = 3, h = 2, relief = null, caption = null, paper = false, ry = 0 } = {},
) {
  const g = new THREE.Group();
  const tex = ctx.tex[key];
  let p;
  if (tex) p = makePhoto(tex, { w, h, relief, paper });
  else {
    console.warn("[chronax] falta la imagen", key);
    p = makeCard([{ t: key, font: "mono", size: 0.1 }], { w, h });
  }
  g.add(p);
  let cap = null;
  if (caption) {
    const ch = 0.36;
    const cw = Math.max(w + 1.2, 3.6);
    cap = makeText({
      lines: [{ t: caption, font: "mono", size: 0.6, weight: 500, color: CSS.parchment }],
      w: cw,
      h: ch,
      align: "left",
    });
    cap.position.set(-w / 2 + cw / 2 - 0.08, -h / 2 - 0.32, 0.02);
    g.add(cap);
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.userData = {
    home: new THREE.Vector3(x, y, z),
    photo: p,
    text: key,
    setOpacity(o) {
      p.userData.setOpacity(o);
      if (cap) cap.userData.setOpacity(o * 0.9);
      g.visible = o > 0.003;
    },
    setBright(k) {
      if (p.userData.setBright) p.userData.setBright(k);
    },
  };
  g.userData.setOpacity(0);
  ctx.scene.add(g);
  return g;
}

export function card(ctx, lines, { x, y, z = 0, w = 2.6, h = 1.6, ry = 0 } = {}) {
  const c = makeCard(lines, { w, h });
  c.position.set(x, y, z);
  c.rotation.y = ry;
  c.userData.home = c.position.clone();
  c.userData.setOpacity(0);
  ctx.scene.add(c);
  return c;
}

export function doc(ctx, key, { x, y, z = 0, w = 2.4, h = 3.2, ry = 0 } = {}) {
  const tex = ctx.tex[key];
  const d = tex ? makeDoc(tex, { w, h }) : makeDoc(new THREE.Texture(), { w, h });
  const holder = new THREE.Group();
  holder.position.set(x - w / 2, y, z);
  holder.rotation.y = ry;
  holder.add(d);
  holder.userData = {
    setOpacity: (o) => {
      d.userData.setOpacity(o);
      holder.visible = o > 0.003;
    },
    open: (k) => d.userData.open(k),
  };
  holder.userData.setOpacity(0);
  ctx.scene.add(holder);
  return holder;
}

// Fusión de un esquema en una sola losa: sirve para reorganizar sin sugerir equivalencias.
export function slab(scene, { w = 5, h = 3, d = 1 } = {}) {
  const b = makeBlock({ w, h, d, accent: C.gold });
  b.userData.setOpacity(0);
  scene.add(b);
  return b;
}

export function link(scene, color = C.gold, width = 0.035) {
  const l = makeLink(color, width);
  l.userData.setOpacity(0);
  scene.add(l);
  return l;
}

// Pulso dorado sobre un bloque (resalte en una palabra clave).
export function pulse(lt, at, dur = 1.2) {
  const k = prog(lt, at, dur);
  if (k <= 0 || k >= 1) return 0;
  return Math.sin(k * Math.PI);
}

export {
  C,
  CSS,
  prog,
  ease,
  clamp,
  lerp,
  track,
  stagger,
  mulberry32,
  SCHEMES,
  accentFor,
  makeBlock,
  makeText,
};
