"""Efectos de sonido y mezcla final de CHRONAX · Occidente.

1. Genera con earshot (sin red, sin muestras de terceros) cada efecto de sfx/cues.json y lo coloca en su tiempo.
2. Atenúa la música bajo la voz (ducking por la envolvente de la narración).
3. Escribe las tres pistas que usa la composición (assets/voice, assets/music, assets/sfx), ya niveladas, y una
   mezcla de referencia (exportaciones/mezcla_referencia.wav) para medir loudness y true peak.

    python3 scripts/sound_design.py
"""
import json
import os
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
CACHE = os.path.join(ROOT, 'sfx', 'render')


def load(path):
    x, sr = sf.read(path, always_2d=True)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    if sr != SR:
        x = resample_poly(x, SR, sr, axis=0)
    return x


def render(sound, dur=None, seed=1, pitch=None):
    name = sound.replace('/', '_') + (f'_{dur:g}s' if dur else '') + (f'_{pitch}' if pitch else '') + f'_s{seed}.wav'
    out = os.path.join(CACHE, name)
    if not os.path.exists(out):
        cmd = ['earshot', 'make', '--sound', sound, '--seed', str(seed), '-o', out]
        if dur:
            cmd += ['--dur', str(dur), '--no-loop']
        if pitch:
            cmd += ['--pitch', pitch]
        subprocess.run(cmd, check=True, capture_output=True)
    return load(out)


def db(x):
    return 10 ** (x / 20)


def place(buf, y, at, gain_db=0.0, fade_out=None):
    i = int(round(at * SR))
    if i < 0:
        y = y[-i:]
        i = 0
    n = min(len(y), len(buf) - i)
    if n <= 0:
        return
    y = y[:n] * db(gain_db)
    if fade_out:
        k = min(n, int(fade_out * SR))
        y[-k:] *= np.linspace(1, 0, k)[:, None]
    buf[i:i + n] += y


def envelope(x, attack=0.08, release=0.6):
    """envolvente de la voz (mono, en lineal) con ataque y relajación exponenciales, a 100 Hz"""
    hop = SR // 100
    m = np.abs(x).mean(1)
    frames = np.sqrt(np.add.reduceat(m ** 2, np.arange(0, len(m), hop)) / hop)
    a, r = np.exp(-1 / (attack * 100)), np.exp(-1 / (release * 100))
    out = np.zeros_like(frames)
    e = 0.0
    for k, v in enumerate(frames):
        c = a if v > e else r
        e = c * e + (1 - c) * v
        out[k] = e
    return np.repeat(out, hop)[:len(x)]


def lufs(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True)
    tail = r.stderr[r.stderr.rfind('Summary:'):]
    i = float(tail.split('I:')[1].split('LUFS')[0])
    tp = float(tail.split('Peak:')[1].split('dBFS')[0])
    return i, tp


def main():
    os.makedirs(CACHE, exist_ok=True)
    tl = json.load(open(os.path.join(ROOT, 'narracion', 'timeline.json')))
    total = tl['total']
    n = int(round(total * SR))
    cues = json.load(open(os.path.join(ROOT, 'sfx', 'cues.json')))

    voice = load(os.path.join(ROOT, 'narracion', 'CHRONAX_narracion_completa.wav'))[:n]
    voice = np.pad(voice, ((0, n - len(voice)), (0, 0)))
    music = load(os.path.join(ROOT, 'assets', 'music', 'cama_original.wav'))[:n]
    music = np.pad(music, ((0, n - len(music)), (0, 0)))

    sfx = np.zeros((n, 2))
    for c in cues['cues']:
        y = render(c['sound'], c.get('dur'), c.get('seed', 1), c.get('pitch'))
        at = c['at'] - c.get('anchor', 0.0)          # anchor: el punto del efecto que cae en `at` (p. ej. el final
        place(sfx, y, at, c['gain_db'], c.get('fade_out'))  # de un platillo invertido)

    # ducking: -9 dB bajo la voz, con relajación lenta para que la música vuelva en las pausas
    env = envelope(voice)
    thr = np.percentile(env[env > 1e-4], 30)
    duck = np.clip(env / thr, 0, 1)
    gain = db(-9.0 * duck)
    music_d = music * gain[:, None]

    # niveles relativos: la voz manda; música y efectos debajo
    v_gain, m_gain, s_gain = 1.0, db(cues['music_db']), db(cues['sfx_db'])
    mix = voice * v_gain + music_d * m_gain + sfx * s_gain

    os.makedirs(os.path.join(ROOT, 'exportaciones'), exist_ok=True)
    ref = os.path.join(ROOT, 'exportaciones', 'mezcla_referencia.wav')
    sf.write(ref, mix, SR, subtype='FLOAT')
    i, tp = lufs(ref)
    target = cues['target_lufs']
    g = target - i
    # true peak: si al subir a -14 LUFS el pico pasa de -1.2 dBTP, limitar con un compresor suave antes de normalizar
    print(f'mezcla previa: {i:.2f} LUFS, true peak {tp:.2f} dBTP, ganancia {g:+.2f} dB')
    stems = {
        'voice': (voice * v_gain, os.path.join(ROOT, 'assets', 'voice', 'narracion_mix.wav')),
        'music': (music_d * m_gain, os.path.join(ROOT, 'assets', 'music', 'musica_mix.wav')),
        'sfx': (sfx * s_gain, os.path.join(ROOT, 'assets', 'sfx', 'efectos_mix.wav')),
    }
    total_mix = np.zeros((n, 2))
    for k, (y, path) in stems.items():
        y = y * db(g)
        total_mix += y
        stems[k] = (y, path)
    peak_lin = np.abs(total_mix).max()
    print('pico de muestra tras ganancia', round(20 * np.log10(peak_lin), 2), 'dBFS')
    for k, (y, path) in stems.items():
        sf.write(path, y.astype(np.float32), SR, subtype='PCM_24')
        print(k, path)
    sf.write(ref, total_mix.astype(np.float32), SR, subtype='PCM_24')
    i2, tp2 = lufs(ref)
    print(f'mezcla final: {i2:.2f} LUFS integrado, true peak {tp2:.2f} dBTP')
    json.dump({'integrated_lufs': i2, 'true_peak_dbtp': tp2, 'gain_db': g},
              open(os.path.join(ROOT, 'sfx', 'mezcla_medida.json'), 'w'), indent=2)


if __name__ == '__main__':
    sys.exit(main())
