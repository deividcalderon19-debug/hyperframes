import { init } from "./main.js";

// Texturas: fotografías (assets/photos) y fragmentos del PDF (assets/docs).
export const PHOTOS = [
  "olmec_head",
  "teotihuacan",
  "tula",
  "gamio",
  "spinden_book",
  "vaillant_dig_48",
  "vaillant_dig_49",
  "vaillant_group",
  "teo_excav",
  "caso",
  "monte_alban",
  "uaxactun",
  "ekholm",
  "obj_pre",
  "obj_cla",
  "obj_post",
  "obj_olmec",
  "obj_maya",
  "coe",
  "pina_sign",
  "teotenango",
];
export const DOCS = ["doc_cover", "doc_946", "doc_vaillant", "doc_948", "doc_950", "doc_953"];

export function start(canvas, base = "assets/") {
  const photos = {};
  PHOTOS.forEach((k) => (photos[k] = `photos/${k}.jpg`));
  DOCS.forEach((k) => (photos[k] = `docs/${k}.jpg`));
  return init(canvas, { base, photos });
}

globalThis.ChronaxWorld = { start };
