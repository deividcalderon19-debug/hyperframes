# ¿Cómo surgieron los periodos de Mesoamérica?

Reel documental vertical para Chronax (1080 × 1920, 30 fps, 190,9 s). La fuente es Wigberto Jiménez Moreno, «Mesoamérica», _Enciclopedia de México_, t. VIII, 1975.

El video es una composición de [HyperFrames](https://hyperframes.heygen.com): HTML que se renderiza fotograma por fotograma. El mundo 3D (línea del tiempo, columnas de cada investigador, estratos, mapa, laboratorio) está escrito con Three.js y se dibuja desde el tiempo de cada fotograma, sin relojes ni bucles de animación. Encima van dos subcomposiciones con GSAP: la capa de títulos, regla de años y notas, y los subtítulos.

## Entregables

| Archivo                                        | Contenido                                                                                                             |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `renders/chronax_periodos_mesoamerica.mp4`     | Reel final (H.264, AAC 48 kHz). No está en git; se regenera con `npm run render:final`.                               |
| `deliverables/narracion.mp3` / `.wav`          | Sólo la voz, ya colocada en la línea de tiempo del video (incluye la pausa de la escena 10). El WAV no se sube a git. |
| `deliverables/subtitulos.srt`                  | Subtítulos sincronizados, 71 bloques de dos líneas como máximo.                                                       |
| `deliverables/portada.png` / `.jpg`            | Portada vertical 1080 × 1920.                                                                                         |
| `deliverables/audio/musica.m4a`, `efectos.m4a` | Música y efectos por separado.                                                                                        |
| `deliverables/FUENTES_Y_LICENCIAS.md`          | Origen, autor y licencia de cada imagen, de los datos del mapa, de la voz y de las tipografías.                       |
| `assets/photos/`, `assets/docs/`               | Fotografías y fragmentos del PDF tal como entran al video.                                                            |

## Estructura

```
index.html                    composición raíz (generada)
compositions/overlay.html     títulos, regla 1900-1980, notas, cierre y créditos (generada)
compositions/captions.html    subtítulos palabra por palabra (generada)
src/narration.json            texto de cada escena: "display" (subtítulos) y "tts" (grafías para la voz)
src/world/data.js             esquemas de cada investigador con las denominaciones del PDF
src/world/scenes/s01…s11.js   las once escenas del mundo 3D
src/world/scenes/layout.js    posición de cada columna sobre la línea del tiempo
src/generated/                tiempos de la narración, eventos para el sonido y marcas (generados)
src/credits/                  metadatos de las imágenes descargadas
build/                        scripts de generación (ver abajo)
assets/                       fotos, fragmentos del PDF, relieve, audio, tipografías, bibliotecas
```

## Volver a renderizar

Requisitos: Node 22, Python 3 con `numpy`, `scipy` y `Pillow`, FFmpeg, y para la voz `edge-tts`. En esta carpeta:

```bash
npm install                       # three, esbuild y playwright (sólo para compilar y medir)
npm run build:world               # timing + assets/vendor/three.umd.js + assets/world/world.bundle.js
npm run build:html                # index.html, compositions/*.html, subtítulos SRT, src/generated/cues.json
npx hyperframes@0.10.36 lint
npx hyperframes@0.10.36 check     # lint, ejecución, diseño, movimiento, contraste y audio
npm run render:final              # renders/chronax_periodos_mesoamerica.mp4
```

Con WebGL por software (sin GPU) el render tarda unos 40 minutos en una máquina de 4 núcleos.

Si cambia el texto o la voz, el orden completo es:

1. Editar `src/narration.json`.
2. `python3 build/gen_tts.py . +6%` para regenerar las tomas de voz (`assets/audio/vo/`).
3. Ajustar duraciones en `SCENE_PLAN` de `build/timing.mjs` si alguna toma ya no cabe (el script avisa). Las pausas añadidas dentro de una escena se declaran con `gaps`, como la de 1,6 s antes de «En 1967» en la escena 10.
4. `npm run build:world` y `npm run build:html`.
5. Servir la carpeta (`python3 -m http.server 8765`) y correr `npm run build:events`: registra en `src/generated/events.json` cuándo aparece cada bloque, foto o documento y la velocidad de la cámara.
6. `npm run build:audio`: coloca la voz, sintetiza la música y los efectos, atenúa la música bajo la voz y normaliza la mezcla a −15 LUFS con pico real ≤ −1,5 dBTP (`assets/audio/mix.m4a`).
7. `npm run build:credits`, lint, check y render.

Para cambiar una nota en pantalla, editar `NOTES` en `build/gen_html.mjs`; cada nota se ancla a una palabra de la narración. Las columnas, sus rótulos y sus equivalencias están en `src/world/data.js` y en la escena correspondiente.

`build/harness.html` carga el mundo 3D fuera de HyperFrames y expone `renderAt(t)`; sirve para revisar una escena sin generar el video completo.

## Material de origen

Las fotos y los fragmentos del PDF ya procesados están en `assets/`, de modo que el render no necesita los originales. Para rehacerlos:

- `build/prepare_assets.py <fotos originales> <recortes del PDF> .` recorta y reduce cada imagen. Las fotos originales se descargan de las páginas que lista `deliverables/FUENTES_Y_LICENCIAS.md`. Los recortes del PDF salen de rasterizar sus páginas a 200 ppp y dividir cada página en columnas.
- `build/fetch_terrain.py <dir>` descarga las teselas de relieve y arma `h.npy`; `build/bake_map.py <dir>/h.npy assets/map` produce el relieve sombreado del mapa.
- `build/cover/portada.html` compone la portada sobre un fotograma del mundo 3D (`fondo.png`, t = 7,5 s); `node build/cover/shoot_cover.mjs <url de portada.html> deliverables/portada.png` la captura.

## Decisiones editoriales

- Los años distinguen presentación y publicación. En la regla superior, el círculo marca la propuesta y el rombo verde la publicación posterior; en el rótulo de la regla, el año de publicación aparece en el mismo verde (Caso 1952 → 1953, Ekholm 1950 → 1958, Strong 1949 → 1951, Jiménez Moreno 1942 → 1944).
- Las columnas sólo se alinean donde el PDF da una equivalencia: Bernal frente a Caso en la escena 6, con «Interregno» sin equivalente. En las demás escenas cada propuesta conserva su propia columna y su propia altura.
- Las fechas de Ekholm llevan una nota que aclara que corresponden a su tabla de 1950 y no necesariamente a las cronologías actuales. La escena 11 recuerda que son propuestas reseñadas en 1975 y que no todas siguen vigentes.
- A los investigadores complementarios (Armillas, Palerm, Olivé, Covarrubias, Sanders y Price, Weaver) sólo se les atribuye lo que el PDF dice de ellos; únicamente Strong tiene columna propia, con sus seis etapas.
