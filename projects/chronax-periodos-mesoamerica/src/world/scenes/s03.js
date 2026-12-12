import * as THREE from "three";
import { X, F, K } from "./layout.js";
import {
  cue,
  win,
  photo,
  doc,
  header,
  headerIn,
  columnBlocks,
  riseIn,
  pulse,
  prog,
  ease,
  mulberry32,
} from "./common.js";
import { makeSherd, earthTexture } from "../props.js";

// Escena 3: fotografías de las excavaciones de Vaillant; tiestos que se ordenan por tipo
// y se convierten en las cinco etapas de su tabla de 1941.
export default function s03(ctx) {
  const { scene, T } = ctx;
  const x0 = X.vaillant;
  const dig1 = photo(ctx, "vaillant_dig_48", {
    x: x0 - 4.6,
    y: 4.6,
    z: -3.0,
    w: 3.2,
    h: 2.3,
    caption: "Excavaciones de Vaillant, 1932 · SMVK",
  });
  const dig2 = photo(ctx, "vaillant_dig_49", { x: x0 - 1.0, y: 6.6, z: -3.8, w: 2.8, h: 2.1 });
  const teo = photo(ctx, "teo_excav", {
    x: x0 + 2.6,
    y: 4.0,
    z: -3.4,
    w: 3.0,
    h: 2.2,
    caption: "Teotihuacan, 1932 · SMVK",
  });
  const grp = photo(ctx, "vaillant_group", {
    x: x0 + 4.3,
    y: 6.9,
    z: -2.2,
    w: 3.0,
    h: 2.2,
    caption: "Teotihuacan, 1932: «Dr. G. C.» Vaillant con un grupo · SMVK",
  });

  const dv = doc(ctx, "doc_vaillant", { x: x0 - 4.4, y: 1.5, z: 1.7, w: 2.8, h: 1.57, ry: 0.28 });
  const blocks = columnBlocks(scene, "vaillant", { x: x0, base: 0.3, w: 5.0, h: 0.8, gap: 0.08 });
  const head = header(scene, "vaillant", { x: x0, y: 5.4, w: 5.2 });

  // Tiestos: cinco tipos cerámicos, dispersos en el piso frente a la columna.
  const R = mulberry32(5);
  const typeCol = [0x6e4b33, 0x9a6a42, 0xc27a44, 0xb39a7a, 0x3a2a22];
  const trayMat = new THREE.MeshStandardMaterial({
    map: earthTexture(77, "#8a7356", "220,200,160"),
    roughness: 1,
    transparent: true,
  });
  const tray = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.06, 3.2), trayMat);
  tray.position.set(x0, 0.03, 2.55);
  tray.receiveShadow = true;
  scene.add(tray);
  const sherds = [];
  for (let i = 0; i < 35; i++) {
    const ty = i % 5;
    const s = makeSherd(300 + i, typeCol[ty], 0.5);
    s.userData.type = ty;
    s.userData.a = new THREE.Vector3(x0 - 2.7 + R() * 5.4, 0.16, 1.3 + R() * 2.5);
    const col = Math.floor(i / 5);
    s.userData.b = new THREE.Vector3(x0 - 2.4 + col * 0.8, 0.16, 1.35 + ty * 0.6);
    s.userData.c = blocks[ty].userData.home
      .clone()
      .add(new THREE.Vector3(-1.8 + col * 0.6, 0, 0.55));
    s.userData.rot = s.rotation.clone();
    s.userData.setOpacity(0);
    scene.add(s);
    sherds.push(s);
  }

  const tGeorge = cue(T, "George");
  const tEstr = cue(T, "estratigráficas");
  const t41 = cue(T, "1941");
  const tCinco = cue(T, "cinco");

  const cam = [
    K(1.0, F(ctx, x0 - 1.2, 4.9, 6.6, { cz: -3, yaw: -0.08, pitch: 0.05 })),
    K(
      tGeorge - 0.2,
      F(ctx, x0 + 0.6, 5.2, 6.2, { cz: -3, yaw: 0.05, pitch: 0.05 }),
      ease.inOutSine,
    ),
    K(tGeorge + 2.4, F(ctx, x0 + 3.6, 5.23, 6.1, { cz: -2.6, yaw: 0.1, pitch: 0.04 }), ease.inOut),
    K(tEstr, F(ctx, x0 + 0.2, 0.4, 4.6, { cz: 2.4, yaw: 0.0, pitch: 0.86 }), ease.inOut),
    K(t41, F(ctx, x0 + 0.1, 0.5, 4.2, { cz: 2.3, yaw: 0.05, pitch: 0.8 }), ease.inOutSine),
    K(t41 + 2.0, F(ctx, x0, 3.0, 7.0, { yaw: 0.02, pitch: 0.12 }), ease.inOut),
    K(T.dur - 0.5, F(ctx, x0 + 0.2, 3.0, 6.6, { yaw: 0.06, pitch: 0.08 }), ease.inOutSine),
  ];

  function update(lt) {
    const dim = 1 - 0.7 * ease.inOut(prog(lt, t41, 1.0));
    trayMat.opacity = win(lt, tGeorge + 2.2, T.dur + 0.9, 0.8);
    tray.visible = trayMat.opacity > 0.003;
    dig1.userData.setOpacity(dim * win(lt, -0.6, T.dur + 0.9, 1.0));
    // Las dos fotos altas se retiran cuando la cámara vuelve a la columna (quedarían bajo la regla).
    const away = 1 - ease.inOut(prog(lt, t41 + 0.6, 0.9));
    dig2.userData.setOpacity(away * dim * win(lt, -0.2, T.dur + 0.9, 1.0));
    teo.userData.setOpacity(dim * win(lt, 0.6, T.dur + 0.9, 1.0));
    grp.userData.setOpacity(away * dim * win(lt, tGeorge - 0.4, T.dur + 0.9, 0.8));
    const kSort = ease.inOut(prog(lt, tEstr - 0.3, 1.8));
    sherds.forEach((s, i) => {
      const { a, b, c, type } = s.userData;
      const kIn = ease.outCubic(prog(lt, tGeorge + 2.6 + (i % 7) * 0.08, 0.8));
      const kUp = ease.inOutQuad(prog(lt, t41 - 0.2 + type * 0.16, 1.1));
      const p = a.clone().lerp(b, kSort);
      p.lerp(c, kUp);
      p.y += Math.sin(kUp * Math.PI) * 0.8;
      s.position.copy(p);
      s.rotation.set(
        s.userData.rot.x * (1 - kSort * 0.7),
        s.userData.rot.y,
        s.userData.rot.z * (1 - kSort * 0.7),
      );
      s.userData.setOpacity(kIn * (1 - prog(lt, t41 + 0.8 + type * 0.16, 0.4)));
    });
    blocks.forEach((b, i) => {
      riseIn(b, lt, t41 + 0.5 + i * 0.16, 0.6, -0.2);
      b.userData.setGlow(0.8 * pulse(lt, tCinco - 0.1 + i * 0.09, 1.0));
    });
    headerIn(head, lt, t41 + 0.2);
    dv.userData.setOpacity(win(lt, t41 - 0.4, T.dur + 0.9, 0.5));
    dv.userData.open(ease.outCubic(prog(lt, t41 - 0.2, 1.0)));
    return null;
  }
  return { cam, update };
}
