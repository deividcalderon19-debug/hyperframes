import * as THREE from "three";
import { X, F, K } from "./layout.js";
import {
  cue,
  win,
  photo,
  header,
  headerIn,
  columnBlocks,
  riseIn,
  text,
  prog,
  ease,
  mulberry32,
  makeBlock,
  C,
  CSS,
} from "./common.js";
import { earthTexture, makeSherd } from "../props.js";

// Escena 2: corte estratigráfico con la secuencia de Gamio (numerada de lo más reciente
// a lo más antiguo, como en el texto) y, aparte, los tres horizontes de Spinden.
export default function s02(ctx) {
  const { scene, T } = ctx;
  const gx = X.gamio;
  const sx = X.spinden;

  // Monolito de tierra con tres estratos.
  const L = [
    {
      num: "III",
      t: "Tipo de los Cerros",
      y0: 0,
      h: 1.5,
      base: "#4a3626",
      speck: "150,120,90",
      sherd: [0x6e4b33, 0x8b6446],
    },
    {
      num: "II",
      t: "Tipo de Teotihuacán",
      y0: 1.5,
      h: 1.4,
      base: "#6a4a31",
      speck: "190,150,110",
      sherd: [0xc27a44, 0xa8693c],
    },
    {
      num: "I",
      t: "Tipo Azteca o Tipo del Valle",
      y0: 2.9,
      h: 1.25,
      base: "#5a4636",
      speck: "210,180,140",
      sherd: [0xd49a5c, 0x2b2420],
    },
  ];
  const W = 3.4,
    D = 2.4;
  const mx = gx - 1.0;
  const strata = L.map((l, i) => {
    const tex = earthTexture(31 + i, l.base, l.speck);
    const side = new THREE.MeshStandardMaterial({
      color: new THREE.Color(l.base).multiplyScalar(0.7),
      roughness: 1,
      transparent: true,
    });
    const front = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, transparent: true });
    const top = new THREE.MeshStandardMaterial({
      color: new THREE.Color(l.base).multiplyScalar(0.85),
      roughness: 1,
      transparent: true,
    });
    const m = new THREE.Mesh(new THREE.BoxGeometry(W, l.h, D), [
      side,
      side,
      top,
      side,
      front,
      side,
    ]);
    m.position.set(mx, l.y0 + l.h / 2, 0);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    const R = mulberry32(70 + i);
    const sherds = [];
    for (let k = 0; k < 5; k++) {
      const s = makeSherd(200 + i * 10 + k, l.sherd[k % 2], 0.42);
      s.position.set(
        mx - W / 2 + 0.4 + R() * (W - 0.8),
        l.y0 + 0.25 + R() * (l.h - 0.5),
        D / 2 - 0.05,
      );
      scene.add(s);
      sherds.push(s);
    }
    const tag = makeBlock({
      w: 3.3,
      h: 0.62,
      d: 0.3,
      text: l.t,
      num: l.num,
      accent: [C.terracotta, C.gold, C.jade][i],
    });
    tag.position.set(mx + W / 2 + 1.55, l.y0 + l.h / 2, 0.9);
    tag.userData.home = tag.position.clone();
    tag.userData.setOpacity(0);
    scene.add(tag);
    return { m, mats: [side, front, top], sherds, tag };
  });
  const gHead = header(scene, "gamio", { x: gx + 0.6, y: 5.25, w: 5.4 });
  const arrows = [
    text(
      scene,
      [{ t: "↑ más reciente", font: "mono", size: 0.62, color: CSS.parchment, weight: 500 }],
      { x: mx - W / 2 - 1.2, y: 3.95, z: 1.25, w: 2.6, h: 0.34 },
    ),
    text(
      scene,
      [{ t: "más antiguo ↓", font: "mono", size: 0.62, color: CSS.parchment, weight: 500 }],
      { x: mx - W / 2 - 1.2, y: 0.35, z: 1.25, w: 2.6, h: 0.34 },
    ),
  ];
  const gPhoto = photo(ctx, "gamio", {
    x: gx - 4.6,
    y: 4.3,
    z: -1.3,
    w: 2.1,
    h: 2.6,
    caption: "Manuel Gamio, 1924 · LoC",
  });

  // Spinden: columna independiente, a otra altura, sin líneas que la unan con Gamio.
  const sp = columnBlocks(scene, "spinden", { x: sx + 1.4, base: 0.85, w: 4.6, h: 0.95, gap: 0.1 });
  const sHead = header(scene, "spinden", { x: sx + 1.4, y: 4.75, w: 5.2 });
  const sBook = photo(ctx, "spinden_book", {
    x: sx + 5.2,
    y: 3.1,
    z: -1.6,
    w: 2.3,
    h: 3.0,
    paper: true,
    caption: "Spinden, ed. de 1922 · IA",
  });

  const tGamio = cue(T, "Manuel");
  const tMat = cue(T, "materiales");
  const t17 = cue(T, "1917");
  const tSp = cue(T, "Herbert");
  const tTres = cue(T, "tres");
  const tExp = cue(T, "explicar");

  const cam = [
    K(1.0, F(ctx, gx + 0.3, 3.9, 5.6, { yaw: -0.12, pitch: 0.42 })),
    K(tGamio + 0.9, F(ctx, gx + 0.5, 3.7, 5.4, { yaw: -0.06, pitch: 0.36 }), ease.inOutSine),
    K(tMat + 0.2, F(ctx, gx + 0.6, 1.4, 5.0, { yaw: 0.05, pitch: 0.06 }), ease.inOut),
    K(t17 + 0.1, F(ctx, gx - 0.8, 2.8, 7.2, { yaw: 0.0, pitch: 0.05 }), ease.inOut),
    K(tTres - 0.2, F(ctx, sx + 2.6, 2.9, 6.9, { yaw: 0.04, pitch: 0.04 }), ease.inOut),
    K(tExp, F(ctx, sx + 2.4, 2.9, 6.6, { yaw: 0.06, pitch: 0.05 }), ease.inOutSine),
    K(T.dur - 0.6, F(ctx, (gx + sx) / 2 + 0.6, 3.1, 10.2, { yaw: 0.0, pitch: 0.06 }), ease.inOut),
  ];

  function update(lt) {
    const vis = win(lt, -0.8, T.dur + 0.9, 1.2);
    strata.forEach((s, i) => {
      s.mats.forEach((m) => (m.opacity = vis));
      s.m.visible = vis > 0.003;
      s.sherds.forEach((sh) => sh.userData.setOpacity(vis));
      // rótulos de arriba hacia abajo, como en la excavación
      const at = tGamio + 1.3 + (2 - i) * 1.25;
      const k = ease.outCubic(prog(lt, at, 0.6));
      const h = s.tag.userData.home;
      s.tag.position.set(h.x - 0.5 * (1 - k), h.y, h.z);
      s.tag.userData.setOpacity(k);
      s.tag.userData.setGlow(Math.max(0, 1 - prog(lt, at, 1.4)) * k);
    });
    // Durante el acercamiento a los estratos el encabezado y el retrato quedan bajo la regla:
    // se atenúan.
    const close = win(lt, tMat - 0.6, t17 - 0.1, 0.6, 0.7);
    const kG = headerIn(gHead, lt, tGamio - 0.3);
    gHead.userData.setOpacity(kG * (1 - close));
    arrows.forEach((a, i) =>
      a.userData.setOpacity(win(lt, tGamio + 1.0 + i * 3.2, T.dur + 0.9, 0.8)),
    );
    gPhoto.userData.setOpacity(win(lt, tGamio - 0.4, T.dur + 0.9, 0.8) * (1 - 0.9 * close));
    headerIn(sHead, lt, tSp - 0.3);
    sBook.userData.setOpacity(win(lt, t17 + 0.6, T.dur + 0.9, 0.8));
    sp.forEach((b, i) => {
      riseIn(b, lt, tTres + 0.05 + i * 0.32, 0.7);
    });
    return null;
  }
  return { cam, update };
}
