import * as THREE from "three";
import { X, F, K } from "./layout.js";
import {
  cue,
  win,
  photo,
  header,
  headerIn,
  riseIn,
  link,
  pulse,
  prog,
  ease,
  makeBlock,
  makeText,
  C,
  CSS,
  SCHEMES,
} from "./common.js";

const LON0 = -106.875,
  LON1 = -78.75,
  LAT0 = 27.059,
  LAT1 = 5.616;
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

// Escena 7: tabla de Ekholm (1950, publ. 1958) con sus fechas, y sus ocho áreas sobre
// un relieve de Mesoamérica. Es la única columna escalada en años.
export default function s07(ctx) {
  const { scene, T } = ctx;
  const x0 = X.ekholm;
  const S = 0.002; // unidades por año
  const base = 0.4;
  const yOf = (yr) => base + (yr + 1500) * S;
  const E = SCHEMES.ekholm.blocks.map((b, i) => {
    const h = (b.to - b.from) * S - 0.04;
    const blk = makeBlock({
      w: 4.2,
      h,
      d: 1,
      text: b.t,
      sub: b.range,
      accent: [C.terracotta, C.gold, C.jade][i],
    });
    blk.position.set(x0, yOf(b.from) + h / 2 + 0.02, 0);
    blk.userData.home = blk.position.clone();
    blk.userData.setOpacity(0);
    scene.add(blk);
    return blk;
  });
  const head = header(scene, "ekholm", { x: x0, y: yOf(1520) + 0.8, w: 5.0 });
  const ekh = photo(ctx, "ekholm", {
    x: x0 - 4.2,
    y: 5.2,
    z: -2.4,
    w: 2.4,
    h: 3.0,
    caption: "Gordon F. Ekholm",
  });

  // Regla de años a la izquierda de la columna.
  const rx = x0 - 2.55;
  const rule = link(scene, C.goldHi, 0.03);
  const ticks = [-1500, -1000, -500, 300, 900, 1520].map((yr) => {
    const lab = yr < 0 ? `${-yr} a. C.` : yr === 300 ? "300 d. C." : `${yr}`;
    const t = makeText({
      lines: [{ t: lab, font: "mono", size: 0.62, weight: 500, color: CSS.parchment }],
      w: 1.6,
      h: 0.26,
      align: "right",
    });
    t.position.set(rx - 0.92, yOf(yr), 0.55);
    t.userData.setOpacity(0);
    scene.add(t);
    const tk = link(scene, C.goldHi, 0.025);
    return { yr, t, tk };
  });
  // Objetos por horizonte (The Met, dominio público).
  const objs = [
    photo(ctx, "obj_pre", {
      x: x0 + 3.35,
      y: yOf(-600),
      z: -0.4,
      w: 1.6,
      h: 1.6,
      caption: "Tlatilco · The Met",
    }),
    photo(ctx, "obj_cla", {
      x: x0 + 3.35,
      y: yOf(600) + 0.15,
      z: -0.4,
      w: 1.3,
      h: 1.3,
      caption: "Teotihuacan · The Met",
    }),
    photo(ctx, "obj_post", {
      x: x0 + 3.35,
      y: yOf(1210) + 0.55,
      z: -0.4,
      w: 1.3,
      h: 1.3,
      caption: "Mexica · The Met",
    }),
  ];

  // Relieve de Mesoamérica sobre una mesa de museo, frente a la columna.
  const MW = 9.6,
    MD = 7.68;
  const mz = 7.2;
  const geo = new THREE.PlaneGeometry(MW, MD, 240, 192);
  const img = ctx.images.height;
  if (img) {
    const cv = document.createElement("canvas");
    cv.width = img.width;
    cv.height = img.height;
    const g = cv.getContext("2d");
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, img.width, img.height).data;
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = Math.min(img.width - 1, Math.round(uv.getX(i) * (img.width - 1)));
      const py = Math.min(img.height - 1, Math.round((1 - uv.getY(i)) * (img.height - 1)));
      pos.setZ(i, (data[(py * img.width + px) * 4] / 255) * 0.55);
    }
    geo.computeVertexNormals();
  }
  const mapMat = new THREE.MeshStandardMaterial({
    map: ctx.tex.relief,
    roughness: 0.85,
    metalness: 0.05,
    transparent: true,
    emissive: 0xffffff,
    emissiveMap: ctx.tex.relief,
    emissiveIntensity: 0.25,
  });
  const map = new THREE.Mesh(geo, mapMat);
  map.rotation.x = -Math.PI / 2;
  map.position.set(x0, 0.95, mz);
  map.receiveShadow = true;
  scene.add(map);
  const table = new THREE.Mesh(
    new THREE.BoxGeometry(MW + 0.4, 0.9, MD + 0.4),
    new THREE.MeshStandardMaterial({
      color: 0x141317,
      roughness: 0.6,
      metalness: 0.3,
      transparent: true,
    }),
  );
  table.position.set(x0, 0.45, mz);
  scene.add(table);
  const toMap = (lon, lat) => {
    const u = (lon - LON0) / (LON1 - LON0);
    const v = (mercY(LAT0) - mercY(lat)) / (mercY(LAT0) - mercY(LAT1));
    return new THREE.Vector3(x0 - MW / 2 + u * MW, 0.95, mz - MD / 2 + v * MD);
  };
  // Puntos numerados (posiciones aproximadas, sin trazar fronteras) y leyenda sobre el Pacífico.
  const pins = SCHEMES.ekholm.areas.map((a, i) => {
    const p = toMap(a.lon, a.lat);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 12),
      new THREE.MeshBasicMaterial({ color: C.goldHi, transparent: true, toneMapped: false }),
    );
    dot.position.copy(p).add(new THREE.Vector3(0, 0.6, 0));
    scene.add(dot);
    const stem = link(scene, C.goldHi, 0.022);
    const num = makeText({
      lines: [{ t: String(a.n), font: "mono", size: 0.8, weight: 600, color: CSS.goldHi }],
      w: 0.5,
      h: 0.4,
    });
    num.position.copy(p).add(new THREE.Vector3(0.0, 0.95, 0));
    num.rotation.x = -1.0;
    num.userData.setOpacity(0);
    scene.add(num);
    const lab = makeText({
      lines: [{ t: `${a.n}  ${a.t}`, font: "sans", size: 0.62, weight: 600, color: CSS.ivory }],
      w: 4.0,
      h: 0.34,
      align: "left",
    });
    lab.position.set(x0 - MW / 2 + 2.45, 1.32, mz - MD / 2 + 4.55 + i * 0.4);
    lab.rotation.x = -Math.PI / 2;
    lab.userData.setOpacity(0);
    scene.add(lab);
    return { p, dot, stem, num, lab };
  });
  const legendTitle = makeText({
    lines: [
      {
        t: "Ocho áreas arqueológicas · Ekholm",
        font: "mono",
        size: 0.6,
        weight: 500,
        color: CSS.goldHi,
      },
    ],
    w: 4.0,
    h: 0.3,
    align: "left",
  });
  legendTitle.position.set(x0 - MW / 2 + 2.45, 1.32, mz - MD / 2 + 4.08);
  legendTitle.rotation.x = -Math.PI / 2;
  legendTitle.userData.setOpacity(0);
  scene.add(legendTitle);

  const tG = cue(T, "Gordon");
  const tTres = cue(T, "tres");
  const tPre = cue(T, "Preclásico");
  const tCl = cue(T, "Clásico");
  const tPost = cue(T, "Posclásico");
  const tOcho = cue(T, "ocho");
  const tAreas = cue(T, "también");

  const cam = [
    K(1.0, F(ctx, x0 - 1.8, 4.25, 8.5, { yaw: -0.1, pitch: 0.04 })),
    K(tTres, F(ctx, x0 - 0.6, 4.2, 8.4, { yaw: -0.02, pitch: 0.05 }), ease.inOutSine),
    K(tAreas - 0.6, F(ctx, x0 + 0.2, 4.25, 8.6, { yaw: 0.04, pitch: 0.06 }), ease.inOutSine),
    K(tOcho + 0.2, F(ctx, x0 + 0.2, 1.2, 8.6, { cz: mz - 0.2, yaw: 0.0, pitch: 1.0 }), ease.inOut),
    K(
      T.dur - 0.4,
      F(ctx, x0 + 0.4, 1.2, 8.2, { cz: mz - 0.2, yaw: 0.05, pitch: 1.05 }),
      ease.inOutSine,
    ),
  ];

  function update(lt) {
    ekh.userData.setOpacity(
      win(lt, tG - 0.5, T.dur + 0.9, 0.8) * (1 - 0.55 * ease.inOut(prog(lt, tPre, 1))),
    );
    headerIn(head, lt, tG - 0.2);
    const kR = ease.outCubic(prog(lt, tTres - 0.2, 0.8));
    rule.userData.set(
      new THREE.Vector3(rx, yOf(-1500), 0.55),
      new THREE.Vector3(rx, yOf(1520), 0.55),
      kR,
    );
    rule.userData.setOpacity(kR);
    ticks.forEach((tk, i) => {
      const k = ease.outCubic(prog(lt, tTres + i * 0.12, 0.5));
      tk.t.userData.setOpacity(k);
      tk.tk.userData.set(
        new THREE.Vector3(rx - 0.12, yOf(tk.yr), 0.55),
        new THREE.Vector3(rx + 0.12, yOf(tk.yr), 0.55),
        1,
      );
      tk.tk.userData.setOpacity(k);
    });
    [tPre, tCl, tPost].forEach((at, i) => {
      riseIn(E[i], lt, at - 0.15, 0.6, -0.2);
      E[i].userData.setGlow(0.6 * pulse(lt, at, 1.1));
      objs[i].userData.setOpacity(win(lt, at + 0.2, T.dur + 0.9, 0.7));
    });
    // mesa y mapa
    const kMap = win(lt, tAreas - 0.4, T.dur + 0.9, 0.9);
    mapMat.opacity = kMap;
    table.material.opacity = kMap;
    map.visible = table.visible = kMap > 0.003;
    pins.forEach((p, i) => {
      const k = ease.outCubic(prog(lt, tOcho - 0.2 + i * 0.16, 0.5));
      const km = k * kMap;
      p.dot.material.opacity = km;
      p.dot.visible = km > 0.003;
      p.stem.userData.set(
        p.p.clone().add(new THREE.Vector3(0, 0.05, 0)),
        p.p.clone().add(new THREE.Vector3(0, 0.62 * k, 0)),
        1,
      );
      p.stem.userData.setOpacity(km);
      p.num.userData.setOpacity(km);
      p.lab.userData.setOpacity(km);
    });
    legendTitle.userData.setOpacity(ease.outCubic(prog(lt, tOcho - 0.5, 0.6)) * kMap);
    return null;
  }
  return { cam, update };
}
