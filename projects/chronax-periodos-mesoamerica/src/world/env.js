import * as THREE from "three";
import { C } from "./palette.js";
import { radialSprite, makeTexture, FONTS } from "./labels.js";
import { mulberry32 } from "./util.js";

// Cono de luz volumétrica (aditivo, sin coste de iluminación).
export function makeBeam({
  height = 16,
  rTop = 0.25,
  rBottom = 3.6,
  color = 0xffd9a0,
  opacity = 0.16,
}) {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, 48, 1, true);
  geo.translate(0, -height / 2, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uH: { value: height },
    },
    vertexShader: `
      varying float vY; varying vec3 vN; varying vec3 vView;
      uniform float uH;
      void main(){
        vY = -position.y / uH;
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vY; varying vec3 vN; varying vec3 vView;
      uniform vec3 uColor; uniform float uOpacity;
      void main(){
        float edge = abs(dot(vN, vView));
        float soft = pow(edge, 1.6);
        float fall = pow(1.0 - clamp(vY,0.0,1.0), 1.4);
        float a = uOpacity * soft * fall;
        gl_FragColor = vec4(uColor * a, a);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 10;
  m.userData.setOpacity = (o) => {
    mat.uniforms.uOpacity.value = opacity * o;
    m.visible = o > 0.003;
  };
  return m;
}

function floorTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1024;
  const g = cv.getContext("2d");
  g.fillStyle = "#161517";
  g.fillRect(0, 0, 1024, 1024);
  const rnd = mulberry32(7);
  for (let i = 0; i < 9000; i++) {
    const v = 10 + Math.floor(rnd() * 16);
    g.fillStyle = `rgba(${v + 8},${v + 6},${v + 10},${0.25 + rnd() * 0.3})`;
    g.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  g.strokeStyle = "rgba(184,145,58,0.16)";
  g.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 256) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 1024);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(1024, i);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(40, 20);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildEnv(scene) {
  scene.background = new THREE.Color(C.obsidian);
  scene.fog = new THREE.FogExp2(0x0a0a0c, 0.007);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 200),
    new THREE.MeshStandardMaterial({
      map: floorTexture(),
      roughness: 0.55,
      metalness: 0.3,
      color: 0xffffff,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(60, 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);

  // Muro de fondo con pilastras: arquitectura de sala de museo.
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 40),
    new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.92, metalness: 0.0 }),
  );
  wall.position.set(60, 20, -7);
  scene.add(wall);
  const pilMat = new THREE.MeshStandardMaterial({ color: 0x121215, roughness: 0.8 });
  for (let x = -30; x <= 140; x += 8) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 30, 0.6), pilMat);
    p.position.set(x + 4, 15, -6.6);
    scene.add(p);
  }

  // Riel dorado del tiempo, a lo largo de la galería.
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(160, 0.025, 0.06),
    new THREE.MeshBasicMaterial({ color: C.gold, toneMapped: false }),
  );
  rail.position.set(60, 0.013, 1.9);
  scene.add(rail);

  const hemi = new THREE.HemisphereLight(0x34343c, 0x060606, 0.9);
  scene.add(hemi);
  const key = new THREE.SpotLight(0xffdcae, 520, 70, 0.42, 0.85, 1.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 60;
  scene.add(key);
  scene.add(key.target);
  const fill = new THREE.DirectionalLight(0xc9d6ff, 0.35);
  fill.position.set(10, 8, 20);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0x5fb39c, 0.55);
  scene.add(rim);
  scene.add(rim.target);

  const mainBeam = makeBeam({ height: 22, rTop: 0.3, rBottom: 5.2, opacity: 0.12 });
  scene.add(mainBeam);
  const sideBeam = makeBeam({
    height: 22,
    rTop: 0.2,
    rBottom: 3.2,
    color: 0xbfe3d6,
    opacity: 0.05,
  });
  scene.add(sideBeam);

  // Polvo suspendido: posiciones deterministas en torno al foco de la cámara.
  const N = 2600;
  const rnd = mulberry32(42);
  const base = new Float32Array(N * 3);
  const phase = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    base[i * 3] = rnd();
    base[i * 3 + 1] = rnd();
    base[i * 3 + 2] = rnd();
    phase[i] = rnd() * Math.PI * 2;
  }
  const pos = new Float32Array(N * 3);
  const dg = new THREE.BufferGeometry();
  dg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(
    dg,
    new THREE.PointsMaterial({
      map: radialSprite(64),
      size: 0.07,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xffe4b8,
      sizeAttenuation: true,
    }),
  );
  dust.frustumCulled = false;
  dust.renderOrder = 11;
  scene.add(dust);
  const BX = 26,
    BY = 14,
    BZ = 22;
  function updateDust(t, cam) {
    const cx = cam.position.x,
      cy = cam.position.y,
      cz = cam.position.z;
    for (let i = 0; i < N; i++) {
      const ph = phase[i];
      let x = base[i * 3] * BX + t * 0.05 + Math.sin(t * 0.21 + ph) * 0.4;
      let y = base[i * 3 + 1] * BY + t * 0.03 + Math.sin(t * 0.17 + ph * 1.3) * 0.3;
      let z = base[i * 3 + 2] * BZ + Math.cos(t * 0.13 + ph) * 0.4;
      x = ((((x - cx) % BX) + BX) % BX) - BX / 2 + cx;
      y = ((((y - (cy - 2)) % BY) + BY) % BY) - BY / 2 + cy;
      z = ((((z - (cz - 12)) % BZ) + BZ) % BZ) - BZ / 2 + cz - 12;
      pos[i * 3] = x;
      pos[i * 3 + 1] = Math.max(0.05, y);
      pos[i * 3 + 2] = z;
    }
    dg.attributes.position.needsUpdate = true;
  }

  // Marcas de año en el piso junto al riel.
  function floorYear(x, txt) {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 128;
    const g = cv.getContext("2d");
    g.fillStyle = "rgba(201,162,74,0.95)";
    g.font = `500 72px ${FONTS.mono}`;
    g.textAlign = "center";
    g.fillText(txt, 256, 90);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.6),
      new THREE.MeshBasicMaterial({
        map: makeTexture(cv),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.02, 2.55);
    scene.add(m);
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.03, 0.5),
      new THREE.MeshBasicMaterial({ color: C.gold, toneMapped: false }),
    );
    tick.position.set(x, 0.015, 1.9);
    scene.add(tick);
  }

  return { key, rim, hemi, fill, mainBeam, sideBeam, dust, updateDust, floor, floorYear };
}
