import { X, F, K } from "./layout.js";
import { cue, win, prog, ease, lerp, pulse, makeBlock, C } from "./common.js";

const FAM = [
  { key: "arcaico", test: (t) => /^(horizonte )?arcaico$/i.test(t) },
  { key: "formativo", test: (t, s) => /^formativ/i.test(t) || /^formativo/i.test(s || "") },
  { key: "clasico", test: (t, s) => /^clásico/i.test(t) || /^clásico$/i.test(s || "") },
];

// Escena 11: recorrido por la tabla de todas las propuestas, términos que se repiten con
// contenidos distintos, alejamiento y los tres grandes bloques de uso común.
export default function s11(ctx) {
  const { scene, T } = ctx;
  // Bloques ya construidos por las escenas anteriores.
  const all = [];
  scene.traverse((o) => o.userData && o.userData.isBlock && o.userData.text && all.push(o));
  const fam = FAM.map((f) => all.filter((b) => f.test(b.userData.text, b.userData.sub)));

  const sx = X.bernal + 4;
  const sz = 10;
  const big = ["PRECLÁSICO", "CLÁSICO", "POSCLÁSICO"].map((t, i) => {
    const b = makeBlock({
      w: 6.4,
      h: 1.45,
      d: 1.4,
      text: t,
      center: true,
      accent: [C.terracotta, C.gold, C.jade][i],
    });
    b.userData.mats.forEach((m) => (m.fog = false));
    b.userData.body.material.fog = false;
    b.position.set(sx, 0.3 + 0.725 + i * 1.6, sz);
    b.userData.home = b.position.clone();
    b.userData.setOpacity(0);
    scene.add(b);
    return b;
  });

  const tHor = cue(T, "horizontes");
  const tPero = cue(T, "pero");
  const f0 = 3.6,
    fd = 3.3;

  const cam = [
    K(
      3.0,
      [
        [X.pina67 + 20, 15, 38],
        [X.pina67 - 44, 2.5, 0],
      ],
      ease.inOut,
    ),
    K(
      f0 + fd * 1.5,
      [
        [X.wauchope + 4, 7.5, 21],
        [X.bernal - 6, 3.2, 0],
      ],
      ease.inOutSine,
    ),
    K(
      tHor - 0.2,
      [
        [X.vaillant + 18, 6.8, 20],
        [X.gamio - 4, 3.2, 0],
      ],
      ease.inOutSine,
    ),
    K(
      tPero - 0.2,
      [
        [sx + 22, 30, 66],
        [sx, 2.0, 0],
      ],
      ease.inOut,
    ),
    K(
      tPero + 2.6,
      F(ctx, sx, 2.7, 7.4, { cz: sz, yaw: 0.05, pitch: 0.12, top: 520, bot: 1200 }),
      ease.inOut,
    ),
    K(
      T.dur,
      F(ctx, sx, 2.7, 6.9, { cz: sz, yaw: -0.02, pitch: 0.1, top: 520, bot: 1200 }),
      ease.inOutSine,
    ),
  ];

  let touched = false;
  function update(lt) {
    if (lt < 0) {
      if (touched) {
        all.forEach((b) => b.userData.setGlow(0));
        touched = false;
      }
      big.forEach((b) => b.userData.setOpacity(0));
      return null;
    }
    touched = true;
    const g = FAM.map((f, i) => win(lt, f0 + i * fd, f0 + (i + 1) * fd + 0.2, 0.5, 0.5));
    all.forEach((b) => b.userData.setGlow(0));
    fam.forEach((list, i) => list.forEach((b) => b.userData.setGlow(0.95 * g[i])));
    big.forEach((b, i) => {
      const k = ease.outCubic(prog(lt, tPero + 0.6 + i * 0.35, 0.9));
      const h = b.userData.home;
      b.position.set(h.x, h.y - 1.2 * (1 - k), h.z);
      b.userData.setOpacity(k);
      b.userData.setGlow(0.5 * pulse(lt, tPero + 1.0 + i * 0.35, 1.4));
    });
    const fog = lerp(0.006, 0.03, ease.inOut(prog(lt, tHor + 1.5, 3.2)));
    return { fog, beam: 1 - 0.4 * prog(lt, tPero, 2) };
  }
  // Lente: durante el recorrido por la tabla, la imagen se reduce y sube para que las filas
  // inferiores no queden bajo los subtítulos ni los encabezados bajo las notas.
  const lens = [
    [0.2, 1, 0],
    [2.0, 0.8, 150],
    [tPero + 1.8, 0.8, 150],
    [tPero + 3.0, 1, 0],
  ];
  return { cam, lens, update };
}
