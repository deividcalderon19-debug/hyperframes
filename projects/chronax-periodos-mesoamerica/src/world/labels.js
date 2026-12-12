import * as THREE from "three";
import { CSS } from "./palette.js";

export const FONTS = {
  serif: "'Chronax Serif', 'EB Garamond', Georgia, serif",
  sans: "'Chronax Sans', Inter, Arial, sans-serif",
  mono: "'Chronax Mono', 'IBM Plex Mono', monospace",
};

let maxAniso = 4;
export function setMaxAnisotropy(v) {
  maxAniso = v;
}

function wrap(ctx, text, maxW) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? cur + " " + w : w;
    if (ctx.measureText(test).width <= maxW || !cur) cur = test;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function fitLines(ctx, text, fontFn, maxW, maxH, startSize, minSize, maxLines, lineGap = 1.08) {
  for (let s = startSize; s >= minSize; s -= 2) {
    ctx.font = fontFn(s);
    const lines = wrap(ctx, text, maxW);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (lines.length <= maxLines && widest <= maxW && lines.length * s * lineGap <= maxH)
      return { size: s, lines };
  }
  ctx.font = fontFn(minSize);
  return { size: minSize, lines: wrap(ctx, text, maxW).slice(0, maxLines) };
}

export function makeTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Etiqueta frontal de un bloque.
export function blockLabel({
  w,
  h,
  text,
  num,
  sub,
  ppu = 230,
  serif = true,
  color = CSS.ivory,
  center = false,
}) {
  const W = Math.min(2048, Math.round(w * ppu));
  const H = Math.min(1024, Math.round(h * ppu));
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  const pad = Math.round(H * 0.16);
  let x = pad;
  if (num) {
    g.font = `500 ${Math.round(Math.min(H * 0.3, ppu * 0.22))}px ${FONTS.mono}`;
    g.fillStyle = CSS.gold;
    g.textBaseline = "middle";
    g.fillText(num, x, H / 2 + (sub ? -H * 0.08 : 0));
    x += Math.max(g.measureText("III").width, g.measureText(num).width) + pad * 0.9;
  }
  const subH = sub ? Math.min(H * 0.24, ppu * 0.19) : 0;
  const availW = W - x - pad;
  const availH = H - pad * 1.1 - subH;
  const fontFn = (s) => (serif ? `500 ${s}px ${FONTS.serif}` : `600 ${s}px ${FONTS.sans}`);
  const { size, lines } = fitLines(
    g,
    text,
    fontFn,
    availW,
    availH,
    Math.round(Math.min(H * 0.5, ppu * 0.36)),
    Math.round(Math.min(H * 0.2, ppu * 0.14)),
    2,
  );
  g.font = fontFn(size);
  g.fillStyle = color;
  g.textBaseline = "alphabetic";
  const lh = size * 1.05;
  const blockH = lines.length * lh + (sub ? subH : 0);
  let y = (H - blockH) / 2 + size * 0.82;
  for (const l of lines) {
    const lx = center ? (W - g.measureText(l).width) / 2 : x;
    g.fillText(l, lx, y);
    y += lh;
  }
  if (sub) {
    g.font = `600 ${Math.round(subH * 0.62)}px ${FONTS.sans}`;
    g.fillStyle = CSS.gold;
    const st = sub.toUpperCase();
    g.letterSpacing = "2px";
    const sx = center ? (W - g.measureText(st).width) / 2 : x;
    g.fillText(st, sx, y - lh + size * 0.2 + subH * 0.78);
  }
  return makeTexture(cv);
}

// Rótulo de cabecera de columna: investigador, año y ámbito.
export function headerLabel({ w, h, who, year, scope, ppu = 230 }) {
  const W = Math.min(2048, Math.round(w * ppu));
  const H = Math.min(1024, Math.round(h * ppu));
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.textAlign = "center";
  g.fillStyle = CSS.gold;
  g.font = `500 ${Math.round(H * 0.2)}px ${FONTS.mono}`;
  g.fillText(year, W / 2, H * 0.27);
  const fontFn = (s) => `600 ${s}px ${FONTS.serif}`;
  const { size } = fitLines(g, who, fontFn, W * 0.94, H * 0.4, Math.round(H * 0.36), 20, 1);
  g.font = fontFn(size);
  g.fillStyle = CSS.ivory;
  g.fillText(who, W / 2, H * 0.62);
  if (scope) {
    g.font = `500 ${Math.round(H * 0.13)}px ${FONTS.sans}`;
    g.fillStyle = CSS.dim;
    g.fillText(scope.toUpperCase(), W / 2, H * 0.88);
  }
  return makeTexture(cv);
}

// Texto libre (notas, rótulos de mapa, marcas).
export function freeLabel({ lines, w, h, ppu = 230, align = "center" }) {
  const W = Math.min(2048, Math.round(w * ppu));
  const H = Math.min(1024, Math.round(h * ppu));
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.textAlign = align;
  const ax = align === "center" ? W / 2 : align === "left" ? 4 : W - 4;
  let y = 0;
  for (const L of lines) {
    const size = Math.round(H * (L.size || 0.3));
    const fam = FONTS[L.font || "sans"];
    g.font = `${L.weight || 600} ${size}px ${fam}`;
    g.fillStyle = L.color || CSS.ivory;
    y += size * (L.lead || 1.15);
    const txt = L.upper ? L.t.toUpperCase() : L.t;
    if (L.upper) g.letterSpacing = `${Math.round(size * 0.08)}px`;
    else g.letterSpacing = "0px";
    g.fillText(txt, ax, y);
  }
  return makeTexture(cv);
}

export function radialSprite(size = 64, inner = "rgba(255,235,190,1)") {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const g = cv.getContext("2d");
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.35, "rgba(255,225,170,0.45)");
  grd.addColorStop(1, "rgba(255,220,160,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
