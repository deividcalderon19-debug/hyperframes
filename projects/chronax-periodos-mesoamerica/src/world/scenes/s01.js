import * as THREE from "three";
import { X, F, K } from "./layout.js";
import { cue, win, photo, prog, ease, lerp, clamp, mulberry32, makeBlock, C } from "./common.js";
import { CLOUD_TERMS } from "../data.js";

// Escena 1: tres fotografías con los tres nombres conocidos; los rótulos se descomponen
// en los muchos términos que propusieron los investigadores del siglo XX.
export default function s01(ctx) {
  const { scene, T } = ctx;
  const x0 = X.s01;
  const P = [
    {
      key: "olmec_head",
      label: "PRECLÁSICO",
      x: x0 - 2.0,
      y: 2.35,
      z: 1.0,
      w: 3.3,
      h: 4.0,
      cap: "Monumento 4 de La Venta, Tabasco",
      relief: { cx: 0.5, cy: 0.52, rx: 0.48, ry: 0.42, amt: 0.6 },
      word: cue(T, "Preclásico"),
    },
    {
      key: "teotihuacan",
      label: "CLÁSICO",
      x: x0 + 1.5,
      y: 5.15,
      z: -0.2,
      w: 5.2,
      h: 2.95,
      cap: "Teotihuacan · Calzada de los Muertos",
      relief: [{ cx: 0.62, cy: 0.55, rx: 0.35, ry: 0.3, amt: 0.35 }],
      word: cue(T, "Clásico"),
    },
    {
      key: "tula",
      label: "POSCLÁSICO",
      x: x0 - 1.4,
      y: 8.35,
      z: -1.0,
      w: 4.2,
      h: 3.1,
      cap: "Atlantes de Tula, Hidalgo",
      relief: { cx: 0.5, cy: 0.45, rx: 0.48, ry: 0.6, amt: 0.4 },
      word: cue(T, "Posclásico"),
    },
  ];
  const photos = P.map((p) =>
    photo(ctx, p.key, { x: p.x, y: p.y, z: p.z, w: p.w, h: p.h, relief: p.relief, caption: p.cap }),
  );
  const labels = P.map((p) => {
    const b = makeBlock({ w: 3.4, h: 0.66, d: 0.5, text: p.label, center: true, accent: C.gold });
    b.position.set(p.x - p.w / 2 + 1.9, p.y - p.h / 2 + 0.25, p.z + 0.45);
    b.userData.home = b.position.clone();
    b.userData.setOpacity(0);
    scene.add(b);
    return b;
  });

  // Nube de términos: cada rótulo se descompone en diez bloques.
  const R = mulberry32(19);
  const cloud = CLOUD_TERMS.map((t, i) => {
    const b = makeBlock({
      w: 3.3,
      h: 0.56,
      d: 0.36,
      text: t,
      center: true,
      accent: [C.terracotta, C.gold, C.jade][i % 3],
      serif: true,
    });
    const src = labels[i % 3].userData.home;
    const ang = R() * Math.PI * 2;
    const rad = 0.25 + Math.sqrt(R());
    const to = new THREE.Vector3(
      x0 + 0.4 + Math.cos(ang) * 8.4 * rad,
      6.0 + Math.sin(ang) * 7.0 * rad,
      -3.0 + R() * 10.5,
    );
    b.userData.src = src.clone();
    b.userData.to = to;
    b.userData.spin = (R() - 0.5) * 0.5;
    b.userData.delay = R() * 0.45;
    b.userData.setOpacity(0);
    scene.add(b);
    return b;
  });

  const tBreak = cue(T, "Durante");
  const cam = [
    K(0, F(ctx, x0 - 0.3, 5.1, 10.2, { yaw: -0.07, pitch: 0.03, top: 330, bot: 1230 })),
    K(
      tBreak - 0.4,
      F(ctx, x0 - 0.2, 5.2, 9.4, { yaw: 0.1, pitch: 0.07, top: 330, bot: 1230 }),
      ease.inOutSine,
    ),
    K(
      tBreak + 2.4,
      F(ctx, x0 + 0.2, 5.6, 15.0, { yaw: 0.02, pitch: 0.1, top: 380, bot: 1240 }),
      ease.outCubic,
    ),
    K(
      T.dur - 0.9,
      F(ctx, x0 + 0.9, 5.6, 14.4, { yaw: -0.02, pitch: 0.08, top: 380, bot: 1240 }),
      ease.inOutSine,
    ),
  ];

  function update(lt) {
    photos.forEach((p, i) => {
      const o = Math.min(
        win(lt, 0.0 + i * 0.12, 1e9, 0.9),
        1 - 0.68 * ease.inOutQuad(prog(lt, tBreak, 1.2)),
      );
      const out = 1 - prog(lt, T.dur - 1.2, 1.0);
      p.userData.setOpacity(o * out);
      p.position.z = p.userData.home.z - 2.4 * ease.inOutQuad(prog(lt, tBreak, 2.2));
    });
    labels.forEach((b, i) => {
      const w = P[i].word;
      const k = ease.outBack(prog(lt, w - 0.08, 0.5));
      const gone = prog(lt, tBreak - 0.05, 0.25);
      const h = b.userData.home;
      b.position.set(h.x - 0.6 * (1 - k), h.y, h.z);
      b.scale.setScalar(1 + 0.12 * gone);
      b.userData.setOpacity(clamp(k) * (1 - gone));
      b.userData.setGlow(Math.max(0, 1 - prog(lt, w, 1.2)) * clamp(k));
    });
    cloud.forEach((b) => {
      const k = ease.outQuart(prog(lt, tBreak + b.userData.delay * 0.6, 1.5));
      const s = b.userData.src;
      const to = b.userData.to;
      const drift = Math.max(0, lt - tBreak) * 0.05;
      const exit = ease.inCubic(prog(lt, T.dur - 1.6, 1.6));
      b.position.set(lerp(s.x, to.x, k) + drift + exit * 9, lerp(s.y, to.y, k), lerp(s.z, to.z, k));
      b.rotation.y = b.userData.spin * k;
      b.rotation.z = b.userData.spin * 0.15 * k;
      b.userData.setOpacity(clamp(k * 3) * (1 - exit) * (k > 0 ? 1 : 0));
    });
    return { fog: 0.007, beam: 1 };
  }
  return { cam, update, pre: -0.01 };
}
