"""Música original para CHRONAX · Occidente: una cama instrumental lenta en re eólico.

Se escribe nota por nota con las voces de earshot (string_pad, warm_pad, air_pad, drone, harp, felt_piano) y se
alinea con los cambios de escena de narracion/timeline.json. No pretende reconstruir música prehispánica: es una
cama documental contemporánea.

    python3 scripts/compose_music.py            # escribe assets/music/cama_original.wav (estéreo, 48 kHz, sin ducking)

La mezcla bajo la voz (ducking y loudness) la hace scripts/mix_audio.py.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from earshot.forge import dsp
from earshot.synth import space, voices

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
WARM, CELLO, DRONE = 0.12, 0.45, 0.22       # pad analógico apenas audible; el bajo lo llevan las cuerdas
TL = json.load(open(os.path.join(ROOT, 'narracion', 'timeline.json')))
TOTAL = TL['total']
S = {s['id']: s for s in TL['scenes']}

# acordes: bajo (voz drone) y voces superiores (string_pad); voicings cercanos entre sí
CH = {
    'Dm9': ('D2', ['D3', 'A3', 'E4', 'F4']),
    'Dm': ('D2', ['D3', 'A3', 'D4', 'F4']),
    'Bbmaj7': ('A#1', ['D3', 'A3', 'D4', 'F4']),
    'Bb': ('A#1', ['D3', 'F3', 'A#3', 'D4']),
    'F/A': ('A1', ['C3', 'A3', 'C4', 'F4']),
    'F': ('F1', ['C3', 'A3', 'C4', 'F4']),
    'C': ('C2', ['C3', 'G3', 'C4', 'E4']),
    'Csus2': ('C2', ['C3', 'G3', 'D4', 'E4']),
    'Gm7': ('G1', ['D3', 'A#3', 'D4', 'F4']),
    'Gm': ('G1', ['D3', 'G3', 'A#3', 'D4']),
    'Asus4': ('A1', ['E3', 'A3', 'D4', 'E4']),
    'A': ('A1', ['E3', 'A3', 'C#4', 'E4']),
}


def t(scene, off=0.0):
    return S[scene]['start'] + off


# (inicio en s, acorde). Cada acorde dura hasta el siguiente.
PROG = [
    (0.0, 'Dm9'), (t('s01', 4.6), 'Bbmaj7'),
    (t('s02'), 'F/A'), (t('s02', 5.0), 'Csus2'),
    (t('s03'), 'Dm'), (t('s03', 4.2), 'Bbmaj7'),
    (t('s04'), 'Gm7'), (t('s04', 4.4), 'Bb'), (t('s04', 8.8), 'Dm9'),
    (t('s05'), 'F'), (t('s05', 5.2), 'Csus2'),
    (t('s06'), 'Gm'), (t('s06', 4.0), 'Bbmaj7'), (t('s06', 7.6), 'Asus4'), (t('s06', 9.6), 'A'),
    (t('s07'), 'Dm'), (t('s07', 5.0), 'Bbmaj7'),
    (t('s08'), 'F/A'), (t('s08', 4.4), 'C'), (t('s08', 8.8), 'Dm9'),
    (t('s09'), 'Gm7'), (t('s09', 4.8), 'Bb'), (t('s09', 9.6), 'Asus4'), (t('s09', 12.0), 'A'),
    (t('s10'), 'Dm9'), (t('s10', 3.8), 'Bbmaj7'), (t('s10', 6.6), 'Dm9'),
]

# las voces grabadas (harp, felt_piano) leen como MIDI cualquier altura bajo 128 Hz: el arpa empieza en C3
# figuras de arpa (arpegios lentos) y notas sueltas de piano de fieltro: (tiempo, voz, notas, separación, vel)
ORN = [
    (t('s01', 1.2), 'felt_piano', ['A4'], 0, 0.30),
    (t('s01', 3.0), 'felt_piano', ['F4'], 0, 0.26),
    (t('s01', 5.2), 'felt_piano', ['D5'], 0, 0.24),
    (t('s02', 0.4), 'harp', ['C3', 'A3', 'C4', 'F4'], 0.32, 0.34),
    (t('s02', 5.4), 'harp', ['C3', 'G3', 'D4', 'E4'], 0.32, 0.30),
    (t('s04', 0.5), 'harp', ['D3', 'G3', 'A#3', 'F4'], 0.36, 0.32),
    (t('s04', 4.8), 'harp', ['D3', 'A#3', 'F4'], 0.36, 0.28),
    (t('s04', 9.2), 'harp', ['D3', 'A3', 'E4', 'F4'], 0.36, 0.28),
    (t('s05', 0.6), 'felt_piano', ['C5'], 0, 0.22),
    (t('s05', 5.6), 'felt_piano', ['G4'], 0, 0.22),
    (t('s07', 0.8), 'harp', ['D3', 'A3', 'F4', 'A4'], 0.28, 0.30),
    (t('s07', 5.4), 'harp', ['D3', 'A#3', 'F4', 'A4'], 0.28, 0.28),
    (t('s08', 0.5), 'harp', ['C3', 'A3', 'C4', 'F4'], 0.34, 0.28),
    (t('s08', 9.2), 'harp', ['D3', 'A3', 'E4', 'F4'], 0.34, 0.26),
    (t('s09', 0.6), 'felt_piano', ['D5'], 0, 0.22),
    (t('s09', 5.2), 'felt_piano', ['F4'], 0, 0.20),
    (t('s10', 0.6), 'felt_piano', ['A4'], 0, 0.28),
    (t('s10', 2.2), 'felt_piano', ['F4'], 0, 0.25),
    (t('s10', 4.2), 'felt_piano', ['E4'], 0, 0.24),
    (t('s10', 6.8), 'felt_piano', ['D4'], 0, 0.26),
]


def place(buf, y, at, gain=1.0, pan=0.0):
    i = int(round(at * SR))
    if i >= len(buf):
        return
    y = y if y.ndim == 2 else np.stack([y, y], 1)
    n = min(len(y), len(buf) - i)
    l = np.cos((pan + 1) * np.pi / 4) * np.sqrt(2)
    r = np.sin((pan + 1) * np.pi / 4) * np.sqrt(2)
    buf[i:i + n, 0] += y[:n, 0] * gain * l
    buf[i:i + n, 1] += y[:n, 1] * gain * r


def env_in(y, secs):
    n = min(len(y), int(secs * SR))
    if n > 1:
        y = y.copy()
        y[:n] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n)))[:, None]
    return y


def main():
    n = int((TOTAL + 0.5) * SR)
    pads = np.zeros((n, 2))
    low = np.zeros((n, 2))
    orn = np.zeros((n, 2))
    seed = 11
    bounds = [p[0] for p in PROG[1:]] + [TOTAL + 1.5]
    for (start, name), end in zip(PROG, bounds):
        bass, upper = CH[name]
        dur = (end - start) + 1.2
        for k, p in enumerate(upper):
            seed += 1
            y = voices.play('string_pad', p, vel=0.42, dur=dur, r=dsp.rng(seed))
            place(pads, env_in(y, 0.9), max(0.0, start - 0.35), gain=0.55, pan=(-0.45, -0.15, 0.15, 0.45)[k])
        seed += 1
        w = voices.play('warm_pad', upper[1], vel=0.35, dur=dur, r=dsp.rng(seed))
        place(pads, env_in(w, 1.2), max(0.0, start - 0.35), gain=WARM)
        seed += 1
        cello = bass[:-1] + str(int(bass[-1]) + 1)          # el bajo una octava arriba, en cuerdas
        c = voices.play('string_pad', cello, vel=0.45, dur=dur, r=dsp.rng(seed))
        place(low, env_in(c, 1.0), max(0.0, start - 0.4), gain=CELLO)
        seed += 1
        d = voices.play('drone', bass, vel=0.5, dur=dur, r=dsp.rng(seed))
        place(low, env_in(d, 1.4), max(0.0, start - 0.5), gain=DRONE)
    # aire alto en apertura, Posclásico y cierre
    for at, p, dur in ((0.0, 'A4', 9.0), (t('s06'), 'D5', 10.0), (t('s10'), 'A4', 9.5)):
        seed += 1
        a = voices.play('air_pad', p, vel=0.3, dur=dur, r=dsp.rng(seed))
        place(pads, env_in(a, 2.0), at, gain=0.22)
    for at, voice, notes, gap, vel in ORN:
        for k, p in enumerate(notes):
            seed += 1
            y = voices.play(voice, p, vel=vel, r=dsp.rng(seed))
            place(orn, y, at + k * gap, gain=0.9, pan=(-0.3 + 0.2 * k) if voice == 'harp' else 0.1)
    pads = space.room(pads, 'hall', amount=0.5)[:n]
    orn = space.room(orn, 'hall', amount=0.7)[:n]
    low = dsp.butter(low, 'low', 900.0, order=2)
    mix = pads + orn * 0.8 + low * 0.9
    # entrada y salida
    fi = int(1.5 * SR)
    mix[:fi] *= np.linspace(0, 1, fi)[:, None]
    fo_start = int((TOTAL - 3.2) * SR)
    fo_end = int(TOTAL * SR)
    mix[fo_start:fo_end] *= np.linspace(1, 0, fo_end - fo_start)[:, None] ** 1.5
    mix[fo_end:] = 0
    mix = mix[:int(round(TOTAL * SR))]
    mix /= np.abs(mix).max() / 0.7
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'assets', 'music', 'cama_original.wav')
    sf.write(out, mix.astype(np.float32), SR, subtype='PCM_24')
    print(out, round(len(mix) / SR, 3), 's')


if __name__ == '__main__':
    sys.exit(main())
