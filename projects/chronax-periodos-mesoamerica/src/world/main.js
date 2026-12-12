import * as THREE from "three";
import { TIMING } from "../generated/timing.js";
import { buildEnv } from "./env.js";
import { setMaxAnisotropy } from "./labels.js";
import { ease, lerp, clamp } from "./util.js";
import { SCENES } from "./scenes/index.js";

export const FOV = 30;

// Cámara frontal que encuadra un rectángulo del mundo (alto worldH) entre las filas
// de pantalla top y bot (px sobre 1920).
export function frame(cx, cy, cz, worldH, top = 440, bot = 1100, yaw = 0, pitch = 0) {
  const ppu = (bot - top) / worldH;
  const Hvis = 1920 / ppu;
  const dist = Hvis / (2 * Math.tan(((FOV / 2) * Math.PI) / 180));
  const ty = cy + ((top + bot) / 2 - 960) / ppu;
  return [
    [
      cx + Math.sin(yaw) * dist * Math.cos(pitch),
      ty + Math.sin(pitch) * dist,
      cz + Math.cos(yaw) * Math.cos(pitch) * dist,
    ],
    [cx, ty, cz],
  ];
}

function loadTexture(loader, url) {
  return new Promise((resolve) => {
    loader.load(
      url,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        resolve(t);
      },
      undefined,
      () => resolve(null),
    );
  });
}

function loadImage(url) {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = url;
  });
}

export async function init(canvas, { base = "assets/", photos = {} } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(1080, 1920, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  setMaxAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1080 / 1920, 0.1, 400);
  const env = buildEnv(scene);

  const loader = new THREE.TextureLoader();
  const tex = {};
  await Promise.all(
    Object.entries(photos).map(async ([k, url]) => {
      tex[k] = await loadTexture(loader, base + url);
    }),
  );
  const images = {
    height: await loadImage(base + "map/height.png"),
  };
  tex.relief = await loadTexture(loader, base + "map/relief.jpg");

  const ctx = { scene, camera, env, tex, images, frame, TIMING };
  const built = SCENES.map((make, i) => {
    const T = TIMING.scenes[i];
    const s = make({ ...ctx, T });
    s.T = T;
    return s;
  });
  ctx.built = built;

  // Pista de cámara única para toda la película.
  const camKeys = [];
  built.forEach((s) => {
    for (const k of s.cam)
      camKeys.push({
        t: s.T.start + k[0],
        pos: k[1],
        target: k[2],
        e: k[3] || ease.inOut,
        fov: k[4] || FOV,
      });
  });
  camKeys.sort((a, b) => a.t - b.t);

  // Lente: escala alrededor del centro y desplazamiento vertical de la imagen (px), sin
  // cambiar la perspectiva. Fuera de las claves de una escena vale (1, 0).
  const lensKeys = [{ t: 0, k: 1, dy: 0 }];
  built.forEach((s) => {
    for (const [lt, k, dy] of s.lens || []) lensKeys.push({ t: s.T.start + lt, k, dy });
  });
  lensKeys.sort((a, b) => a.t - b.t);
  function lensAt(t) {
    let a = lensKeys[0];
    let b = lensKeys[0];
    for (const L of lensKeys) {
      if (L.t <= t) a = L;
      else {
        b = L;
        break;
      }
      b = L;
    }
    const k = b.t > a.t ? ease.inOutSine(clamp((t - a.t) / (b.t - a.t))) : 0;
    return { k: lerp(a.k, b.k, k), dy: lerp(a.dy, b.dy, k) };
  }

  const tmpTarget = new THREE.Vector3();
  function placeCamera(t) {
    let a = camKeys[0];
    let b = camKeys[0];
    for (let i = 0; i < camKeys.length; i++) {
      if (camKeys[i].t <= t) a = camKeys[i];
      if (camKeys[i].t > t) {
        b = camKeys[i];
        break;
      }
      b = camKeys[i];
    }
    const k = b.t > a.t ? b.e(clamp((t - a.t) / (b.t - a.t))) : 0;
    const p = a.pos.map((v, j) => lerp(v, b.pos[j], k));
    const q = a.target.map((v, j) => lerp(v, b.target[j], k));
    camera.position.set(p[0], p[1], p[2]);
    tmpTarget.set(q[0], q[1], q[2]);
    camera.lookAt(tmpTarget);
    const L = lensAt(t);
    const fov = lerp(a.fov, b.fov, k);
    camera.fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / L.k) * 180) / Math.PI;
    if (Math.abs(L.dy) > 0.01) camera.setViewOffset(1080, 1920, 0, L.dy, 1080, 1920);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    return q;
  }

  // Calcula el estado de todas las escenas en el tiempo t, sin dibujar.
  function update(t) {
    t = Math.max(0, Math.min(TIMING.total, t));
    const focus = placeCamera(t);
    // Luz principal que acompaña el foco de la cámara.
    env.key.position.set(focus[0] - 5, 15, focus[2] + 9);
    env.key.target.position.set(focus[0], Math.max(1, focus[1] - 1), focus[2]);
    env.rim.position.set(focus[0] + 9, 7, focus[2] - 9);
    env.rim.target.position.set(focus[0], focus[1], focus[2]);
    env.mainBeam.position.set(focus[0] - 2.5, 20, focus[2] - 1.5);
    env.mainBeam.rotation.z = -0.12;
    env.sideBeam.position.set(focus[0] + 5, 20, focus[2] - 3);
    env.sideBeam.rotation.z = 0.18;
    let fog = 0.007;
    let beam = 1;
    for (const s of built) {
      // Cada escena se calcula siempre a partir del tiempo: buscar hacia atrás es seguro.
      const lt = t - s.T.start;
      const r = s.update(lt, t);
      if (r && lt >= -0.5 && r.fog != null) fog = r.fog;
      if (r && lt >= -0.5 && r.beam != null) beam = r.beam;
    }
    scene.fog.density = fog;
    env.mainBeam.userData.setOpacity(beam);
    env.sideBeam.userData.setOpacity(beam);
    env.updateDust(t, camera);
  }
  function render(t) {
    update(t);
    renderer.render(scene, camera);
  }

  // Calienta los shaders: un fotograma por escena antes de declararse listo.
  for (const s of built) render(s.T.start + s.T.dur * 0.6);
  render(0);
  return { render, update, renderer, scene, camera, total: TIMING.total };
}
