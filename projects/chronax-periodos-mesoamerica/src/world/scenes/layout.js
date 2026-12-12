// Posición de cada columna a lo largo de la galería (eje x). La cámara avanza hacia +x.
export const X = {
  s01: -16,
  gamio: 0,
  spinden: 6.8,
  vaillant: 15.2,
  caso42: 23.4,
  caso52: 29.8,
  wjm: 38.0,
  bernal: 46.4,
  casoGhost: 52.2,
  ekholm: 60.2,
  map: 60.2,
  bench: 66.4,
  strong: 69.8,
  ruler8: 74.0,
  wauchope: 80.2,
  coe: 88.2,
  coeSE: 94.6,
  pina55: 101.2,
  pina60: 106.4,
  pina62: 111.6,
  pina67: 117.0,
};

// Cámara: encuadra un alto de mundo `h` centrado en (cx, cy) entre las filas top y bot de pantalla.
export function F(ctx, cx, cy, h, { cz = 0, yaw = 0, pitch = 0, top = 480, bot = 1122 } = {}) {
  return ctx.frame(cx, cy, cz, h, top, bot, yaw, pitch);
}
export function K(t, fr, e) {
  return e ? [t, fr[0], fr[1], e] : [t, fr[0], fr[1]];
}
