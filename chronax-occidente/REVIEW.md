# REVIEW · CHRONAX, El Occidente de México

## Decisiones de dirección

- Un solo relieve del Occidente (teselas Terrarium a z9) sostiene las escenas 2, 3, 6, 8 y 9. La cámara se mueve sobre él sin cortes de mapa a mapa, así que el espectador no pierde la ubicación entre el Clásico y el Posclásico. México (z6) abre la escena 1 y Pátzcuaro (z11) entra en la 9 con un cambio de escala que coincide en el cuadro.
- Las páginas 105 y 196 del *Atlas* aparecen escaneadas, en tinta clara y alineadas sobre el relieve, unos segundos antes de que entren las zonas redibujadas. Así se ve de dónde sale cada contorno.
- Las piezas se presentan recortadas, sobre un piso iluminado, con la atribución del museo. Las fotografías de sitios entran como copias impresas o como fondo.
- Los subtítulos van en caja oscura, con palabras clave en dorado, y se iluminan palabra por palabra según las marcas de la síntesis.
- Lo que no se hizo: la secuencia de trabajo del metal (el capítulo no la describe) y la copia del estilo del reel de referencia (Instagram no se pudo abrir).

## Qué se midió y qué solo se miró

- `check --json`: pasa. Lint, runtime y layout sin errores; contraste y craft sin advertencias. Queda una advertencia de lint, que se explica abajo.
- Encuadre: rótulos y títulos dentro de la zona segura común a TikTok, Reels y Shorts (y 288–1248; x 120–888 arriba de y 840 y x 120–780 abajo). Solo los créditos quedan fuera y están marcados con `data-layout-ignore`.
- Audio: la mezcla final se midió en −14.00 LUFS integrados, con pico real de −1.3 dBTP. Además se comprobó en el stem de efectos que cada pico cae donde indica `sfx/cues.json`. La música se revisó con los descriptores de escucha de earshot. Nadie la ha escuchado con oídos humanos.
- Sincronía: los rótulos y los efectos están atados a las marcas de palabra de la narración (`narracion/timeline.json`). Se revisaron a ojo con `snapshot --review` (comienzo y mitad de cada escena, cada corte y hoja a 360 px) y con capturas puntuales en los momentos corregidos.

## Lo más débil

- t=45.1–45.7 s · s05 · la planta se acuesta sobre la fotografía de Guachimontones y durante medio segundo ambas se ven lavadas. Con más tiempo, la planta se desvanecería antes de que la foto alcance opacidad plena.
- t=99.68–99.9 s · corte s09→s10 · el cierre abre desde negro durante unos 0.2 s antes de que entre el cielo de Pátzcuaro. Funciona como una pausa, pero no fue diseñado así; se puede hacer que el fondo esté visible desde el cuadro 0.
- t=51.0–53.9 s · s06 · la regla de tiempo ocupa una franja estrecha en un cuadro casi vacío. Es legible, pero es el tramo con menos imagen.
- t=77–80 s · s08 · entre «señoríos» y el primer sitio solo están el título y el mapa.
- A 360 px de ancho, los rótulos de 28 px se leen al límite. Los créditos de 19 px no se leen en un teléfono; están repetidos en `fuentes/registro_fuentes.md`.

## Advertencias que se mantienen

- `composition_file_too_large` en `compositions/captions.html`: el ensamblador lo genera con un bloque por grupo de subtítulos (572 líneas). Dividirlo no cambia nada en el render.
- Créditos de imágenes a 19 px y algunos por debajo de y 1248: son letra pequeña de atribución, no texto de lectura, y llevan `data-layout-ignore`.

## Para el siguiente cambio

Las escenas se editan en `escenas/sXX.html` y se ensamblan con `python3 scripts/build_compositions.py`. Los archivos de `compositions/` y el `index.html` se generan; no conviene editarlos a mano. El audio se rehace con `python3 scripts/sound_design.py` después de tocar `sfx/cues.json`.

El MP4 final no está en git porque supera los 100 MB. Se reconstruye desde esta carpeta con `npx hyperframes render -o exportaciones/CHRONAX_Occidente_Clasico_Posclasico.mp4 --fps 30 --quality delivery --strict` (unos 7 minutos aquí; 138 MB, unos 10 Mbps). La portada se regenera con `node scripts/render_portada.cjs`.
