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
  lerp,
  clamp,
  mulberry32,
  makeText,
  C,
  CSS,
} from "./common.js";
import { radialSprite } from "../labels.js";

// Escena 8: muestras de carbón y desintegración (metáfora visual del carbono 14);
// regla con el inicio atribuido al Arcaico/Preclásico (500 a. C. hasta 1942 y en Strong, 1951;
// 1500 a. C. en la tabla de Ekholm); secuencia de Wauchope (1954), sin Post-clásico.
export default function s08(ctx) {
  const { scene, T } = ctx;
  const bx = X.bench;
  const R = mulberry32(88);

  // Mesa de laboratorio con viales y carbón.
  const lab = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.1, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x1b1a1e, roughness: 0.35, metalness: 0.5 }),
  );
  top.position.y = 1.0;
  top.castShadow = top.receiveShadow = true;
  lab.add(top);
  for (const [lx, lz] of [
    [-1.9, -0.7],
    [1.9, -0.7],
    [-1.9, 0.7],
    [1.9, 0.7],
  ]) {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.0, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x2a2620, metalness: 0.6, roughness: 0.4 }),
    );
    leg.position.set(lx, 0.5, lz);
    lab.add(leg);
  }
  const glass = new THREE.MeshStandardMaterial({
    color: 0xcfe6e0,
    roughness: 0.08,
    metalness: 0.0,
    transparent: true,
    opacity: 0.22,
  });
  const coal = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.95 });
  for (let i = 0; i < 5; i++) {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 24, 1, true), glass);
    v.position.set(-1.6 + i * 0.36, 1.36, -0.45);
    lab.add(v);
    for (let k = 0; k < 4; k++) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055 + R() * 0.03), coal);
      c.position.set(v.position.x + (R() - 0.5) * 0.12, 1.1 + k * 0.05, -0.45 + (R() - 0.5) * 0.12);
      lab.add(c);
    }
  }
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.5, 0.08, 40),
    new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.3 }),
  );
  dish.position.set(0.9, 1.09, 0.25);
  lab.add(dish);
  for (let k = 0; k < 9; k++) {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07 + R() * 0.06), coal);
    c.position.set(0.9 + (R() - 0.5) * 0.6, 1.16, 0.25 + (R() - 0.5) * 0.5);
    c.rotation.set(R() * 3, R() * 3, R() * 3);
    c.castShadow = true;
    lab.add(c);
  }
  lab.position.set(bx, 0, 2.6);
  scene.add(lab);
  const labMats = [];
  lab.traverse(
    (o) =>
      o.material &&
      ((o.material.transparent = true), labMats.push([o.material, o.material.opacity])),
  );

  // Partículas: se desprenden de la muestra y su número decae con el tiempo.
  const NP = 420;
  const seeds = new Float32Array(NP * 4);
  for (let i = 0; i < NP; i++) {
    seeds[i * 4] = R();
    seeds[i * 4 + 1] = R();
    seeds[i * 4 + 2] = R();
    seeds[i * 4 + 3] = R();
  }
  const pg = new THREE.BufferGeometry();
  const pp = new Float32Array(NP * 3);
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(
    pg,
    new THREE.PointsMaterial({
      map: radialSprite(64, "rgba(255,226,150,1)"),
      size: 0.12,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xffd27a,
    }),
  );
  pts.frustumCulled = false;
  scene.add(pts);
  const c14 = text(
    scene,
    [{ t: "¹⁴C", font: "serif", size: 0.8, weight: 600, color: CSS.goldHi }],
    { x: bx + 0.9, y: 2.15, z: 2.85, w: 1.3, h: 0.7 },
  );
  const johnson = card(
    ctx,
    [
      { t: "Johnson, Frederick", font: "sans", size: 0.1, weight: 600, y: 0.15 },
      { t: "Radiocarbon dating", size: 0.15, italic: true, y: 0.38 },
      { t: "1951 · resultados preliminares", font: "mono", size: 0.095, y: 0.62 },
    ],
    { x: bx - 1.25, y: 1.32, z: 3.15, w: 1.9, h: 1.1, ry: 0.1 },
  );
  johnson.rotation.x = -0.9;

  // Strong (1949, publ. 1951): columna secundaria.
  const sx = X.strong;
  const ST = columnBlocks(scene, "strong", { x: sx, base: 0.3, w: 3.7, h: 0.66, gap: 0.06 });
  const sHead = header(scene, "strong", { x: sx, y: 5.0, w: 4.2 });

  // Regla vertical: profundidad temporal del inicio del Arcaico / Preclásico.
  const rx = X.ruler8;
  const S = 0.0026;
  const y0 = 5.6; // año 1
  const yOf = (yr) => y0 + yr * S;
  const rule = link(scene, C.goldHi, 0.035);
  const rTicks = [1, -500, -1000, -1500].map((yr) => {
    const lab = yr === 1 ? "1 d. C." : `${-yr} a. C.`;
    const t = makeText({
      lines: [{ t: lab, font: "mono", size: 0.62, weight: 500, color: CSS.parchment }],
      w: 1.5,
      h: 0.26,
      align: "right",
    });
    t.position.set(rx - 0.95, yOf(yr), 0.6);
    t.userData.setOpacity(0);
    scene.add(t);
    const tk = link(scene, C.goldHi, 0.025);
    return { yr, t, tk };
  });
  const m1 = text(
    scene,
    [
      { t: "≈ 500 a. C.", font: "mono", size: 0.36, weight: 600, color: CSS.terracotta },
      {
        t: "inicio del «Arcaico» hasta 1942;",
        font: "sans",
        size: 0.23,
        weight: 500,
        color: CSS.ivory,
        lead: 1.5,
      },
      {
        t: "Strong (1951): «época formativa»",
        font: "sans",
        size: 0.23,
        weight: 500,
        color: CSS.ivory,
        lead: 1.35,
      },
    ],
    { x: rx + 1.85, y: yOf(-500) + 0.05, z: 0.9, w: 3.3, h: 1.0, align: "left" },
  );
  const m2 = text(
    scene,
    [
      { t: "1500 a. C.", font: "mono", size: 0.36, weight: 600, color: CSS.jade },
      {
        t: "«Preclásico» en la tabla",
        font: "sans",
        size: 0.23,
        weight: 500,
        color: CSS.ivory,
        lead: 1.5,
      },
      {
        t: "de Ekholm (1950)",
        font: "sans",
        size: 0.23,
        weight: 500,
        color: CSS.ivory,
        lead: 1.35,
      },
    ],
    { x: rx + 1.85, y: yOf(-1500) + 0.25, z: 0.9, w: 3.3, h: 1.0, align: "left" },
  );
  const mk = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 20, 14),
    new THREE.MeshBasicMaterial({ color: C.goldHi, transparent: true, toneMapped: false }),
  );
  scene.add(mk);
  const mkGhost = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 20, 14),
    new THREE.MeshBasicMaterial({ color: C.terracotta, transparent: true, toneMapped: false }),
  );
  mkGhost.position.set(rx, yOf(-500), 0.62);
  scene.add(mkGhost);

  // Wauchope (1954): siete etapas, sin Post-clásico.
  const wx = X.wauchope;
  const WB = columnBlocks(scene, "wauchope", { x: wx, base: 0.3, w: 5.0, h: 0.66, gap: 0.065 });
  const wHead = header(scene, "wauchope", { x: wx, y: 0.3 + 8 * 0.725 + 0.75, w: 5.2 });
  const slotY = 0.3 + 7 * 0.725 + 0.33;
  const slotLines = [0, 1, 2, 3].map(() => link(scene, C.parchment, 0.02));
  const slotTxt = text(
    scene,
    [
      {
        t: "Post-clásico: no incluido",
        font: "mono",
        size: 0.6,
        weight: 500,
        color: CSS.parchment,
      },
    ],
    { x: wx, y: slotY, z: 0.56, w: 4.2, h: 0.3 },
  );
  const wCard = card(
    ctx,
    [
      { t: "Wauchope, Robert", font: "sans", size: 0.1, weight: 600, y: 0.14 },
      {
        t: "Implications of radio-carbon dates from Middle and South America",
        size: 0.105,
        italic: true,
        y: 0.32,
      },
      { t: "1954", font: "mono", size: 0.1, y: 0.72 },
      {
        t: "Ficha bibliográfica (no se halló retrato de uso libre)",
        font: "mono",
        size: 0.058,
        y: 0.88,
        color: "#6b5a40",
      },
    ],
    { x: wx - 4.4, y: 4.6, z: 0.9, w: 2.7, h: 1.65, ry: 0.22 },
  );

  const d950 = doc(ctx, "doc_950", { x: wx - 4.3, y: 1.75, z: 1.7, w: 2.1, h: 2.73, ry: 0.26 });
  const tC = cue(T, "carbono");
  const tAnt = cue(T, "antigüedad");
  const t54 = cue(T, "1954");
  const tRob = cue(T, "Robert");
  const tSiete = cue(T, "siete");
  const tRes = cue(T, "resultados");

  const cam = [
    K(1.0, F(ctx, bx, 1.4, 3.6, { cz: 2.6, yaw: -0.18, pitch: 0.38 })),
    K(tAnt - 0.6, F(ctx, bx + 0.4, 1.5, 3.2, { cz: 2.6, yaw: -0.06, pitch: 0.32 }), ease.inOutSine),
    K(tAnt + 1.1, F(ctx, (sx + rx) / 2 - 0.2, 3.0, 7.2, { yaw: 0.0, pitch: 0.05 }), ease.inOut),
    K(t54 + 0.4, F(ctx, (sx + rx) / 2 + 0.2, 2.9, 7.0, { yaw: 0.04, pitch: 0.05 }), ease.inOutSine),
    K(tSiete - 0.5, F(ctx, wx - 1.3, 3.6, 7.6, { yaw: 0.0, pitch: 0.05 }), ease.inOut),
    K(T.dur - 0.4, F(ctx, wx - 0.6, 3.7, 7.8, { yaw: 0.06, pitch: 0.06 }), ease.inOutSine),
  ];

  function update(lt) {
    const kLab = win(lt, -0.8, T.dur + 0.9, 1.0);
    labMats.forEach(([m, o]) => (m.opacity = o * kLab));
    lab.visible = kLab > 0.003;
    c14.userData.setOpacity(win(lt, tC - 0.2, T.dur + 0.9, 0.5));
    johnson.userData.setOpacity(win(lt, tC + 0.6, T.dur + 0.9, 0.6));
    // decaimiento: cada partícula vive una vez y el número que sigue activo disminuye
    const life = 2.2;
    for (let i = 0; i < NP; i++) {
      const a = seeds[i * 4],
        b = seeds[i * 4 + 1],
        c = seeds[i * 4 + 2],
        d = seeds[i * 4 + 3];
      const born = 0.6 + a * 7.0;
      const alive = Math.exp(-(born - 0.6) / 2.4) > d; // menos emisiones conforme pasa el tiempo
      const age = (lt - born) / life;
      if (!alive || age < 0 || age > 1) {
        pp[i * 3] = 0;
        pp[i * 3 + 1] = -50;
        pp[i * 3 + 2] = 0;
        continue;
      }
      const r = 0.05 + age * (0.5 + b * 1.2);
      const ang = c * Math.PI * 2 + age * 1.3;
      pp[i * 3] = bx + 0.9 + Math.cos(ang) * r;
      pp[i * 3 + 1] = 1.2 + age * (0.8 + b * 1.6);
      pp[i * 3 + 2] = 2.85 + Math.sin(ang) * r * 0.6;
    }
    pg.attributes.position.needsUpdate = true;
    pts.material.opacity = 0.95 * kLab;
    pts.visible = kLab > 0.003 && lt < 11;

    // Strong y la regla
    ST.forEach((b, i) => riseIn(b, lt, tAnt - 0.6 + i * 0.08, 0.6, -0.25));
    headerIn(sHead, lt, tAnt - 0.7);
    ST[2].userData.setGlow(0.7 * pulse(lt, tAnt + 0.9, 1.4));
    const gone = 1 - ease.inOutQuad(prog(lt, t54 + 0.6, 0.9));
    const kR1 = ease.outCubic(prog(lt, tAnt - 0.4, 0.6));
    const kExt = ease.inOut(prog(lt, tAnt + 1.4, 1.6));
    const bottom = lerp(yOf(-500) - 0.15, yOf(-1500) - 0.15, kExt);
    rule.userData.set(
      new THREE.Vector3(rx, yOf(1) + 0.1, 0.6),
      new THREE.Vector3(rx, bottom, 0.6),
      kR1,
    );
    rule.userData.setOpacity(kR1);
    rule.userData.setOpacity(kR1 * (0.35 + 0.65 * gone));
    rTicks.forEach((tk) => {
      const need =
        tk.yr >= -500 ? kR1 : clamp((yOf(-500) - 0.15 - bottom) / (yOf(-500) - yOf(tk.yr)));
      const k = clamp(need * 1.2);
      tk.t.userData.setOpacity(k);
      tk.tk.userData.set(
        new THREE.Vector3(rx - 0.12, yOf(tk.yr), 0.6),
        new THREE.Vector3(rx + 0.12, yOf(tk.yr), 0.6),
        1,
      );
      tk.tk.userData.setOpacity(k);
    });
    m1.userData.setOpacity(ease.outCubic(prog(lt, tAnt - 0.1, 0.6)) * (1 - 0.45 * kExt) * gone);
    m2.userData.setOpacity(ease.outCubic(prog(lt, tAnt + 2.6, 0.6)) * gone);
    mk.position.set(rx, lerp(yOf(-500), yOf(-1500), kExt), 0.64);
    mk.material.opacity = kR1;
    mk.visible = kR1 > 0.003;
    mkGhost.material.opacity = kExt * 0.8;
    mkGhost.visible = kExt > 0.003;

    // Wauchope
    wCard.userData.setOpacity(win(lt, tRob - 0.5, T.dur + 0.9, 0.7));
    d950.userData.setOpacity(win(lt, t54 - 0.3, T.dur + 0.9, 0.5));
    d950.userData.open(ease.outCubic(prog(lt, t54 - 0.1, 1.0)));
    headerIn(wHead, lt, tRob - 0.2);
    WB.forEach((b, i) => {
      riseIn(b, lt, tSiete - 0.1 + i * 0.12, 0.55, -0.25);
      // las dos primeras etapas, precerámicas, se distinguen con un resplandor tenue
      if (i < 2) b.userData.setGlow(0.5 * pulse(lt, tRes - 0.3, 1.6));
    });
    const kS = ease.outCubic(prog(lt, tSiete + 1.2, 0.7));
    const hw = 2.5,
      hh = 0.33;
    const cs = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ];
    slotLines.forEach((l, i) => {
      const a = cs[i],
        b = cs[(i + 1) % 4];
      l.userData.set(
        new THREE.Vector3(wx + a[0], slotY + a[1], 0.55),
        new THREE.Vector3(wx + b[0], slotY + b[1], 0.55),
        kS,
      );
      l.userData.setOpacity(kS * 0.7);
    });
    slotTxt.userData.setOpacity(kS * 0.9);
    return null;
  }
  return { cam, update };
}
