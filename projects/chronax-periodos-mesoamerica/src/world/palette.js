// Paleta: negro obsidiana, dorado envejecido, verde jade, terracota, beige pergamino, blanco marfil.
export const C = {
  obsidian: 0x0a0a0c,
  obsidian2: 0x141417,
  obsidian3: 0x1d1c20,
  gold: 0xb8913a,
  goldHi: 0xe0be6a,
  jade: 0x2f7d6d,
  jadeHi: 0x4fa892,
  terracotta: 0xb5583a,
  parchment: 0xe2d4b3,
  ivory: 0xf6f1e4,
};
export const CSS = {
  gold: "#c9a24a",
  goldHi: "#e6c675",
  jade: "#5fb39c",
  terracotta: "#c8694a",
  parchment: "#e2d4b3",
  ivory: "#f6f1e4",
  dim: "rgba(246,241,228,0.62)",
};

// Acento por posición ordinal dentro de un esquema (no implica equivalencias entre esquemas).
export function accentFor(i, n) {
  const stops = [C.terracotta, C.gold, C.jade];
  const x = n <= 1 ? 0 : i / (n - 1);
  const seg = Math.min(1, Math.floor(x * 2));
  const k = x * 2 - seg;
  const a = stops[seg];
  const b = stops[Math.min(2, seg + 1)];
  const mix = (ca, cb) => Math.round(ca + (cb - ca) * k);
  return (
    (mix((a >> 16) & 255, (b >> 16) & 255) << 16) |
    (mix((a >> 8) & 255, (b >> 8) & 255) << 8) |
    mix(a & 255, b & 255)
  );
}
export const hex = (c) => "#" + c.toString(16).padStart(6, "0");
