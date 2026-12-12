// Sonda de eventos para el diseño sonoro: recorre el mundo 3D a 30 fps sin dibujar
// y anota cuándo aparecen bloques, fotos, fichas y documentos, cuándo se mueven los bloques
// y la velocidad de la cámara. Escribe src/generated/events.json.
// uso: node build/probe_events.mjs http://127.0.0.1:8765/build/harness.html
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { ROOT } from "./timing.mjs";

const url = process.argv[2] || "http://127.0.0.1:8765/build/harness.html";
const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.goto(url);
await page.evaluate(() => window.ready);
const out = await page.evaluate(() => {
  const w = window.world;
  const tracked = [];
  w.scene.traverse((o) => {
    const u = o.userData;
    if (!u || typeof u.setOpacity !== "function") return;
    let kind = null;
    if (u.isBlock) kind = "block";
    else if (u.photo) kind = "photo";
    else if (typeof u.open === "function") kind = "doc";
    else if (u.card) kind = "card";
    if (!kind) return;
    const rec = { kind, text: u.text || "", op: 0, open: 0, pos: null };
    const f = u.setOpacity;
    u.setOpacity = (v) => {
      rec.op = v;
      f(v);
    };
    if (kind === "doc") {
      const g = u.open;
      u.open = (k) => {
        rec.open = k;
        g(k);
      };
    }
    rec.obj = o;
    tracked.push(rec);
  });
  const fps = 30;
  const N = Math.round(w.total * fps);
  const ev = [];
  const cam = [];
  const prev = tracked.map(() => ({ op: 0, open: 0, x: 0, y: 0, z: 0, moving: false }));
  const v = new w.camera.position.constructor();
  let cp = null;
  for (let i = 0; i <= N; i++) {
    const t = i / fps;
    w.update(t);
    const p = w.camera.position;
    if (cp) cam.push(+(Math.hypot(p.x - cp.x, p.y - cp.y, p.z - cp.z) * fps).toFixed(3));
    cp = { x: p.x, y: p.y, z: p.z };
    tracked.forEach((r, j) => {
      const q = prev[j];
      r.obj.getWorldPosition(v);
      if (q.op < 0.35 && r.op >= 0.35) ev.push({ t, type: r.kind + "-in", text: r.text });
      if (r.kind === "doc" && q.open < 0.3 && r.open >= 0.3)
        ev.push({ t, type: "doc-open", text: r.text });
      if (i > 0 && r.kind === "block" && r.op > 0.5 && q.op > 0.5) {
        const sp = Math.hypot(v.x - q.x, v.y - q.y, v.z - q.z) * fps;
        const moving = sp > 0.9;
        if (moving && !q.moving)
          ev.push({ t, type: "block-move", text: r.text, sp: +sp.toFixed(2) });
        q.moving = moving;
      }
      q.op = r.op;
      q.open = r.open;
      q.x = v.x;
      q.y = v.y;
      q.z = v.z;
    });
  }
  return {
    fps,
    total: w.total,
    counts: tracked.reduce((a, r) => ((a[r.kind] = (a[r.kind] || 0) + 1), a), {}),
    events: ev,
    camSpeed: cam,
  };
});
await browser.close();
fs.writeFileSync(path.join(ROOT, "src/generated/events.json"), JSON.stringify(out));
const byType = {};
out.events.forEach((e) => (byType[e.type] = (byType[e.type] || 0) + 1));
console.log("objetos", out.counts, "eventos", byType);
