# Teotihuacan: nacimiento, esplendor y caída de una gran ciudad

Microdocumental vertical (1080 × 1920, 30 fps, 105 s) basado en *Teotihuacan* (2009), de Eduardo Matos Moctezuma. Fuentes, licencias y criterios de las reconstrucciones en [CREDITS.md](CREDITS.md).

## Estructura

- `index.html`: composición raíz; monta tres subcomposiciones y las tres pistas de audio.
- `compositions/world.html`: escenas 3D con three.js (ciudad, mapas de la cuenca y de Mesoamérica, fotografías con profundidad y piezas del Met).
- `compositions/overlays.html`: títulos, fechas, cifras, fichas de crédito y cierre.
- `compositions/captions.html`: subtítulos, generados por `production/make_captions.py`.
- `assets/`: audio mezclado, fotografías, mapas, tipografías y bibliotecas.
- `production/`: scripts que generan la narración, el audio, los mapas, los recortes y las cámaras de los mapas.

## Regenerar

Requisitos de Python: `numpy`, `scipy`, `soundfile`, `pillow`, `onnxruntime`, `edge-tts`.

```bash
python3 production/tts_generate.py +2% -2Hz   # narración (voz es-MX-DaliaNeural) y tiempos por palabra
python3 production/make_audio.py              # voz, música y ambientes en assets/audio/
python3 production/make_captions.py           # subtítulos
python3 production/dem_fetch.py && python3 production/make_maps.py   # relieve y mapas
npx hyperframes check
bash production/render_chunks.sh              # render en tres tramos
bash production/assemble.sh                   # une los tramos y añade la mezcla de audio
```

`make_audio.py` lee los ambientes de `production/sfx_src/`, generados con earshot. Esa carpeta y los mosaicos de relieve no se versionan.
