// Genera index.html, compositions/overlay.html, compositions/captions.html y el SRT
// a partir de src/generated/timing.js (la narración es el reloj).
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./timing.mjs";

const { TIMING } = await import(path.join(ROOT, "src/generated/timing.js"));
const D = TIMING.total;
const S = Object.fromEntries(TIMING.scenes.map((s) => [s.id, s]));
const r3 = (x) => Math.round(x * 1000) / 1000;
const norm = (s) => s.toLowerCase().replace(/[¿?¡!,.:;«»"]/g, "");
// Tiempo global de la n-ésima palabra de una escena que empieza con `prefix`.
function W(id, prefix, n = 0) {
  const s = S[id];
  let k = 0;
  for (const w of s.words) {
    if (norm(w.text).startsWith(norm(prefix))) {
      if (k === n) return r3(s.start + w.start);
      k++;
    }
  }
  throw new Error(`${id}: no encuentro «${prefix}»`);
}
const at = (id, lt) => r3(S[id].start + lt);
const end = (id) => r3(S[id].start + S[id].dur);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ───────────────────────── Capítulos ─────────────────────────
const CHAPTERS = TIMING.scenes.slice(1).map((s, i) => ({
  id: s.id,
  text: `${String(i + 2).padStart(2, "0")} · ${s.title}`,
  a: at(s.id, 0.35),
  b: r3(end(s.id) - 0.25),
}));
CHAPTERS[CHAPTERS.length - 1].b = W("s11", "pero");

// ───────────────────────── Regla historiográfica 1900-1980 ─────────────────────────
const PX = 720 / 80;
const xOf = (y) => r3((y - 1900) * PX);
// kind: p = propuesta, u = publicación posterior, band = periodo de trabajo
const MARKS = [
  { id: "gamio", scene: "s02", kind: "band", y0: 1909, y1: 1924, at: W("s02", "1909") },
  { id: "spinden", scene: "s02", kind: "p", y: 1917, at: W("s02", "1917") },
  { id: "vaillantB", scene: "s03", kind: "band", y0: 1927, y1: 1938, at: W("s03", "1920") },
  { id: "vaillant", scene: "s03", kind: "p", y: 1941, at: W("s03", "1941") },
  { id: "caso42", scene: "s04", kind: "p", y: 1942, at: W("s04", "1942") },
  { id: "caso52", scene: "s04", kind: "p", y: 1952, at: W("s04", "década") },
  { id: "caso53", scene: "s04", kind: "u", y: 1953, from: 1952, at: r3(W("s04", "década") + 0.4) },
  { id: "wjm42", scene: "s05", kind: "p", y: 1942, at: W("s05", "1942") },
  { id: "wjm44", scene: "s05", kind: "u", y: 1944, from: 1942, at: r3(W("s05", "1942") + 0.5) },
  { id: "wjm54", scene: "s05", kind: "p", y: 1954, at: W("s05", "Posteriormente") },
  { id: "bernal", scene: "s06", kind: "p", y: 1950, at: W("s06", "1950") },
  { id: "ekholm", scene: "s07", kind: "p", y: 1950, at: W("s07", "1950") },
  { id: "ekholm58", scene: "s07", kind: "u", y: 1958, from: 1950, at: W("s07", "1958") },
  { id: "strong", scene: "s08", kind: "p", y: 1949, at: W("s08", "antigüedad") },
  {
    id: "strong51",
    scene: "s08",
    kind: "u",
    y: 1951,
    from: 1949,
    at: r3(W("s08", "antigüedad") + 0.4),
  },
  { id: "wauchope", scene: "s08", kind: "p", y: 1954, at: W("s08", "1954") },
  { id: "coe", scene: "s09", kind: "p", y: 1962, at: W("s09", "1962") },
  { id: "pina55", scene: "s10", kind: "p", y: 1955, at: r3(W("s10", "1960") - 0.35) },
  { id: "pina58", scene: "s10", kind: "p", y: 1958, at: r3(W("s10", "1960") - 0.2) },
  { id: "pina60", scene: "s10", kind: "p", y: 1960, at: W("s10", "1960") },
  { id: "pina62", scene: "s10", kind: "p", y: 1962, at: r3(W("s10", "Histórico") + 0.6) },
  { id: "pina67", scene: "s10", kind: "p", y: 1967, at: W("s10", "1967") },
];
const NOW = [
  { scene: "s02", text: "Gamio 1909–1924 · Spinden 1917", a: W("s02", "1909") },
  { scene: "s03", text: "Vaillant 1927–1938 · tabla de 1941", a: W("s03", "1920") },
  { scene: "s04", text: "Caso 1942 · 1952, publ. 1953", a: W("s04", "1942") },
  { scene: "s05", text: "Jiménez Moreno 1942, impresa 1944 · 1954-55", a: W("s05", "1942") },
  { scene: "s06", text: "Bernal 1950", a: W("s06", "1950") },
  { scene: "s07", text: "Ekholm 1950, publ. 1958", a: W("s07", "1950") },
  { scene: "s08", text: "Strong 1949, publ. 1951 · Wauchope 1954", a: W("s08", "antigüedad") },
  { scene: "s09", text: "Coe 1962", a: W("s09", "1962") },
  {
    scene: "s10",
    text: "Piña Chan 1955 · 1958 · 1960 · 1962 · 1967",
    a: r3(W("s10", "1960") - 0.4),
  },
];
NOW.forEach((n, i) => (n.b = i < NOW.length - 1 ? r3(NOW[i + 1].a - 0.05) : r3(at("s11", 0.3))));
const RULER_IN = W("s02", "1909") - 0.6;
const RULER_OUT = r3(at("s11", 0.3));

// ───────────────────────── Notas ─────────────────────────
const f0 = at("s11", 3.6),
  fd = 3.3; // mismas ventanas que src/world/scenes/s11.js
const NOTES = [
  {
    id: "armillas",
    label: "Pedro Armillas · 1947-1949",
    text: "Bernal completó los «atisbos» de Armillas.",
    a: r3(W("s06", "Ignacio") + 0.2),
    b: r3(W("s06", "nueve") - 0.1),
    tone: "jade",
  },
  {
    id: "ekholm",
    label: "Nota",
    text: "Fechas de la tabla de Ekholm (1950); no equivalen necesariamente a las actuales.",
    a: r3(W("s07", "tres") + 0.1),
    b: r3(W("s07", "1958") - 0.2),
    tone: "terracotta",
  },
  {
    id: "evol",
    label: "Esquemas evolutivos",
    text: "Palerm (1955) examinó los de Armillas, Bernal y Caso; Olivé (1958) aplicó el de Lewis Morgan.",
    a: r3(W("s10", "Román") - 0.1),
    b: r3(W("s10", "1960") - 0.45),
    tone: "jade",
  },
  {
    id: "tabla",
    label: "Propuestas históricas",
    text: "Reseñadas por Jiménez Moreno (1975). No todas siguen vigentes.",
    a: at("s11", 0.25),
    b: r3(f0 - 0.05),
    tone: "gold",
  },
  {
    id: "arcaico",
    label: "«Arcaico» · 1942-1962",
    text: "Caso, Jiménez Moreno, Bernal y Coe.",
    a: f0,
    b: r3(f0 + fd - 0.05),
    tone: "gold",
  },
  {
    id: "formativo",
    label: "«Formativo» · 1949-1967",
    text: "Strong, Caso, Wauchope, Coe y Piña Chan.",
    a: r3(f0 + fd),
    b: r3(f0 + 2 * fd - 0.05),
    tone: "gold",
  },
  {
    id: "clasico",
    label: "«Clásico» · 1950-1962",
    text: "Ekholm, Caso, Wauchope, Piña Chan y Coe.",
    a: r3(f0 + 2 * fd),
    b: r3(f0 + 3 * fd + 0.2),
    tone: "gold",
  },
  {
    id: "tres",
    label: "Tres horizontes",
    text: "Covarrubias (1957): preclásico, clásico e histórico. Weaver (1972): preclásico, clásico y post-clásico.",
    a: r3(W("s11", "pero") - 0.5),
    b: r3(at("s11", 18.95)),
    tone: "jade",
  },
];

// ───────────────────────── Título, cierre y créditos ─────────────────────────
const T_TITLE = r3(W("s01", "Durante") + 0.35);
const T_TITLE_OUT = r3(end("s01") - 0.7);
const T_CLOSE = at("s11", 19.05);
const T_BLACK = at("s11", 22.3);
const T_END = at("s11", 22.8);

function overlayHTML() {
  const ticks = [];
  for (let y = 1900; y <= 1980; y += 10) {
    ticks.push(`<div class="tick${y % 20 === 0 ? " major" : ""}" style="left:${xOf(y)}px"></div>`);
    if (y % 20 === 0 && y < 1980)
      ticks.push(`<div class="tick-l" style="left:${xOf(y)}px">${y}</div>`);
  }
  const marks = MARKS.map((m) => {
    if (m.kind === "band")
      return `<div class="mk band" id="mk-${m.id}" style="left:${xOf(m.y0)}px;width:${r3((m.y1 - m.y0) * PX)}px"></div>`;
    let s = `<div class="mk ${m.kind}" id="mk-${m.id}" style="left:${xOf(m.y)}px"></div>`;
    if (m.from)
      s += `<div class="mk-link" id="ln-${m.id}" style="left:${xOf(m.from)}px;width:${r3((m.y - m.from) * PX)}px"></div>`;
    return s;
  }).join("\n        ");
  const chapters = CHAPTERS.map(
    (c) => `<div class="chapter" id="ch-${c.id}">${esc(c.text)}</div>`,
  ).join("\n      ");
  // «publ. 1953» o «impresa 1944» en jade, como el rombo de publicación en la regla
  const nowHTML = (t) =>
    esc(t).replace(/((?:publ\.|impresa) \d{4})/g, '<span class="pub">$1</span>');
  const nows = NOW.map((n) => `<div class="now" id="now-${n.scene}">${nowHTML(n.text)}</div>`).join(
    "\n        ",
  );
  const notes = NOTES.map(
    (n) =>
      `<div class="note ${n.tone}" id="note-${n.id}"><div class="note-l">${esc(n.label)}</div><div class="note-t">${esc(n.text)}</div></div>`,
  ).join("\n      ");
  const titleWords = "¿Cómo surgieron los periodos de Mesoamérica?"
    .split(" ")
    .map((w) => `<span class="tw">${esc(w)}</span>`)
    .join(" ");

  const js = `
      (function () {
        var D = ${D};
        var tl = gsap.timeline({ paused: true });
        var q = function (s) { return document.querySelector('[data-composition-id="overlay"] ' + s); };
        tl.set({}, {}, D);
        // Grano fijo, sembrado (determinista).
        (function () {
          var cv = q("#grain"); var g = cv.getContext("2d"); var img = g.createImageData(cv.width, cv.height);
          var seed = 1234567;
          for (var i = 0; i < img.data.length; i += 4) {
            seed = (seed + 0x6d2b79f5) >>> 0; var t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            var v = (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 255;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
          }
          g.putImageData(img, 0, 0);
        })();
        function win(sel, a, b, fi, fo, from) {
          fi = fi || 0.5; fo = fo || 0.45;
          tl.fromTo(q(sel), Object.assign({ opacity: 0 }, from || { y: 10 }), { opacity: 1, x: 0, y: 0, duration: fi, ease: "power3.out" }, a);
          tl.to(q(sel), { opacity: 0, duration: fo, ease: "power2.in" }, b - fo);
          tl.set(q(sel), { opacity: 0 }, b);
        }
        // Marca de la casa al inicio
        win("#brand", 0.2, ${r3(W("s01", "Durante") - 0.2)}, 0.8, 0.5, { x: -12 });
        // Capítulos
        ${CHAPTERS.map((c) => `win("#ch-${c.id}", ${c.a}, ${c.b}, 0.5, 0.35, { x: 24 });`).join("\n        ")}
        // Franja oscura detrás de la regla, los capítulos y las notas
        tl.fromTo(q("#topscrim"), { opacity: 0 }, { opacity: 1, duration: 0.8, ease: "power2.out" }, ${r3(Math.min(CHAPTERS[0].a, RULER_IN) - 0.2)});
        tl.to(q("#topscrim"), { opacity: 0, duration: 0.8, ease: "power2.inOut" }, ${r3(T_CLOSE - 0.2)});
        // Regla
        tl.fromTo(q("#ruler"), { opacity: 0 }, { opacity: 1, duration: 0.7, ease: "power2.out" }, ${r3(RULER_IN)});
        tl.to(q("#ruler"), { opacity: 0, duration: 0.6, ease: "power2.in" }, ${r3(RULER_OUT - 0.6)});
        tl.fromTo(q(".r-axis"), { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: "power3.inOut" }, ${r3(RULER_IN)});
        tl.fromTo(q("#mk-1975"), { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.6, ease: "back.out(1.6)" }, ${r3(RULER_IN + 0.8)});
                ${NOW.map((n) => `win("#now-${n.scene}", ${n.a}, ${n.b}, 0.4, 0.3, { x: 16 });`).join("\n        ")}
        ${MARKS.map((m) => {
          const sceneEnd = end(m.scene);
          const lines = [];
          if (m.kind === "band") {
            lines.push(
              `tl.fromTo(q("#mk-${m.id}"), { opacity: 0, scaleX: 0 }, { opacity: 1, scaleX: 1, duration: 0.8, ease: "power3.out" }, ${m.at});`,
            );
          } else {
            lines.push(
              `tl.fromTo(q("#mk-${m.id}"), { opacity: 0, scale: 2.4 }, { opacity: 1, scale: 1, duration: 0.5, ease: "power3.out" }, ${m.at});`,
            );
            if (m.from)
              lines.push(
                `tl.fromTo(q("#ln-${m.id}"), { opacity: 0, scaleX: 0 }, { opacity: 0.9, scaleX: 1, duration: 0.6, ease: "power2.out" }, ${r3(m.at - 0.1)});`,
              );
          }
          lines.push(`tl.to(q("#mk-${m.id}"), { opacity: 0.38, duration: 0.5 }, ${r3(sceneEnd)});`);
          if (m.from)
            lines.push(
              `tl.to(q("#ln-${m.id}"), { opacity: 0.3, duration: 0.5 }, ${r3(sceneEnd)});`,
            );
          return lines.join("\n        ");
        }).join("\n        ")}
        // Notas: la regla se atenúa mientras hay una nota
        ${NOTES.map((n, i) => {
          const next = NOTES[i + 1];
          const lines = [`win("#note-${n.id}", ${n.a}, ${n.b}, 0.45, 0.35, { y: -10 });`];
          if (n.a < RULER_OUT)
            lines.push(
              `tl.to(q("#ruler-body"), { opacity: 0, duration: 0.3 }, ${r3(n.a - 0.05)});`,
            );
          if (n.b < RULER_OUT - 0.5 && !(next && next.a - n.b < 0.4))
            lines.push(`tl.to(q("#ruler-body"), { opacity: 1, duration: 0.3 }, ${r3(n.b - 0.1)});`);
          return lines.join("\n        ");
        }).join("\n        ")}
        // Título
        tl.fromTo(q("#title"), { opacity: 0 }, { opacity: 1, duration: 0.01 }, ${T_TITLE});
        tl.fromTo(q("#title .scrim"), { opacity: 0 }, { opacity: 1, duration: 0.9, ease: "power2.out" }, ${T_TITLE});
        tl.fromTo(q("#title .kicker"), { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.6, ease: "power3.out" }, ${r3(T_TITLE + 0.05)});
        tl.fromTo(q("#title").querySelectorAll(".tw"), { opacity: 0, y: 34, filter: "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.7, ease: "power3.out", stagger: 0.06 }, ${r3(T_TITLE + 0.15)});
        tl.fromTo(q("#title .rule"), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: "power3.inOut" }, ${r3(T_TITLE + 0.7)});
        tl.fromTo(q("#title .sub"), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, ${r3(T_TITLE + 0.95)});
        tl.to(q("#title .tblock"), { x: -140, opacity: 0, duration: 0.6, ease: "power4.in" }, ${T_TITLE_OUT});
        tl.to(q("#title .scrim"), { opacity: 0, duration: 0.6, ease: "power2.in" }, ${T_TITLE_OUT});
        tl.set(q("#title"), { opacity: 0 }, ${r3(T_TITLE_OUT + 0.62)});
        // Cierre
        tl.fromTo(q("#closing"), { opacity: 0 }, { opacity: 1, duration: 0.01 }, ${T_CLOSE});
        tl.fromTo(q("#closing").querySelectorAll(".cl"), { opacity: 0, y: 40, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.9, ease: "power3.out", stagger: 0.35 }, ${T_CLOSE});
        tl.fromTo(q("#closing .rule"), { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: "power3.inOut" }, ${r3(T_CLOSE + 0.8)});
        // Fundido a negro y créditos
        tl.fromTo(q("#black"), { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "power2.in" }, ${r3(T_BLACK - 0.6)});
        tl.set(q("#closing"), { opacity: 0 }, ${T_BLACK});
        tl.fromTo(q("#endcard .logo"), { opacity: 0, scale: 1.12, filter: "blur(6px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 1.2, ease: "power3.out" }, ${T_END});
        tl.fromTo(q("#endcard .rule"), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: "power3.inOut" }, ${r3(T_END + 0.4)});
        tl.fromTo(q("#endcard").querySelectorAll(".ref"), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", stagger: 0.1 }, ${r3(T_END + 0.5)});
        window.__timelines = window.__timelines || {};
        window.__timelines["overlay"] = tl;
      })();`;

  return `<template id="overlay-template">
  <div data-composition-id="overlay" data-width="1080" data-height="1920" data-duration="${D}">
    <div class="vignette"></div>
    <div id="topscrim"></div>
    <canvas id="grain" width="540" height="960"></canvas>
    <div id="brand">CHRONAX</div>
      ${chapters}
    <div id="ruler">
      <div id="ruler-body">
        ${nows}
        <div class="axis-wrap">
          <div class="r-axis"></div>
          ${ticks.join("\n          ")}
          ${marks}
          <div class="mk end" id="mk-1975" style="left:${xOf(1975)}px"></div>
          <div class="end-l" style="left:${xOf(1975)}px">1975</div>
        </div>
      </div>
    </div>
      ${notes}
    <div id="title">
      <div class="scrim"></div>
      <div class="tblock">
        <div class="kicker">Chronax · historiografía</div>
        <h1>${titleWords}</h1>
        <div class="rule"></div>
        <div class="sub">La construcción de una cronología arqueológica durante el siglo XX</div>
      </div>
    </div>
    <div id="closing">
      <div class="scrim"></div>
      <div class="cl">Las periodizaciones</div>
      <div class="cl">también tienen historia</div>
      <div class="rule"></div>
    </div>
    <div id="black"></div>
    <div id="endcard">
      <div class="logo">CHRONAX</div>
      <div class="rule"></div>
      <div class="ref k">Fuente principal</div>
      <div class="ref a">Jiménez Moreno, Wigberto</div>
      <div class="ref b">1975. Mesoamérica. <i>Enciclopedia de México</i>, tomo VIII.</div>
      <div class="ref c">Imágenes: Wikimedia Commons, Library of Congress, The Met.</div>
    </div>
    <style>
      /* Zona segura común a TikTok, Shorts y Reels: x 120-888 por encima de y 840. */
      [data-composition-id="overlay"] { position: relative; width: 1080px; height: 1920px; overflow: hidden; color: #f6f1e4; font-family: "Chronax Sans", sans-serif; }
      [data-composition-id="overlay"] .vignette { position: absolute; inset: 0; background: radial-gradient(ellipse 85% 70% at 50% 44%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%); }
      [data-composition-id="overlay"] #topscrim { position: absolute; left: 0; top: 0; width: 1080px; height: 505px; opacity: 0; background: linear-gradient(to bottom, rgba(7,7,9,0.82) 0px, rgba(7,7,9,0.88) 440px, rgba(7,7,9,0) 505px); }
      [data-composition-id="overlay"] #grain { position: absolute; inset: 0; width: 1080px; height: 1920px; opacity: 0.05; mix-blend-mode: overlay; }
      [data-composition-id="overlay"] #brand { position: absolute; top: 296px; left: 120px; font-family: "Chronax Serif", serif; font-weight: 600; font-size: 32px; letter-spacing: 0.32em; color: #c9a24a; opacity: 0; }
      [data-composition-id="overlay"] .chapter { position: absolute; top: 296px; left: 120px; width: 768px; font-family: "Chronax Mono", monospace; font-weight: 500; font-size: 26px; letter-spacing: 0.02em; text-transform: uppercase; color: #e2d4b3; white-space: nowrap; opacity: 0; }
      [data-composition-id="overlay"] #ruler { position: absolute; top: 338px; left: 120px; width: 768px; height: 92px; opacity: 0; }
      [data-composition-id="overlay"] #ruler-body { position: absolute; inset: 0; }
      [data-composition-id="overlay"] .now { position: absolute; top: 0; left: 0; font-family: "Chronax Sans", sans-serif; font-size: 28px; font-weight: 600; color: #e6c675; white-space: nowrap; opacity: 0; }
      [data-composition-id="overlay"] .now .pub { color: #7cc9b2; }
      [data-composition-id="overlay"] .axis-wrap { position: absolute; top: 52px; left: 34px; width: 720px; height: 34px; }
      [data-composition-id="overlay"] .r-axis { position: absolute; top: 0; left: 0; width: 720px; height: 2px; background: rgba(201,162,74,0.8); transform-origin: 0 50%; }
      [data-composition-id="overlay"] .tick { position: absolute; top: -5px; width: 2px; height: 12px; margin-left: -1px; background: rgba(226,212,179,0.6); }
      [data-composition-id="overlay"] .tick.major { height: 18px; top: -8px; background: rgba(226,212,179,0.85); }
      [data-composition-id="overlay"] .tick-l { position: absolute; top: 14px; transform: translateX(-50%); font-family: "Chronax Mono", monospace; font-size: 22px; color: #e2d4b3; }
      [data-composition-id="overlay"] .mk { position: absolute; top: -7px; width: 16px; height: 16px; margin-left: -8px; background: #e6c675; border-radius: 50%; box-shadow: 0 0 12px rgba(230,198,117,0.8); opacity: 0; }
      [data-composition-id="overlay"] .mk.u { background: #5fb39c; border-radius: 1px; width: 13px; height: 13px; margin-left: -6.5px; top: -5.5px; transform: rotate(45deg); box-shadow: 0 0 12px rgba(95,179,156,0.8); }
      [data-composition-id="overlay"] .mk.band { top: -5px; height: 12px; margin-left: 0; border-radius: 6px; background: rgba(230,198,117,0.55); box-shadow: none; transform-origin: 0 50%; }
      [data-composition-id="overlay"] .mk.end { background: #f6f1e4; width: 18px; height: 18px; margin-left: -9px; top: -8px; border-radius: 2px; box-shadow: 0 0 14px rgba(246,241,228,0.7); }
      [data-composition-id="overlay"] .end-l { position: absolute; top: 14px; transform: translateX(-50%); font-family: "Chronax Mono", monospace; font-weight: 600; font-size: 22px; color: #f6f1e4; }
      [data-composition-id="overlay"] .mk-link { position: absolute; top: 0; height: 2px; background: #5fb39c; transform-origin: 0 50%; opacity: 0; }
      [data-composition-id="overlay"] .note { position: absolute; top: 340px; left: 120px; width: 768px; padding: 16px 24px 18px; background: rgba(10,10,12,0.88); border-left: 5px solid #c9a24a; opacity: 0; }
      [data-composition-id="overlay"] .note.jade { border-left-color: #5fb39c; }
      [data-composition-id="overlay"] .note.terracotta { border-left-color: #c8694a; }
      [data-composition-id="overlay"] .note-l { font-family: "Chronax Mono", monospace; font-size: 24px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: #e6c675; margin-bottom: 8px; }
      [data-composition-id="overlay"] .note.jade .note-l { color: #7cc9b2; }
      [data-composition-id="overlay"] .note.terracotta .note-l { color: #e09a7e; }
      [data-composition-id="overlay"] .note-t { font-size: 30px; line-height: 1.3; font-weight: 500; color: #f6f1e4; }
      [data-composition-id="overlay"] #title { position: absolute; inset: 0; opacity: 0; }
      [data-composition-id="overlay"] #title .scrim, [data-composition-id="overlay"] #closing .scrim { position: absolute; left: 0; right: 0; top: 260px; height: 640px; background: radial-gradient(ellipse 70% 50% at 50% 50%, rgba(10,10,12,0.9) 0%, rgba(10,10,12,0.7) 50%, rgba(10,10,12,0) 100%); }
      [data-composition-id="overlay"] .tblock { position: absolute; top: 340px; left: 120px; width: 768px; text-align: center; }
      [data-composition-id="overlay"] .kicker { font-family: "Chronax Mono", monospace; font-size: 24px; letter-spacing: 0.24em; text-transform: uppercase; color: #c9a24a; margin-bottom: 26px; }
      [data-composition-id="overlay"] #title h1 { font-family: "Chronax Serif", serif; font-weight: 600; font-size: 76px; line-height: 1.04; letter-spacing: 0.01em; text-transform: uppercase; color: #f6f1e4; text-shadow: 0 4px 30px rgba(0,0,0,0.7); }
      [data-composition-id="overlay"] .tw { display: inline-block; }
      [data-composition-id="overlay"] .rule { width: 220px; height: 2px; background: #c9a24a; margin: 30px auto 26px; }
      [data-composition-id="overlay"] .sub { font-family: "Chronax Serif", serif; font-style: italic; font-size: 38px; line-height: 1.22; color: #e2d4b3; }
      [data-composition-id="overlay"] #closing { position: absolute; inset: 0; opacity: 0; }
      [data-composition-id="overlay"] #closing .cl { position: relative; top: 340px; margin-left: 120px; width: 768px; text-align: center; font-family: "Chronax Serif", serif; font-weight: 600; font-size: 60px; line-height: 1.12; text-transform: uppercase; color: #f6f1e4; text-shadow: 0 4px 30px rgba(0,0,0,0.8); }
      [data-composition-id="overlay"] #closing .rule { position: relative; top: 340px; margin: 30px 0 0 394px; }
      [data-composition-id="overlay"] #black { position: absolute; inset: 0; background: #0a0a0c; opacity: 0; }
      [data-composition-id="overlay"] #endcard { position: absolute; top: 360px; left: 120px; width: 768px; text-align: center; }
      [data-composition-id="overlay"] #endcard .logo { font-family: "Chronax Serif", serif; font-weight: 600; font-size: 84px; letter-spacing: 0.3em; padding-left: 0.3em; color: #c9a24a; opacity: 0; }
      [data-composition-id="overlay"] #endcard .rule { margin: 30px auto 44px; }
      [data-composition-id="overlay"] #endcard .ref { opacity: 0; }
      [data-composition-id="overlay"] #endcard .k { font-family: "Chronax Mono", monospace; font-size: 22px; letter-spacing: 0.18em; text-transform: uppercase; color: #c9a24a; margin-bottom: 16px; }
      [data-composition-id="overlay"] #endcard .a { font-family: "Chronax Serif", serif; font-weight: 600; font-size: 42px; color: #f6f1e4; }
      [data-composition-id="overlay"] #endcard .b { font-family: "Chronax Serif", serif; font-size: 36px; line-height: 1.3; color: #e2d4b3; margin-top: 6px; }
      [data-composition-id="overlay"] #endcard .c { font-size: 26px; line-height: 1.4; color: rgba(246,241,228,0.78); margin-top: 48px; text-wrap: balance; }
    </style>
    <script>${js}
    </script>
  </div>
</template>
`;
}

// ───────────────────────── Subtítulos ─────────────────────────
const NAMES = new Set([
  "manuel",
  "gamio",
  "herbert",
  "spinden",
  "george",
  "vaillant",
  "alfonso",
  "caso",
  "wigberto",
  "jiménez",
  "moreno",
  "ignacio",
  "bernal",
  "gordon",
  "ekholm",
  "robert",
  "wauchope",
  "michael",
  "d",
  "coe",
  "román",
  "piña",
  "chan",
]);
const TERMS = new Set(["preclásico", "clásico", "posclásico", "histórico", "arcaico", "formativo"]);
function isGold(word, prev) {
  const w = norm(word);
  if (NAMES.has(w)) return true;
  if (TERMS.has(w)) return true;
  if (/^\d{4}$/.test(w)) return true;
  if (w === "xx" || (w === "siglo" && prev && norm(prev) === "xx")) return true;
  return false;
}
function groups() {
  const LIM = 46;
  const out = [];
  const len = (ws) => ws.map((x) => x.text).join(" ").length;
  for (const s of TIMING.scenes) {
    const ws = s.words.map((w) => ({ ...w, gs: r3(s.start + w.start), ge: r3(s.start + w.end) }));
    // 1) frases: cortes en puntuación fuerte, comas tras frase larga y pausas reales
    const phrases = [];
    let cur = [];
    ws.forEach((w, i) => {
      const next = ws[i + 1];
      cur.push(w);
      const L = len(cur);
      const hard = /[.?:]$/.test(w.text) && !/^[A-ZÁÉÍÓÚ]\.$/.test(w.text);
      const soft = /[,;]$/.test(w.text) && L >= 24;
      const pause = next ? next.gs - w.ge >= 0.3 : true;
      if (!next || hard || soft || (pause && L >= 12)) {
        phrases.push(cur);
        cur = [];
      }
    });
    if (cur.length) phrases.push(cur);
    // 2) frases largas: n trozos de longitud pareja; no se termina un trozo en palabra átona
    const WEAK = new Set([
      "de",
      "la",
      "el",
      "los",
      "las",
      "del",
      "y",
      "e",
      "a",
      "en",
      "por",
      "para",
      "que",
      "una",
      "un",
      "su",
      "sus",
      "con",
      "te",
      "nos",
    ]);
    for (const ph of phrases) {
      const L = len(ph);
      let n = Math.ceil(L / LIM);
      let chunks;
      for (;;) {
        chunks = Array.from({ length: n }, () => []);
        let pos = 0;
        for (const w of ph) {
          const mid = pos + w.text.length / 2;
          chunks[Math.min(n - 1, Math.floor((mid / L) * n))].push(w);
          pos += w.text.length + 1;
        }
        chunks = chunks.filter((c) => c.length);
        for (let k = 0; k < chunks.length - 1; k++) {
          // varias átonas seguidas («resultado de la»): se pasan todas al trozo siguiente
          for (;;) {
            const last = chunks[k][chunks[k].length - 1];
            if (
              chunks[k].length > 1 &&
              WEAK.has(norm(last.text)) &&
              len([last, ...chunks[k + 1]]) <= LIM
            ) {
              chunks[k].pop();
              chunks[k + 1].unshift(last);
            } else break;
          }
        }
        if (chunks.every((c) => len(c) <= LIM + 4) || n > 6) break;
        n++;
      }
      out.push(...chunks);
    }
  }
  // tiempos de grupo
  return out.map((g, i) => {
    const a = r3(Math.max(0.15, g[0].gs - 0.08));
    const nextA = out[i + 1] ? out[i + 1][0].gs - 0.08 : D;
    const b = r3(Math.min(g[g.length - 1].ge + 0.45, nextA - 0.03));
    return { words: g, a, b };
  });
}
const G = groups();

function captionsHTML() {
  const html = G.map((g, i) => {
    const spans = g.words
      .map(
        (w, j) =>
          `<span class="w${isGold(w.text, g.words[j + 1]?.text) ? " g" : ""}" id="c${i}w${j}">${esc(w.text)}</span>`,
      )
      .join(" ");
    return `<div class="cg" id="cg${i}"><div class="ct">${spans}</div></div>`;
  }).join("\n    ");
  const js = `
      (function () {
        var tl = gsap.timeline({ paused: true });
        var root = document.querySelector('[data-composition-id="captions"]');
        var q = function (s) { return root.querySelector(s); };
        tl.set({}, {}, ${D});
        var G = ${JSON.stringify(G.map((g) => ({ a: g.a, b: g.b, w: g.words.map((w) => w.gs) })))};
        G.forEach(function (g, i) {
          var el = q("#cg" + i);
          tl.fromTo(el, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.16, ease: "power2.out" }, g.a);
          g.w.forEach(function (t, j) {
            tl.fromTo(q("#c" + i + "w" + j), { opacity: 0.64 }, { opacity: 1, duration: 0.12, ease: "none" }, Math.max(g.a, t - 0.04));
          });
          tl.to(el, { opacity: 0, duration: 0.12, ease: "power2.in" }, g.b - 0.12);
          tl.set(el, { opacity: 0, visibility: "hidden" }, g.b);
        });
        window.__timelines = window.__timelines || {};
        window.__timelines["captions"] = tl;
      })();`;
  return `<template id="captions-template">
  <div data-composition-id="captions" data-width="1080" data-height="1920" data-duration="${D}">
    ${html}
    <style>
      [data-composition-id="captions"] { position: relative; width: 1080px; height: 1920px; overflow: visible; }
      [data-composition-id="captions"] .cg { position: absolute; left: 120px; width: 660px; bottom: 690px; text-align: center; text-wrap: balance; opacity: 0; }
      [data-composition-id="captions"] .ct { display: inline; font-family: "Chronax Sans", sans-serif; font-weight: 600; font-size: 46px; line-height: 1.22; color: #f6f1e4; text-shadow: 0 2px 4px rgba(0,0,0,0.9), 0 0 24px rgba(0,0,0,0.85); }
      [data-composition-id="captions"] .w { display: inline-block; }
      [data-composition-id="captions"] .w.g { color: #e6c675; }
    </style>
    <script>${js}
    </script>
  </div>
</template>
`;
}

function srt() {
  const ts = (t) => {
    const ms = Math.round(t * 1000);
    const h = Math.floor(ms / 3600000),
      m = Math.floor((ms % 3600000) / 60000),
      s = Math.floor((ms % 60000) / 1000),
      x = ms % 1000;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(x).padStart(3, "0")}`;
  };
  // Dos líneas equilibradas cuando el bloque pasa de 32 caracteres.
  const lines = (ws) => {
    const t = ws.map((w) => w.text).join(" ");
    if (t.length <= 32 || ws.length < 2) return t;
    let best = 1,
      diff = Infinity;
    for (let k = 1; k < ws.length; k++) {
      const d = Math.abs(
        ws
          .slice(0, k)
          .map((w) => w.text)
          .join(" ").length -
          ws
            .slice(k)
            .map((w) => w.text)
            .join(" ").length,
      );
      if (d < diff) {
        diff = d;
        best = k;
      }
    }
    return (
      ws
        .slice(0, best)
        .map((w) => w.text)
        .join(" ") +
      "\n" +
      ws
        .slice(best)
        .map((w) => w.text)
        .join(" ")
    );
  };
  return G.map((g, i) => `${i + 1}\n${ts(g.a)} --> ${ts(g.b)}\n${lines(g.words)}\n`).join("\n");
}

function indexHTML() {
  return `<!doctype html>
<html lang="es" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <title>¿Cómo surgieron los periodos de Mesoamérica? · Chronax</title>
    <link rel="stylesheet" href="assets/fonts/fonts.css" />
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #0a0a0c; }
      #root { position: relative; width: 1080px; height: 1920px; background: #0a0a0c; }
      #world { position: absolute; inset: 0; width: 1080px; height: 1920px; display: block; z-index: 1; }
      .layer { position: absolute; inset: 0; width: 1080px; height: 1920px; pointer-events: none; }
      #overlay-comp { z-index: 2; }
      #captions-comp { z-index: 3; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-width="1080" data-height="1920">
      <canvas id="world" class="clip" width="1080" height="1920" data-start="0" data-duration="${D}" data-track-index="1"></canvas>
      <div id="overlay-comp" class="layer" data-composition-id="overlay" data-composition-src="compositions/overlay.html" data-start="0" data-duration="${D}" data-track-index="2"></div>
      <div id="captions-comp" class="layer" data-track-kind="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${D}" data-track-index="3"></div>
      <audio id="mix" src="assets/audio/mix.m4a" data-start="0" data-duration="${D}" data-track-index="4" data-volume="1"></audio>
    </div>
    <script src="assets/vendor/three.umd.js"></script>
    <script src="assets/world/world.bundle.js"></script>
    <script>
      // Mundo 3D: se construye una vez (buildReady) y cada fotograma se dibuja desde el tiempo.
      (function () {
        window.__hf = window.__hf || {};
        window.__hf.buildReady = window.__hf.buildReady || {};
        var world = null;
        var canvas = document.getElementById("world");
        var fams = ["Chronax Serif", "Chronax Sans", "Chronax Mono"];
        var loads = [];
        fams.forEach(function (f) {
          ["400", "500", "600"].forEach(function (w) {
            loads.push(document.fonts.load(w + " 40px '" + f + "'", "ÁÉÍÓÚáéíóúñ¿¹⁴"));
          });
        });
        loads.push(document.fonts.load("italic 500 40px 'Chronax Serif'", "abc"));
        var ready = Promise.all(loads).then(function () {
          return ChronaxWorld.start(canvas, "assets/");
        }).then(function (w) {
          world = w;
          w.render(0);
          var gl = w.renderer.getContext();
          var px = new Uint8Array(4);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        });
        window.__hf.buildReady["world"] = ready;
        window.addEventListener("hf-seek", function (e) {
          if (world) world.render(e.detail.time);
        });
      })();
      window.__timelines = window.__timelines || {};
      var tl = gsap.timeline({ paused: true });
      tl.set({}, {}, ${D});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
}

fs.mkdirSync(path.join(ROOT, "compositions"), { recursive: true });
fs.mkdirSync(path.join(ROOT, "deliverables"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "compositions/overlay.html"), overlayHTML());
fs.writeFileSync(path.join(ROOT, "compositions/captions.html"), captionsHTML());
fs.writeFileSync(path.join(ROOT, "index.html"), indexHTML());
fs.writeFileSync(path.join(ROOT, "deliverables/subtitulos.srt"), srt());
fs.writeFileSync(
  path.join(ROOT, "src/generated/cues.json"),
  JSON.stringify(
    {
      total: D,
      title: T_TITLE,
      titleOut: T_TITLE_OUT,
      close: T_CLOSE,
      black: T_BLACK,
      end: T_END,
      pero: W("s11", "pero"),
      durante: W("s01", "Durante"),
      notes: NOTES.map((n) => n.a),
      scenes: TIMING.scenes.map((s) => ({
        id: s.id,
        start: s.start,
        dur: s.dur,
        vo: s.vo,
        voDur: s.voDur,
        gaps: s.gaps,
      })),
    },
    null,
    1,
  ),
);
console.log(`ok · ${G.length} grupos de subtítulos · duración ${D} s`);
