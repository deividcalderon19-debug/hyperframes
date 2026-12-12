import { X, F, K } from "./layout.js";
import {
  cue,
  win,
  photo,
  header,
  headerIn,
  prog,
  ease,
  clamp,
  pulse,
  makeBlock,
  C,
} from "./common.js";
import { splitColumn, updateGroup } from "./split.js";

// Escena 9: Coe (1962), cuatro horizontes con subdivisiones; y, en su estudio sobre el
// sureste de Mesoamérica, el Proto-clásico como horizonte propio.
export default function s09(ctx) {
  const { scene, T } = ctx;
  const x0 = X.coe;
  const sx = X.coeSE;
  const spec = [
    { t: "Arcaico", sub: "protoagrícola", h: 0.75 },
    { t: "Formativo", sub: "= Pre-Clásico", parts: ["temprano", "medio", "tardío"], h: 1.95 },
    { t: "Clásico", parts: ["temprano", "tardío"], h: 1.3 },
    { t: "Post-Clásico", parts: ["temprano", "tardío"], h: 1.3 },
  ];
  const A = splitColumn(scene, spec, { x: x0, w: 5.0 });
  const head = header(scene, "coe62", { x: x0, y: A.top + 0.8, w: 5.2 });
  const B = splitColumn(scene, spec, { x: sx, w: 5.0 });
  const PH = 0.72;
  const proto = makeBlock({ w: 5.0, h: PH, d: 1, text: "Proto-clásico", accent: C.jadeHi });
  const pY = B.groups[2].y0 + PH / 2;
  proto.position.set(sx, pY, 0);
  proto.userData.setOpacity(0);
  scene.add(proto);
  const bHead = header(scene, "coeSE", {
    x: sx,
    y: A.top + PH + 0.2 + 0.8,
    w: 5.6,
    year: "Sureste de Mesoamérica",
    scope: "Aboriginal Cultural Development in Latin America",
  });
  const coe = photo(ctx, "coe", {
    x: x0 - 4.3,
    y: 4.9,
    z: -1.2,
    w: 2.2,
    h: 2.8,
    caption: "Michael D. Coe · CC BY-SA 3.0",
  });
  // Bajo el retrato de Coe: la vasija olmeca (Formativo) cede su lugar a la maya (Clásico).
  const o1 = photo(ctx, "obj_olmec", {
    x: x0 - 4.3,
    y: 1.75,
    z: -1.2,
    w: 1.9,
    h: 1.58,
    caption: "Vasija olmeca · The Met",
  });
  const o2 = photo(ctx, "obj_maya", {
    x: x0 - 4.55,
    y: 1.75,
    z: -1.2,
    w: 1.4,
    h: 1.68,
    caption: "Vasija maya · The Met",
  });

  const tM = cue(T, "Michael");
  const tA = cue(T, "Arcaico");
  const tF = cue(T, "Formativo");
  const tC = cue(T, "Clásico");
  const tP = cue(T, "Posclásico");
  const tSub = cue(T, "subdivisiones");
  const tSE = cue(T, "precisión") - 0.4;

  const cam = [
    K(1.0, F(ctx, x0 - 2.0, 3.8, 7.5, { yaw: -0.1, pitch: 0.04 })),
    K(tA - 0.3, F(ctx, x0 - 1.0, 3.75, 7.45, { yaw: -0.03, pitch: 0.05 }), ease.inOutSine),
    K(tSub + 0.9, F(ctx, x0 - 0.2, 3.8, 7.5, { yaw: 0.03, pitch: 0.05 }), ease.inOutSine),
    K(tSE + 1.4, F(ctx, (x0 + sx) / 2 + 0.6, 3.8, 9.8, { yaw: 0.05, pitch: 0.06 }), ease.inOut),
    K(
      T.dur - 0.3,
      F(ctx, (x0 + sx) / 2 + 1.0, 3.8, 9.6, { yaw: 0.08, pitch: 0.06 }),
      ease.inOutSine,
    ),
  ];

  function update(lt) {
    coe.userData.setOpacity(win(lt, tM - 0.5, T.dur + 0.9, 0.8));
    o1.userData.setOpacity(win(lt, tM - 0.2, tC + 0.3, 0.8, 0.5));
    o2.userData.setOpacity(win(lt, tC - 0.2, T.dur + 0.9, 0.6));
    headerIn(head, lt, tM - 0.2);
    const ins = [tA, tF, tC, tP];
    const kS = ease.inOut(prog(lt, tSub - 0.1, 0.9));
    A.groups.forEach((g, i) => {
      updateGroup(g, ease.outCubic(prog(lt, ins[i] - 0.15, 0.6)), kS);
      g.parent.userData.setGlow(0.6 * pulse(lt, ins[i], 1.0));
    });
    // Variante del sureste: copia que se desplaza y abre hueco para el Proto-clásico.
    const kB = ease.outCubic(prog(lt, tSE - 0.2, 0.9));
    const kOpen = ease.inOut(prog(lt, tSE + 0.5, 0.7));
    B.groups.forEach((g, i) => {
      const dy = i >= 2 ? (PH + 0.1) * kOpen : 0;
      updateGroup(g, kB, 1, dy, -(sx - x0) * (1 - kB));
    });
    const kP = ease.outBack(prog(lt, tSE + 0.9, 0.7));
    proto.position.set(sx, pY + 0.1 + 0.9 * (1 - kP), 0.7 * (1 - kP));
    proto.userData.setOpacity(clamp(kP));
    proto.userData.setGlow(0.8 * pulse(lt, tSE + 1.2, 1.6));
    headerIn(bHead, lt, tSE + 0.6);
    return null;
  }
  return { cam, update };
}
