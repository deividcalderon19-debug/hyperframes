import * as THREE from "three";
import { C } from "./palette.js";
import { mulberry32 } from "./util.js";

// Fotografía enmarcada (marco dorado envejecido) como objeto del espacio 3D.
export function makePhoto(tex, { w = 3, h = 2, frame = 0.08, relief = null, paper = false } = {}) {
  const g = new THREE.Group();
  tex = tex.clone();
  tex.needsUpdate = true;
  const img = tex.image;
  const ia = img && img.width ? img.width / img.height : w / h;
  const pa = w / h;
  // recorte tipo "cover"
  tex.colorSpace = THREE.SRGBColorSpace;
  if (ia > pa) {
    tex.repeat.set(pa / ia, 1);
    tex.offset.set((1 - pa / ia) / 2, 0);
  } else {
    tex.repeat.set(1, ia / pa);
    tex.offset.set(0, (1 - ia / pa) / 2);
  }
  const photoMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.85,
    metalness: 0,
    transparent: true,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.55,
  });
  // Relieve 2.5D: la superficie se desplaza según una máscara elíptica del motivo,
  // de modo que el movimiento de cámara produce paralaje dentro de la imagen.
  const geo = relief ? new THREE.PlaneGeometry(w, h, 64, 64) : new THREE.PlaneGeometry(w, h);
  if (relief) {
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const list = Array.isArray(relief) ? relief : [relief];
    for (let i = 0; i < pos.count; i++) {
      const u = tex.offset.x + uv.getX(i) * tex.repeat.x;
      const v = tex.offset.y + uv.getY(i) * tex.repeat.y;
      let z = 0;
      for (const r of list) {
        const dx = (u - r.cx) / r.rx;
        const dy = (v - r.cy) / r.ry;
        const d = Math.sqrt(dx * dx + dy * dy);
        const k = d >= 1 ? 0 : Math.pow(Math.cos((d * Math.PI) / 2), 1.3);
        z = Math.max(z, k * r.amt);
      }
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
  }
  const photo = new THREE.Mesh(geo, photoMat);
  g.add(photo);
  const fMat = paper
    ? new THREE.MeshStandardMaterial({
        color: 0xcdbf9c,
        roughness: 0.9,
        metalness: 0,
        transparent: true,
      })
    : new THREE.MeshStandardMaterial({
        color: C.gold,
        roughness: 0.38,
        metalness: 0.85,
        transparent: true,
      });
  const bars = [
    [w + frame * 2, frame, 0, h / 2 + frame / 2],
    [w + frame * 2, frame, 0, -h / 2 - frame / 2],
    [frame, h, -w / 2 - frame / 2, 0],
    [frame, h, w / 2 + frame / 2, 0],
  ];
  for (const [bw, bh, x, y] of bars) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.08), fMat);
    b.position.set(x, y, 0.02);
    b.castShadow = true;
    g.add(b);
  }
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(w + frame * 2, h + frame * 2, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x060606, transparent: true }),
  );
  back.position.z = -0.04;
  g.add(back);
  const mats = [photoMat, fMat, back.material];
  g.userData = {
    w,
    h,
    photo,
    mats,
    setOpacity(o) {
      mats.forEach((m) => (m.opacity = o));
      g.children.forEach((c) => c.userData.setOpacity && c.userData.setOpacity(o));
      g.visible = o > 0.003;
    },
    setBright(k) {
      photoMat.emissiveIntensity = 0.55 * k;
      photoMat.color.setScalar(k);
    },
  };
  return g;
}

// Tiesto (fragmento curvo de vasija) con color por tipo cerámico.
const sherdGeoCache = [];
export function makeSherd(seed, color, scale = 1) {
  const r = mulberry32(seed);
  const idx = seed % 6;
  if (!sherdGeoCache[idx]) {
    const rr = mulberry32(idx + 100);
    const geo = new THREE.CylinderGeometry(0.5, 0.46, 0.42, 14, 2, true, 0, 0.9 + rr() * 0.8);
    geo.computeVertexNormals();
    sherdGeoCache[idx] = geo;
  }
  const m = new THREE.Mesh(
    sherdGeoCache[idx],
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.8,
      metalness: 0.02,
      side: THREE.DoubleSide,
      transparent: true,
    }),
  );
  m.scale.setScalar(scale * (0.7 + r() * 0.5));
  m.rotation.set(r() * 6.28, r() * 6.28, r() * 6.28);
  m.castShadow = true;
  m.userData.setOpacity = (o) => {
    m.material.opacity = o;
    m.visible = o > 0.003;
  };
  return m;
}

