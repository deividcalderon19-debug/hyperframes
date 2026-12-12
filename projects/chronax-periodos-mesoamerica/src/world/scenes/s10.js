import * as THREE from "three";
import { X, F, K } from "./layout.js";
import {
  cue,
  win,
  photo,
  card,
  doc,
  header,
  headerIn,
  columnBlocks,
  riseIn,
  slab,
  link,
  text,
  prog,
  ease,
  lerp,
  pulse,
  makeBlock,
  makeText,
  C,
  CSS,
} from "./common.js";
import { splitColumn, updateGroup } from "./split.js";

// Escena 10: Piña Chan y sus propuestas sucesivas, cada una en su columna:
// 1955/1958 (Preclásico en tres periodos), 1960 (cuatro horizontes), 1962 (tres horizontes
// con periodos), 1967 (Primitivo, Formativo y Evolutivo: 4 + 3 + 7 = 14 periodos).
export default function s10(ctx) {
  const { scene, T } = ctx;
  const ax = X.pina55,
    bx = X.pina60,
    cx = X.pina62,
    dx = X.pina67;

  const sign = photo(ctx, "pina_sign", {
    x: ax - 3.9,
    y: 4.4,
    z: -1.0,
    w: 2.6,
    h: 2.0,
    caption: "Museo «Dr. Román Piña Chan»",
  });
  const teot = photo(ctx, "teotenango", {
    x: ax + 0.6,
    y: 5.6,
    z: -4.6,
    w: 2.7,
    h: 1.7,
    caption: "Teotenango, Estado de México",
  });

  const A = splitColumn(
    scene,
    [{ t: "Horizonte Preclásico", parts: ["inferior", "medio", "superior"], h: 2.4 }],
    { x: ax, w: 4.4, accentOf: () => C.terracotta },
  );
  const aHead = header(scene, "pina55", {
    x: ax,
    y: A.top + 0.8,
    w: 4.8,
    scope: "Preclásico (1955) y Tlatilco (1958)",
  });

  const Bb = columnBlocks(scene, "pina60", { x: bx, base: 0.3, w: 4.6, h: 0.85, gap: 0.09 });
  const bHead = header(scene, "pina60", {
    x: bx,
    y: 0.3 + 4 * 0.94 + 0.7,
    w: 4.8,
    scope: "Mesoamérica",
  });
  const bCard = card(
    ctx,
    [
      { t: "Piña Chan, Román", font: "sans", size: 0.1, weight: 600, y: 0.15 },
      { t: "Mesoamérica", size: 0.16, italic: true, y: 0.4 },
      { t: "1960 · seis regiones, cuatro horizontes", font: "mono", size: 0.085, y: 0.66 },
    ],
    { x: bx - 4.0, y: 1.5, z: 1.4, w: 2.5, h: 1.4, ry: 0.22 },
  );

  const Cc = splitColumn(
    scene,
    [
      { t: "Primitivo", parts: ["Pre-agrícola", "Agricultura incipiente"], h: 1.5 },
      { t: "Formativo", parts: ["Rural", "Urbano"], h: 1.5 },
      { t: "De Desarrollo Regional", parts: ["teocrático", "militarista"], h: 1.5 },
    ],
    { x: cx, w: 4.6 },
  );
  const cHead = header(scene, "pina62", {
    x: cx,
    y: Cc.top + 0.8,
    w: 4.8,
    scope: "Cultural Development in Central Mesoamerica",
  });

  // 1967: horizontes con escalas numeradas de periodos (el texto no los nombra).
  const D = [
    { t: "Primitivo", n: 4 },
    { t: "Formativo", n: 3 },
    { t: "Evolutivo", n: 7 },
  ];
  const ph = 0.46;
  let yy = 0.3;
  let counter = 0;
  const DB = D.map((d, i) => {
    const H = d.n * ph;
    const b = makeBlock({
      w: 4.8,
      h: H,
      d: 1,
      text: d.t,
      sub: `${d.n} periodos`,
      accent: [C.terracotta, C.gold, C.jade][i],
    });
    b.position.set(dx, yy + H / 2, 0);
    b.userData.home = b.position.clone();
    b.userData.setOpacity(0);
    scene.add(b);
    const marks = [];
    for (let j = 0; j < d.n; j++) {
      counter++;
      const y = yy + ph / 2 + j * ph;
      const num = makeText({
        lines: [{ t: String(counter), font: "mono", size: 0.7, weight: 600, color: CSS.goldHi }],
        w: 0.5,
        h: 0.3,
      });
      num.position.set(dx + 2.05, y, 0.56);
      num.userData.setOpacity(0);
      scene.add(num);
      let groove = null;
      if (j > 0) {
        groove = link(scene, C.goldHi, 0.018);
        groove.userData.y = yy + j * ph;
      }
      marks.push({ num, groove, idx: counter });
    }
    yy += H + 0.1;
    return { b, marks };
  });
  const dTop = yy - 0.1;
  const dHead = header(scene, "pina67", {
    x: dx,
    y: dTop + 0.8,
    w: 5.0,
    scope: "Una visión del México prehispánico",
  });
  const dCard = card(
    ctx,
    [
      { t: "Piña Chan, Román", font: "sans", size: 0.1, weight: 600, y: 0.15 },
      { t: "Una visión del México prehispánico", size: 0.13, italic: true, y: 0.38 },
      { t: "1967 · tres horizontes, catorce periodos", font: "mono", size: 0.082, y: 0.7 },
    ],
    { x: dx + 4.25, y: 4.5, z: 1.0, w: 2.6, h: 1.45, ry: -0.22 },
  );
  const d953 = doc(ctx, "doc_953", { x: dx + 4.3, y: 1.7, z: 1.5, w: 2.6, h: 1.77, ry: -0.26 });
  const sp = text(
    scene,
    [
      {
        t: "Después adoptaría el esquema evolutivo de",
        font: "sans",
        size: 0.3,
        weight: 500,
        color: CSS.parchment,
      },
      {
        t: "Sanders y Price, Mesoamerica (1968)",
        font: "serif",
        size: 0.36,
        weight: 600,
        color: CSS.ivory,
        lead: 1.4,
      },
    ],
    { x: dx, y: dTop + 1.95, z: 0.55, w: 5.2, h: 0.8 },
  );

  const sl1 = slab(scene, { w: 4.6, h: 3.8 });
  const sl2 = slab(scene, { w: 4.6, h: 3.8 });

  const tR = cue(T, "Román");
  const t60 = cue(T, "1960");
  const tPre = cue(T, "Preclásico");
  const tCl = cue(T, "Clásico");
  const tPos = cue(T, "Posclásico");
  const tHis = cue(T, "Histórico");
  const t67 = cue(T, "1967");
  const tTres = cue(T, "tres");
  const tSub = cue(T, "subdivididos");
  const tCat = cue(T, "catorce");
  const t62 = tHis + 0.5;

  const cam = [
    K(1.0, F(ctx, ax - 1.6, 3.4, 6.6, { yaw: -0.1, pitch: 0.05 })),
    K(t60 - 0.3, F(ctx, ax - 0.4, 3.2, 6.4, { yaw: 0.0, pitch: 0.05 }), ease.inOutSine),
    K(tPre - 0.3, F(ctx, bx - 1.0, 2.9, 6.4, { yaw: -0.02, pitch: 0.05 }), ease.inOut),
    K(tHis + 0.3, F(ctx, bx - 0.3, 2.9, 6.3, { yaw: 0.03, pitch: 0.05 }), ease.inOutSine),
    K(t62 + 1.5, F(ctx, cx - 0.1, 3.0, 6.6, { yaw: 0.02, pitch: 0.05 }), ease.inOut),
    K(t67 + 0.3, F(ctx, cx + 0.3, 4.1, 8.2, { yaw: 0.05, pitch: 0.05 }), ease.inOutSine),
    K(tTres - 0.2, F(ctx, dx + 0.7, 4.2, 8.4, { yaw: 0.0, pitch: 0.05 }), ease.inOut),
    K(tCat + 0.6, F(ctx, dx + 0.5, 4.25, 8.35, { yaw: 0.04, pitch: 0.05 }), ease.inOutSine),
    K(T.dur - 0.2, F(ctx, (bx + dx) / 2 + 2.2, 3.8, 12.0, { yaw: 0.62, pitch: 0.14 }), ease.inOut),
  ];

  function update(lt) {
    sign.userData.setOpacity(win(lt, tR - 0.5, T.dur + 0.9, 0.8));
    teot.userData.setOpacity(win(lt, 0.0, tPre - 0.4, 1.0, 0.8));
    // Cuando la cámara pasa al esquema de 1960, la columna de 1955-1958 queda atenuada detrás
    // de la ficha de «Mesoamérica».
    const dimA = 1 - 0.65 * ease.inOut(prog(lt, t60 - 0.2, 0.8));
    aHead.userData.setOpacity(headerIn(aHead, lt, -0.2) * dimA);
    A.groups.forEach((g) =>
      updateGroup(g, ease.outCubic(prog(lt, 0.2, 0.7)), ease.inOut(prog(lt, 1.5, 0.9)), 0, 0, dimA),
    );

    headerIn(bHead, lt, t60);
    bCard.userData.setOpacity(win(lt, t60 - 0.3, T.dur + 0.9, 0.7));
    [tPre, tCl, tPos, tHis].forEach((at, i) => {
      riseIn(Bb[i], lt, at - 0.2, 0.6, -0.3);
      Bb[i].userData.setGlow(0.6 * pulse(lt, at, 1.0));
    });

    // 1960 → 1962 → 1967: la columna se funde en una losa que viaja y se vuelve a cortar.
    const k1 = ease.inOut(prog(lt, t62 - 0.1, 1.0));
    sl1.position.set(lerp(bx, cx, k1), 0.3 + 1.9, 0.2 + 0.8 * Math.sin(k1 * Math.PI));
    sl1.scale.set(1, 1, 1);
    sl1.userData.setOpacity(win(lt, t62 - 0.25, t62 + 1.1, 0.25, 0.25) * 0.95);
    sl1.userData.setGlow(0.4);
    const kC = ease.outCubic(prog(lt, t62 + 0.8, 0.5));
    Cc.groups.forEach((g, i) => updateGroup(g, kC, ease.inOut(prog(lt, t62 + 1.0 + i * 0.1, 0.6))));
    headerIn(cHead, lt, t62 + 0.7);

    const k2 = ease.inOut(prog(lt, t67 + 0.2, 1.3));
    const g2 = ease.inOut(prog(lt, t67 + 1.0, 1.0));
    const h2 = lerp(3.8, dTop - 0.3, g2);
    sl2.scale.set(1, h2 / 3.8, 1);
    sl2.position.set(lerp(cx, dx, k2), 0.3 + h2 / 2, 0.2 + 0.8 * Math.sin(k2 * Math.PI));
    sl2.userData.setOpacity(win(lt, t67 + 0.05, tTres + 0.1, 0.25, 0.3) * 0.95);
    sl2.userData.setGlow(0.4);
    dCard.userData.setOpacity(win(lt, t67 - 0.2, T.dur + 0.9, 0.7));
    d953.userData.setOpacity(win(lt, t67 + 0.3, T.dur + 0.9, 0.5));
    d953.userData.open(ease.outCubic(prog(lt, t67 + 0.5, 1.0)));
    headerIn(dHead, lt, t67 + 0.4);
    DB.forEach((d, i) => {
      riseIn(d.b, lt, tTres - 0.1 + i * 0.16, 0.5, -0.1);
      d.b.userData.setGlow(0.55 * pulse(lt, tCat - 0.1, 1.3));
      d.marks.forEach((m) => {
        const k = ease.outCubic(prog(lt, tSub - 0.1 + (m.idx - 1) * 0.06, 0.35));
        m.num.userData.setOpacity(k);
        if (m.groove) {
          m.groove.userData.set(
            new THREE.Vector3(dx + 0.9, m.groove.userData.y, 0.56),
            new THREE.Vector3(dx + 2.38, m.groove.userData.y, 0.56),
            k,
          );
          m.groove.userData.setOpacity(k * 0.8);
        }
      });
    });
    sp.userData.setOpacity(win(lt, tCat + 0.7, T.dur + 0.9, 0.7, 1.0));
    return null;
  }
  return { cam, update };
}
