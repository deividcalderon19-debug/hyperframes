import { X, F, K } from "./layout.js";
import {
  cue,
  win,
  photo,
  doc,
  header,
  headerIn,
  columnBlocks,
  riseIn,
  slab,
  pulse,
  prog,
  ease,
  lerp,
} from "./common.js";

// Escena 4: los cuatro horizontes de Caso (1942) y su esquema de siete (1952, publ. 1953).
// La reorganización pasa por una losa única: no se insinúan equivalencias que el texto no da.
export default function s04(ctx) {
  const { scene, T } = ctx;
  const ax = X.caso42;
  const bx = X.caso52;
  const docMR = doc(ctx, "doc_946", { x: ax - 4.2, y: 1.7, z: 1.6, w: 2.8, h: 2.1, ry: 0.25 });
  const caso = photo(ctx, "caso", {
    x: ax - 4.6,
    y: 4.5,
    z: -1.0,
    w: 1.9,
    h: 2.5,
    caption: "Alfonso Caso, 1946",
  });
  const ma = photo(ctx, "monte_alban", {
    x: ax,
    y: 2.6,
    z: -2.4,
    w: 4.4,
    h: 2.6,
    caption: "Monte Albán, Oaxaca",
  });

  const A = columnBlocks(scene, "caso42", { x: ax, base: 0.3, w: 5.0, h: 0.9, gap: 0.1 });
  const aHead = header(scene, "caso42", { x: ax, y: 5.1, w: 5.2 });
  const B = columnBlocks(scene, "caso52", { x: bx, base: 0.3, w: 5.0, h: 0.68, gap: 0.07 });
  const bHead = header(scene, "caso52", { x: bx, y: 6.2, w: 5.4 });
  const sl = slab(scene, { w: 5.0, h: 3.9, d: 1 });

  const t42 = cue(T, "1942");
  const tCaso = cue(T, "Alfonso");
  const tCuatro = cue(T, "cuatro");
  const tDec = cue(T, "década");
  const tSiete = cue(T, "siete");
  const topA = 0.3 + 4 * 1.0 - 0.1;
  const topB = 0.3 + 7 * 0.75 - 0.07;

  const cam = [
    K(1.0, F(ctx, ax - 2.2, 3.3, 6.6, { yaw: -0.1, pitch: 0.04 })),
    K(tCuatro + 0.4, F(ctx, ax - 0.9, 3.0, 6.4, { yaw: -0.02, pitch: 0.05 }), ease.inOutSine),
    K(tDec, F(ctx, ax - 0.3, 3.0, 6.6, { yaw: 0.03, pitch: 0.05 }), ease.inOutSine),
    K(tSiete - 0.6, F(ctx, bx - 0.2, 3.3, 7.6, { yaw: 0.05, pitch: 0.05 }), ease.inOut),
    K(tSiete + 1.6, F(ctx, bx, 3.4, 7.4, { yaw: 0.04, pitch: 0.06 }), ease.inOutSine),
    K(T.dur - 0.5, F(ctx, (ax + bx) / 2, 3.5, 10.6, { yaw: 0.0, pitch: 0.06 }), ease.inOut),
  ];

  function update(lt) {
    docMR.userData.setOpacity(win(lt, -0.4, T.dur + 0.9, 0.6));
    docMR.userData.open(ease.outCubic(prog(lt, t42 - 0.2, 1.1)));
    caso.userData.setOpacity(win(lt, tCaso - 0.5, T.dur + 0.9, 0.8));
    // Monte Albán ocupa el sitio de la columna y se retira cuando suben los cuatro bloques
    ma.userData.setOpacity(win(lt, -0.2, tCuatro + 0.5, 0.9, 0.8));
    A.forEach((b, i) => {
      riseIn(b, lt, tCuatro - 0.1 + i * 0.2, 0.7);
      // 1942 se queda como registro y se atenúa cuando llega el esquema nuevo
      const dim = 1 - 0.45 * ease.inOutQuad(prog(lt, tDec, 1.0));
      if (lt > tCuatro + 1.2) b.userData.setOpacity(dim);
    });
    headerIn(aHead, lt, tCaso - 0.2);

    // Losa: copia fundida de 1942 que viaja, crece y se corta en siete.
    const kM = ease.inOut(prog(lt, tDec - 0.1, 0.8));
    const kT = ease.inOut(prog(lt, tDec + 0.7, 1.4));
    const kG = ease.inOut(prog(lt, tDec + 1.6, 1.2));
    const cut = prog(lt, tSiete - 0.15, 0.25);
    const h = lerp(topA - 0.3, topB - 0.3, kG);
    sl.scale.set(1, h / 3.9, 1);
    sl.position.set(lerp(ax, bx, kT), 0.3 + h / 2, 0.15 + 0.9 * Math.sin(kT * Math.PI));
    sl.userData.setOpacity(kM * (1 - cut) * 0.95);
    sl.userData.setGlow(0.5 * kM * (1 - kT) + 0.4 * kG);
    B.forEach((b, i) => {
      riseIn(b, lt, tSiete - 0.15 + i * 0.07, 0.55, -0.05);
      b.userData.setGlow(0.7 * pulse(lt, tSiete + i * 0.07, 1.2));
    });
    headerIn(bHead, lt, tSiete - 0.2);
    return null;
  }
  return { cam, update };
}
