import * as THREE from "three";
import { X, F, K } from "./layout.js";
import {
  cue,
  win,
  photo,
  doc,
  card,
  header,
  headerIn,
  columnBlocks,
  riseIn,
  text,
  link,
  pulse,
  prog,
  ease,
  clamp,
  makeBlock,
  C,
  CSS,
} from "./common.js";

// Escena 5: Jiménez Moreno, 1942: tres horizontes prehistóricos y dos históricos;
// después, Tolteca y Post-Tolteca como periodos de un solo horizonte Post-clásico (1954-55).
export default function s05(ctx) {
  const { scene, T } = ctx;
  const x0 = X.wjm;
  const art = doc(ctx, "doc_cover", { x: x0 - 4.4, y: 4.6, z: -0.6, w: 2.4, h: 3.3, ry: 0.22 });
  const crono = card(
    ctx,
    [
      { t: "Jiménez Moreno, Wigberto", font: "sans", size: 0.11, weight: 600, y: 0.15 },
      { t: "Cronología de la Historia Precolombina", size: 0.13, italic: true, y: 0.36 },
      { t: "1942, mimeografiada · impresa en 1944", font: "mono", size: 0.095, y: 0.72 },
    ],
    { x: x0 - 4.2, y: 1.6, z: 1.4, w: 2.6, h: 1.5, ry: 0.2 },
  );
  // Uaxactún y Tula ocupan por turnos el lugar de la portada, a la izquierda de la columna.
  const uax = photo(ctx, "uaxactun", {
    x: x0 - 3.9,
    y: 5.0,
    z: -0.9,
    w: 2.9,
    h: 1.96,
    caption: "Uaxactún, Guatemala",
  });
  const tula = photo(ctx, "tula", {
    x: x0 - 3.9,
    y: 4.9,
    z: -0.9,
    w: 2.4,
    h: 2.2,
    caption: "Tula, Hidalgo",
  });

  const B = columnBlocks(scene, "wjm42", { x: x0, base: 0.3, w: 4.8, h: 0.82, gap: 0.09 });
  const head = header(scene, "wjm42", { x: x0, y: 5.55, w: 5.4 });
  // Nuevo rótulo para el último horizonte (cambia de nombre al reorganizarse).
  const post = makeBlock({
    w: 4.8,
    h: 0.82,
    d: 1,
    text: "Post-Tolteca",
    sub: "periodo",
    accent: C.jade,
  });
  post.position.copy(B[4].userData.home);
  post.userData.setOpacity(0);
  scene.add(post);
  const tolSub = makeBlock({
    w: 4.8,
    h: 0.82,
    d: 1,
    text: "Tolteca",
    sub: "periodo",
    accent: C.gold,
  });
  tolSub.position.copy(B[3].userData.home);
  tolSub.userData.setOpacity(0);
  scene.add(tolSub);

  // Llaves de grupo (horizontes prehistóricos / históricos) a la izquierda de la columna.
  const bx = x0 - 2.75;
  const yOf = (i) => B[i].userData.home.y;
  const brPre = link(scene, C.goldHi, 0.04);
  const brHis = link(scene, C.goldHi, 0.04);
  const brPost = link(scene, C.jadeHi, 0.05);
  const lblPre = text(
    scene,
    [{ t: "prehistóricos", font: "sans", size: 0.62, color: CSS.goldHi, upper: true }],
    { x: bx - 0.36, y: yOf(1), z: 0.6, w: 2.7, h: 0.42 },
  );
  lblPre.rotation.z = Math.PI / 2;
  const lblHis = text(
    scene,
    [{ t: "históricos", font: "sans", size: 0.62, color: CSS.goldHi, upper: true }],
    { x: bx - 0.36, y: (yOf(3) + yOf(4)) / 2, z: 0.6, w: 1.9, h: 0.42 },
  );
  lblHis.rotation.z = Math.PI / 2;
  const lblPost = text(
    scene,
    [
      { t: "Horizonte Post-clásico", font: "serif", size: 0.42, color: CSS.ivory, weight: 600 },
      {
        t: "Síntesis de la Historia Precolonial del Valle de México, 1954-55",
        font: "mono",
        size: 0.2,
        color: CSS.parchment,
        weight: 500,
        lead: 1.5,
      },
    ],
    { x: x0 + 0.1, y: yOf(4) + 1.05, z: 0.75, w: 5.2, h: 0.78 },
  );

  const t42 = cue(T, "1942");
  const tW = cue(T, "Wigberto");
  const tTres = cue(T, "tres");
  const tDos = cue(T, "dos");
  const tPost = cue(T, "Posteriormente");
  const tReu = cue(T, "reunió");
  const tPc = cue(T, "Posclásico");

  const cam = [
    K(1.0, F(ctx, x0 - 2.4, 3.6, 6.8, { yaw: -0.1, pitch: 0.04 })),
    K(tTres - 0.4, F(ctx, x0 - 1.4, 3.2, 6.6, { yaw: -0.04, pitch: 0.05 }), ease.inOutSine),
    K(tPost, F(ctx, x0 - 0.9, 3.1, 6.6, { yaw: 0.02, pitch: 0.05 }), ease.inOutSine),
    K(tReu + 0.8, F(ctx, x0 - 0.3, 3.65, 7.2, { yaw: 0.06, pitch: 0.04 }), ease.inOut),
    K(T.dur - 0.4, F(ctx, x0, 3.6, 7.15, { yaw: 0.08, pitch: 0.05 }), ease.inOutSine),
  ];

  function update(lt) {
    art.userData.setOpacity(
      Math.max(win(lt, -0.4, tTres - 0.2, 0.6, 0.5), win(lt, tPost + 0.1, T.dur + 0.9, 0.6)),
    );
    art.userData.open(ease.outCubic(prog(lt, tW - 0.4, 1.2)));
    crono.userData.setOpacity(win(lt, t42 - 0.1, T.dur + 0.9, 0.7));
    uax.userData.setOpacity(win(lt, tTres - 0.5, tDos + 0.1, 0.7, 0.5));
    tula.userData.setOpacity(win(lt, tDos - 0.2, tPost + 0.3, 0.7, 0.5));
    const kReg = ease.inOut(prog(lt, tReu - 0.2, 0.9));
    B.forEach((b, i) => {
      const at = i < 3 ? tTres + 0.25 + i * 0.25 : tDos + 0.2 + (i - 3) * 0.3;
      riseIn(b, lt, at, 0.6);
      if (i >= 3) {
        // giro: el rótulo antiguo se va y entra el nuevo
        b.rotation.x = (-kReg * Math.PI) / 2;
        if (lt > at + 0.6) b.userData.setOpacity(1 - kReg);
      }
    });
    [tolSub, post].forEach((b) => {
      b.rotation.x = ((1 - kReg) * Math.PI) / 2;
      b.userData.setOpacity(kReg);
      b.userData.setGlow(0.7 * pulse(lt, tPc - 0.1, 1.3));
    });
    headerIn(head, lt, tW - 0.1);
    head.position.y += 0.95 * ease.inOut(prog(lt, tPc - 0.7, 0.7));

    const kPre = ease.outCubic(prog(lt, tTres + 0.4, 0.7));
    brPre.userData.set(
      new THREE.Vector3(bx, yOf(0) - 0.38, 0.6),
      new THREE.Vector3(bx, yOf(2) + 0.38, 0.6),
      kPre,
    );
    brPre.userData.setOpacity(kPre);
    lblPre.userData.setOpacity(kPre);
    const kHis = ease.outCubic(prog(lt, tDos + 0.3, 0.7)) * (1 - kReg);
    brHis.userData.set(
      new THREE.Vector3(bx, yOf(3) - 0.38, 0.6),
      new THREE.Vector3(bx, yOf(4) + 0.38, 0.6),
      clamp(kHis * 1.5),
    );
    brHis.userData.setOpacity(kHis);
    lblHis.userData.setOpacity(kHis);
    const kP = ease.outCubic(prog(lt, tReu + 0.4, 0.8));
    brPost.userData.set(
      new THREE.Vector3(x0 + 2.65, yOf(3) - 0.38, 0.6),
      new THREE.Vector3(x0 + 2.65, yOf(4) + 0.38, 0.6),
      kP,
    );
    brPost.userData.setOpacity(kP);
    lblPost.userData.setOpacity(ease.outCubic(prog(lt, tPc - 0.4, 0.7)));
    return null;
  }
  return { cam, update };
}
