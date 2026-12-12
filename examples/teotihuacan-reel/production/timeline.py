"""Tiempos maestros del reel (segundos). Los usa la producción de audio y el
generador de subtítulos; index.html repite estos valores en sus data-start."""

FPS = 30
TOTAL = 105.0

# Inicio de cada escena. La escena 8 termina con la tarjeta final hasta TOTAL.
SCENES = [0.0, 8.95, 21.69, 32.93, 44.38, 57.27, 72.26, 87.81]
SCENE_END = SCENES[1:] + [TOTAL]

# Cada archivo de narración se coloca 0.20 s después del inicio de su escena
# (la voz empieza 0.10 s dentro del archivo, así que se oye a los 0.30 s).
VOICE_OFFSET = 0.20
VOICE_AT = [s + VOICE_OFFSET for s in SCENES]