// Textura procedimental de corte estratigráfico.
export function earthTexture(seed, base, speck) {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const g = cv.getContext("2d");
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 256);
  const r = mulberry32(seed);
  for (let i = 0; i < 2600; i++) {
    const a = 0.08 + r() * 0.22;
    g.fillStyle = r() > 0.5 ? `rgba(0,0,0,${a})` : `rgba(${speck},${a})`;
    const s = 1 + r() * (r() > 0.97 ? 9 : 3);
    g.beginPath();
    g.ellipse(r() * 512, r() * 256, s, s * (0.5 + r() * 0.5), r() * 3, 0, 6.28);
    g.fill();
  }
  for (let i = 0; i < 7; i++) {
    g.strokeStyle = `rgba(0,0,0,${0.12 + r() * 0.1})`;
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    let y = r() * 256;
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      y += (r() - 0.5) * 10;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Ficha bibliográfica o rótulo de museo sobre cartulina pergamino.
export function cardTexture(lines, w, h, ppu = 260) {
  const W = Math.min(2048, Math.round(w * ppu));
  const H = Math.min(2048, Math.round(h * ppu));
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.fillStyle = "#e4d7b6";
  g.fillRect(0, 0, W, H);
  const r = mulberry32(W * 7 + H);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(90,70,40,${0.02 + r() * 0.05})`;
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
  }
  const grd = g.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.2,
    W / 2,
    H / 2,
    Math.max(W, H) * 0.75,
  );
  grd.addColorStop(0, "rgba(0,0,0,0)");
  grd.addColorStop(1, "rgba(80,55,20,0.28)");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(122,40,30,0.55)";
  g.lineWidth = Math.max(2, H * 0.006);
  g.beginPath();
  g.moveTo(W * 0.06, H * 0.2);
  g.lineTo(W * 0.94, H * 0.2);
  g.stroke();
  const pad = W * 0.07;
  let y = 0;
  for (const L of lines) {
    const size = Math.round(H * (L.size || 0.08));
    const fam =
      L.font === "mono"
        ? "'Chronax Mono', monospace"
        : L.font === "sans"
          ? "'Chronax Sans', sans-serif"
          : "'Chronax Serif', serif";
    g.font = `${L.italic ? "italic " : ""}${L.weight || 500} ${size}px ${fam}`;
    g.fillStyle = L.color || "#2a2118";
    y = L.y != null ? L.y * H : y + size * (L.lead || 1.25);
    // ajuste de línea simple
    const words = L.t.split(" ");
    let cur = "";
    const out = [];
    for (const wd of words) {
      const test = cur ? cur + " " + wd : wd;
      if (g.measureText(test).width > W - pad * 2 && cur) {
        out.push(cur);
        cur = wd;
      } else cur = test;
    }
    out.push(cur);
    out.forEach((ln, j) => {
      g.fillText(ln, pad, y + j * size * 1.12);
    });
    y += (out.length - 1) * size * 1.12;
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function makeCard(lines, { w = 2.6, h = 1.6 } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: cardTexture(lines, w, h),
    roughness: 0.9,
    transparent: true,
    emissive: 0xffffff,
    emissiveIntensity: 0.32,
  });
  mat.emissiveMap = mat.map;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), mat);
  m.castShadow = true;
  g.add(m);
  g.userData = {
    card: true,
    setOpacity(o) {
      mat.opacity = o;
      g.visible = o > 0.003;
    },
  };
  return g;
}

// Documento con bisagra en el borde izquierdo: open(k) lo abre hacia la cámara.
export function makeDoc(tex, { w = 2.4, h = 3.2, paper = true } = {}) {
  const pivot = new THREE.Group();
  const p = makePhoto(tex, { w, h, frame: 0.05, paper });
  p.position.x = w / 2;
  pivot.add(p);
  pivot.userData = {
    photo: p,
    setOpacity: (o) => {
      p.userData.setOpacity(o);
      pivot.visible = o > 0.003;
    },
    open(k) {
      pivot.rotation.y = -(1 - k) * 1.45;
    },
  };
  return pivot;
}
