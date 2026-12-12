// Calcula los tiempos de escena a partir de la narración (la voz es el reloj).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

// Duración de cada escena y desfase de la voz dentro de ella (segundos).
export const SCENE_PLAN = [
  { id: "s01", title: "¿Quién inventó los periodos de Mesoamérica?", dur: 15.5, vo: 0.5 },
  { id: "s02", title: "Manuel Gamio y Herbert Spinden", dur: 17.6, vo: 0.6 },
  { id: "s03", title: "George C. Vaillant", dur: 17.6, vo: 0.6 },
  { id: "s04", title: "Alfonso Caso y los horizontes culturales", dur: 14.5, vo: 0.6 },
  { id: "s05", title: "Wigberto Jiménez Moreno", dur: 14.6, vo: 0.6 },
  { id: "s06", title: "Ignacio Bernal", dur: 16.4, vo: 0.6 },
  { id: "s07", title: "Gordon Ekholm y la división tripartita", dur: 16.9, vo: 0.6 },
  { id: "s08", title: "El carbono 14 y Robert Wauchope", dur: 16.0, vo: 0.6 },
  { id: "s09", title: "Michael D. Coe", dur: 13.8, vo: 0.6 },
  // Pausa de 1,6 s antes de «En 1967» para dejar ver la propuesta de 1962.
  { id: "s10", title: "Román Piña Chan", dur: 20.4, vo: 0.6, gaps: [{ at: 11.2, add: 1.6 }] },
  { id: "s11", title: "Reflexión final", dur: 27.6, vo: 0.8 },
];

export function mediaDuration(file) {
  const out = execFileSync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "csv=p=0",
    file,
  ]);
  return parseFloat(String(out).trim());
}

export function computeTiming() {
  const narration = JSON.parse(fs.readFileSync(path.join(ROOT, "src/narration.json"), "utf8"));
  let t = 0;
  const scenes = SCENE_PLAN.map((p) => {
    const n = narration.find((x) => x.id === p.id);
    const words = JSON.parse(
      fs.readFileSync(path.join(ROOT, `assets/audio/vo/${p.id}.words.json`), "utf8"),
    );
    const display = n.display.split(/\s+/);
    if (display.length !== words.length)
      throw new Error(`${p.id}: ${display.length} palabras vs ${words.length} marcas`);
    const voDur = mediaDuration(path.join(ROOT, `assets/audio/vo/${p.id}.mp3`));
    const gaps = p.gaps || [];
    const shift = (t) => gaps.reduce((acc, g) => acc + (t >= g.at ? g.add : 0), 0);
    const extra = gaps.reduce((a, g) => a + g.add, 0);
    if (p.vo + voDur + extra > p.dur + 0.05)
      throw new Error(
        `${p.id}: la voz (${(p.vo + voDur).toFixed(2)} s) excede la escena (${p.dur} s)`,
      );
    const scene = {
      id: p.id,
      title: p.title,
      start: +t.toFixed(3),
      dur: p.dur,
      vo: p.vo,
      voDur: +voDur.toFixed(3),
      gaps,
      words: words.map((w, i) => ({
        text: display[i],
        start: +(p.vo + w.start + shift(w.start)).toFixed(3),
        end: +(p.vo + w.end + shift(w.start)).toFixed(3),
      })),
    };
    t += p.dur;
    return scene;
  });
  return { total: +t.toFixed(3), scenes };
}

if (process.argv[1] && process.argv[1].endsWith("timing.mjs")) {
  const T = computeTiming();
  fs.mkdirSync(path.join(ROOT, "src/generated"), { recursive: true });
  fs.writeFileSync(
    path.join(ROOT, "src/generated/timing.js"),
    "export const TIMING = " + JSON.stringify(T, null, 1) + ";\n",
  );
  console.log("total", T.total);
  for (const s of T.scenes)
    console.log(s.id, s.start, s.dur, s.words.map((w, i) => `${i}:${w.text}@${w.start}`).join(" "));
}
