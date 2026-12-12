import * as THREE from "three";
import { X, F, K } from "./layout.js";
import {
  cue,
  win,
  card,
  doc,
  header,
  headerIn,
  columnBlocks,
  riseIn,
  text,
  link,
  pulse,
  prog,
  ease,
  C,
  CSS,
  SCHEMES,
} from "./common.js";

// Escena 6: los nueve horizontes de Bernal (1950) y sus correspondencias con el esquema
// de Caso tal como las anota Jiménez Moreno (col. 948). El Interregno no tiene equivalente.
export default function s06(ctx) {
  const { scene, T } = ctx;
  const x0 = X.bernal;
  const gx = X.casoGhost;
  const ficha = card(
    ctx,
    [
      { t: "Bernal, Ignacio", font: "sans", size: 0.1, weight: 600, y: 0.14 },
      { t: "Compendio de Arte Mesoamericano", size: 0.135, italic: true, y: 0.36 },
      { t: "México, 1950", font: "mono", size: 0.095, y: 0.6 },
      {
        t: "Ficha bibliográfica (no se halló retrato de uso libre)",
        font: "mono",
        size: 0.062,
        y: 0.86,
        color: "#6b5a40",
      },
    ],
    { x: x0 - 4.5, y: 4.2, z: 1.0, w: 2.7, h: 1.6, ry: 0.22 },
  );

  const d948 = doc(ctx, "doc_948", { x: x0 - 4.5, y: 1.55, z: 1.6, w: 2.3, h: 2.46, ry: 0.26 });
  const B = columnBlocks(scene, "bernal", { x: x0, base: 0.3, w: 5.0, h: 0.6, gap: 0.065 });
  const head = header(scene, "bernal", { x: x0, y: 7.0, w: 5.4 });
  const G = columnBlocks(scene, "caso52", {
    x: gx,
    base: 0.3,
    w: 2.7,
    h: 0.79,
    gap: 0.065,
    serif: true,
  });
  const gHead = header(scene, "caso52", {
    x: gx,
    y: 7.0,
    w: 3.0,
    who: "Caso",
    year: "1952 · publ. 1953",
    scope: "",
  });
  const links = SCHEMES.bernal.blocks.map((b) => (b.eq == null ? null : link(scene, C.gold, 0.03)));
  const none = text(
    scene,
    [
      {
        t: "sin equivalente en Caso",
        font: "mono",
        size: 0.62,
        color: CSS.terracotta,
        weight: 500,
      },
    ],
    { x: (x0 + gx) / 2 + 0.25, y: B[6].userData.home.y, z: 0.62, w: 2.3, h: 0.24 },
  );
  const nota = text(
    scene,
    [
      {
        t: "Ambas etapas corresponderían al «Clásico» de Caso",
        font: "serif",
        size: 0.42,
        color: CSS.ivory,
        weight: 500,
      },
      {
        t: "Jiménez Moreno las llamó «protoclásico» y «pleniclásico» en 1958",
        font: "mono",
        size: 0.24,
        color: CSS.parchment,
        weight: 500,
        lead: 1.6,
      },
    ],
    { x: (x0 + gx) / 2 - 0.3, y: 0.36, z: 2.1, w: 6.8, h: 0.62 },
  );
  nota.rotation.x = -0.55;

  const tIgn = cue(T, "Ignacio");
  const tComp = cue(T, "Compendio");
  const tNueve = cue(T, "nueve");
  const tPrim = cue(T, "primeros");
  const tFinal = cue(T, "final");
  const tEq = tFinal + 1.0;

  const cam = [
    K(1.0, F(ctx, x0 - 2.0, 3.9, 7.6, { yaw: -0.1, pitch: 0.04 })),
    K(tNueve - 0.3, F(ctx, x0 - 1.0, 3.7, 7.6, { yaw: -0.03, pitch: 0.05 }), ease.inOutSine),
    K(tEq - 0.2, F(ctx, x0 - 0.2, 3.7, 7.7, { yaw: 0.03, pitch: 0.05 }), ease.inOutSine),
    K(tEq + 1.4, F(ctx, (x0 + gx) / 2 - 0.2, 3.4, 8.9, { yaw: 0.05, pitch: 0.1 }), ease.inOut),
    K(T.dur - 0.4, F(ctx, (x0 + gx) / 2, 3.4, 8.6, { yaw: 0.08, pitch: 0.1 }), ease.inOutSine),
  ];

  function update(lt) {
    ficha.userData.setOpacity(win(lt, tIgn - 0.5, T.dur + 0.9, 0.7));
    ficha.rotation.x = -0.12 * pulse(lt, tComp - 0.2, 0.9);
    headerIn(head, lt, tIgn - 0.2);
    d948.userData.setOpacity(win(lt, tComp - 0.6, T.dur + 0.9, 0.5));
    d948.userData.open(ease.outCubic(prog(lt, tComp - 0.4, 1.0)));
    B.forEach((b, i) => {
      riseIn(b, lt, tNueve - 0.2 + i * 0.1, 0.55, -0.3);
      let g = 0;
      if (i === 0) g = pulse(lt, tPrim - 0.1, 1.4);
      if (i === 8) g = pulse(lt, tFinal - 0.15, 1.4);
      const cl = i === 4 || i === 5 ? ease.inOut(prog(lt, tEq, 0.6)) : 0;
      b.userData.setGlow(Math.max(g * 0.8, cl * 0.75));
      if (lt > tEq && !(i === 4 || i === 5))
        b.userData.setOpacity(1 - 0.3 * ease.inOut(prog(lt, tEq, 0.6)));
    });
    const gone = 1 - ease.inOutQuad(prog(lt, T.dur - 0.1, 1.0));
    G.forEach((b, i) => {
      const k = riseIn(b, lt, tEq + 0.2 + i * 0.06, 0.5, -0.15);
      const cl = i === 4 ? ease.inOut(prog(lt, tEq + 0.8, 0.6)) : 0;
      b.userData.setGlow(cl * 0.75);
      const dimG = i !== 4 ? 1 - 0.3 * ease.inOut(prog(lt, tEq + 0.8, 0.6)) : 1;
      b.userData.setOpacity(k * dimG * gone);
    });
    headerIn(gHead, lt, tEq + 0.1);
    if (gone < 1) gHead.userData.setOpacity(gone);
    SCHEMES.bernal.blocks.forEach((bb, i) => {
      const l = links[i];
      if (!l) return;
      const a = B[i].userData.home;
      const b = G[bb.eq].userData.home;
      const k = ease.outCubic(prog(lt, tEq + 0.7 + i * 0.05, 0.6));
      l.userData.set(
        new THREE.Vector3(a.x + 2.5, a.y, 0.56),
        new THREE.Vector3(b.x - 1.35, b.y, 0.56),
        k,
      );
      const strong = i === 4 || i === 5;
      l.userData.setOpacity(k * (strong ? 1 : 0.45) * gone);
    });
    none.userData.setOpacity(ease.outCubic(prog(lt, tEq + 1.2, 0.6)) * gone);
    nota.userData.setOpacity(ease.outCubic(prog(lt, tEq + 1.0, 0.7)) * gone);
    return null;
  }
  return { cam, update };
}
