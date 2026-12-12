"""Banda sonora original del reel, sintetizada por código (sin muestras ajenas).

Produce en assets/audio/:
  voice.wav  la narración colocada en el tiempo maestro (48 kHz, -16 LUFS aprox.)
  music.wav  la música original, ya atenuada bajo la voz
  sfx.wav    ambientes y efectos (viento, agua, piedra, fuego), atenuados bajo la voz

Instrumentación: tambor grave de parche, tambor de hendidura de dos tonos, sonajas,
flauta de barro, caracol y pads de cuerdas sintéticas. Los ambientes vienen de
earshot (sonidos renderizados por código) en production/sfx_src/.
"""
import json, os, subprocess
import numpy as np
import soundfile as sf
from scipy import signal

from timeline import SCENES, SCENE_END, TOTAL, VOICE_AT

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "assets", "audio")
os.makedirs(OUT, exist_ok=True)
SR = 48000
N = int(TOTAL * SR)
rng = np.random.default_rng(20090)


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"])}


def m(name):
    """'D3' -> número MIDI."""
    return 12 * (int(name[-1]) + 1) + NOTE[name[:-1]]


def place(buf, x, t, gain=1.0, pan=0.0):
    """Suma x (mono o estéreo) en buf estéreo a partir de t segundos."""
    i = int(round(t * SR))
    if i >= len(buf):
        return
    if x.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        x = np.stack([x * l, x * r], 1)
    j = min(len(buf), i + len(x))
    if i < 0:
        x = x[-i:]
        i = 0
        j = min(len(buf), len(x))
    buf[i:j] += x[: j - i] * gain


def env_adsr(n, a, r, sustain=1.0):
    e = np.ones(n) * sustain
    na, nr = int(a * SR), int(r * SR)
    na = min(na, n)
    e[:na] = np.linspace(0, sustain, na) ** 1.5 if na else e[:na]
    if nr:
        nr = min(nr, n)
        e[-nr:] *= np.linspace(1, 0, nr) ** 2
    return e


def lowpass(x, fc, order=2):
    sos = signal.butter(order, min(fc, SR * 0.45), "low", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def bandpass(x, f1, f2, order=2):
    sos = signal.butter(order, [f1, min(f2, SR * 0.45)], "band", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def highpass(x, fc, order=2):
    sos = signal.butter(order, fc, "high", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


# ---------------------------------------------------------------- instruments

def saw_voice(freq, dur, cutoff, detune_cents=0.0, vib=0.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = freq * 2 ** (detune_cents / 1200) * (1 + vib * np.sin(2 * np.pi * 0.23 * t + rng.uniform(0, 6)))
    phase = np.cumsum(f) / SR + rng.uniform()
    H = max(1, int(min(cutoff * 1.6, 9000) / freq))
    tbl_n = 4096
    xs = np.arange(tbl_n) / tbl_n
    tbl = np.zeros(tbl_n)
    for h in range(1, H + 1):
        w = np.exp(-((h * freq) / cutoff) ** 2)  # pendiente suave tipo filtro
        tbl += w * np.sin(2 * np.pi * h * xs) / h
    idx = (phase % 1.0) * tbl_n
    i0 = idx.astype(int)
    frac = idx - i0
    return tbl[i0] * (1 - frac) + tbl[(i0 + 1) % tbl_n] * frac


def pad_chord(notes, dur, cutoff=1400, attack=2.0, release=2.5, gain=0.08):
    n = int(dur * SR)
    out = np.zeros((n, 2))
    for k, nm in enumerate(notes):
        f = midi(m(nm))
        for d, pan in ((-7, -0.6), (0, 0.0), (6, 0.6)):
            v = saw_voice(f, dur, cutoff, d, vib=0.0015)
            l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
            out[:, 0] += v * l
            out[:, 1] += v * r
    out *= env_adsr(n, attack, release)[:, None] * gain / np.sqrt(len(notes))
    return out


def flute(notes, cutoff=4000):
    """notes: lista de (inicio relativo, duración, nota). Flauta de barro: casi senoidal,
    con soplo y vibrato tardío."""
    end = max(s + d for s, d, _ in notes) + 1.0
    n = int(end * SR)
    out = np.zeros(n)
    for s, d, nm in notes:
        nn = int((d + 0.6) * SR)
        t = np.arange(nn) / SR
        f0 = midi(m(nm))
        vib_depth = 0.006 * np.clip((t - 0.35) / 0.5, 0, 1)
        f = f0 * (1 + vib_depth * np.sin(2 * np.pi * 5.1 * t)) * (1 - 0.012 * np.exp(-t / 0.06))
        ph = 2 * np.pi * np.cumsum(f) / SR
        tone = np.sin(ph) + 0.12 * np.sin(2 * ph + 0.5) + 0.04 * np.sin(3 * ph + 1.0)
        breath = bandpass(rng.standard_normal(nn), f0 * 0.8, f0 * 3.2) * 0.35
        e = env_adsr(nn, 0.09, 0.5) * (0.85 + 0.15 * np.exp(-t / 0.2))
        e[int(d * SR):] *= np.linspace(1, 0, nn - int(d * SR)) ** 2
        x = (tone + breath) * e
        i = int(s * SR)
        out[i:i + nn] += x[: max(0, min(nn, n - i))]
    return lowpass(out, cutoff) * 0.11


def drum_low(vel=1.0, f_start=120, f_end=52, decay=0.42):
    n = int(1.6 * SR)
    t = np.arange(n) / SR
    f = f_end + (f_start - f_end) * np.exp(-t / 0.035)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / decay)
    over = np.sin(2 * np.pi * np.cumsum(f * 1.58) / SR) * np.exp(-t / (decay * 0.35)) * 0.35
    thump = lowpass(rng.standard_normal(n), 900) * np.exp(-t / 0.018) * 0.6
    return (body + over + thump) * vel * 0.32


def slit_drum(high=True, vel=1.0):
    """Tambor de hendidura de dos lengüetas: parciales inarmónicas, ataque de madera."""
    n = int(0.7 * SR)
    t = np.arange(n) / SR
    f = midi(m("A3")) if high else midi(m("E3"))
    x = (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.22)
         + 0.45 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.07)
         + 0.18 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.03))
    click = highpass(rng.standard_normal(n), 1800) * np.exp(-t / 0.004) * 0.25
    return (x + click) * vel * 0.16


def rattle(vel=1.0, length=0.16):
    n = int((length + 0.1) * SR)
    out = np.zeros(n)
    grains = int(40 * length / 0.16)
    centers = np.clip(rng.normal(length * 0.45, length * 0.25, grains), 0, length)
    for c in centers:
        g = int(0.004 * SR)
        i = int(c * SR)
        out[i:i + g] += rng.standard_normal(g) * np.hanning(g) * rng.uniform(0.3, 1.0)
    return bandpass(out, 2500, 8500) * vel * 0.22


def conch(dur=3.6, note="Bb3"):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f0 = midi(m(note))
    bend = 2 ** ((-45 * np.exp(-t / 0.25) - 60 * np.clip((t - dur + 0.7) / 0.7, 0, 1)) / 1200)
    ph = np.cumsum(f0 * bend) / SR
    saw = 2 * (ph % 1.0) - 1
    x = bandpass(saw, 300, 700) * 0.9 + bandpass(saw, 1000, 1500) * 0.35
    x += bandpass(rng.standard_normal(n), 500, 2500) * 0.08
    return x * env_adsr(n, 0.6, 1.1) * 0.11


def reverb_ir(rt=3.0, length=3.6, seed=7):
    r = np.random.default_rng(seed)
    n = int(length * SR)
    t = np.arange(n) / SR
    ir = r.standard_normal((n, 2)) * np.exp(-6.9 * t / rt)[:, None]
    # se oscurece con el tiempo: mezcla de versión filtrada que crece
    dark = lowpass(ir, 2500)
    w = np.clip(t / 1.2, 0, 1)[:, None]
    ir = ir * (1 - w) + dark * w
    ir[: int(0.025 * SR)] = 0  # pre-delay
    for d, g in ((0.031, 0.5), (0.047, 0.4), (0.071, 0.3), (0.093, 0.25)):
        ir[int(d * SR), 0] += g
        ir[int((d + 0.006) * SR), 1] += g
    return ir / np.sqrt((ir ** 2).sum() / 2)


def convolve_st(x, ir):
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], 1)


# ---------------------------------------------------------------- the score
S = SCENES
music = np.zeros((N, 2))
perc = np.zeros((N, 2))
lead = np.zeros((N, 2))

# Pads por escena: (inicio, duración, notas, corte)
pads = [
    (0.0, 9.8, ["D2", "A2", "D3"], 700),
    (S[1] - 0.6, 7.0, ["D3", "F3", "A3", "E4"], 1100),
    (S[1] + 5.6, 7.2, ["C3", "G3", "E4", "A3"], 1100),
    (S[2] - 0.4, 5.9, ["D3", "A3", "F4"], 1300),
    (S[2] + 5.0, 6.6, ["Bb2", "F3", "D4"], 1300),
    (S[3] - 0.4, 6.1, ["D3", "A3", "F4", "E4"], 1500),
    (S[3] + 5.2, 6.6, ["G2", "D3", "B3", "E4"], 1500),
    (S[4] - 0.5, 6.8, ["D3", "A3", "D4", "F4", "A4"], 2300),
    (S[4] + 5.8, 7.6, ["F2", "C3", "A3", "C4", "E4"], 2300),
    (S[5] - 0.4, 7.8, ["Bb2", "F3", "D4", "A4"], 1500),
    (S[5] + 6.9, 8.6, ["A2", "E3", "C4", "G4"], 1400),
    (S[6] - 0.3, 8.4, ["D2", "A2", "F3", "Eb4"], 900),
    (S[6] + 7.6, 8.8, ["D2", "A2", "D3", "Eb3"], 600),
    (S[7] - 0.5, 8.6, ["Bb2", "F3", "D4", "A4"], 1100),
    (S[7] + 7.6, TOTAL - S[7] - 7.6, ["D2", "A2", "F#3", "A3", "E4"], 1300),
]
for start, dur, notes, cut in pads:
    # solapamiento amplio para que no queden huecos entre acordes
    s0 = max(0.0, start - 1.0)
    d0 = min(TOTAL - s0, dur + (start - s0) + 1.6)
    place(music, pad_chord(notes, d0, cut, attack=2.0, release=2.6), s0)

# Flauta: motivo de apertura y su regreso al final
motif = [(0.0, 1.4, "A4"), (1.35, 1.9, "D5"), (3.2, 1.0, "C5"), (4.15, 2.4, "A4")]
place(lead, flute(motif), 2.4, 0.9, -0.15)
place(lead, flute([(0.0, 1.2, "F4"), (1.2, 1.2, "G4"), (2.4, 2.6, "A4"), (5.6, 1.0, "C5"), (6.5, 2.4, "A4")]), S[1] + 2.2, 0.75, 0.2)
place(lead, flute([(0.0, 1.0, "D5"), (1.0, 0.8, "F5"), (1.8, 1.6, "E5"), (3.5, 0.9, "D5"), (4.4, 1.0, "C5"), (5.4, 2.6, "D5"),
                   (8.6, 1.0, "A4"), (9.6, 1.0, "C5"), (10.6, 2.4, "D5")]), S[4] + 0.6, 0.85, -0.2)
place(lead, flute([(0.0, 2.2, "A4"), (2.6, 1.6, "G4"), (4.4, 3.0, "F4")], cutoff=2500), S[5] + 4.0, 0.6, 0.25)
place(lead, flute([(0.0, 2.6, "D4"), (3.2, 2.0, "Eb4"), (5.4, 3.4, "D4")], cutoff=1800), S[6] + 2.0, 0.55, 0.0)
place(lead, flute([(0.0, 1.4, "A4"), (1.35, 1.9, "D5"), (3.2, 1.0, "C5"), (4.15, 1.4, "A4"), (5.6, 1.2, "C5"), (6.8, 4.2, "D5")]), S[7] + 3.4, 0.85, -0.1)

# Percusión
place(perc, drum_low(0.9, 110, 46, 0.6), 0.85, 1.0, 0.0)           # golpe del título
place(perc, drum_low(0.5, 100, 44, 0.6), 5.2)
for k in range(10):                                                  # sonajas, orígenes
    place(perc, rattle(0.5 + 0.2 * (k % 2), 0.2), S[1] + 0.8 + k * 1.25, 1.0, 0.5 * ((-1) ** k))
beat = 60 / 72
t = S[2] + 0.2
while t < S[3] - 0.3:                                                # pulso de construcción
    place(perc, drum_low(0.55 if int((t - S[2]) / beat) % 4 == 0 else 0.35), t)
    t += beat
pattern = [1, 0, 1, 1, 0, 1, 0, 0]
t = S[3] + 0.1
k = 0
while t < S[4] - 0.2:                                                # crecimiento: tambor + hendidura
    step = k % 8
    if step in (0, 4):
        place(perc, drum_low(0.5 if step == 0 else 0.35), t)
    if pattern[step]:
        place(perc, slit_drum(step in (0, 3), 0.8), t, 1.0, -0.3 if step % 2 else 0.3)
    if step in (2, 6):
        place(perc, rattle(0.45, 0.12), t, 1.0, 0.6)
    t += beat / 2
    k += 1
t = S[4] + 0.05
k = 0
while t < S[5] - 0.6:                                                # apogeo: ensamble completo
    step = k % 8
    if step in (0, 3, 4, 6):
        place(perc, drum_low(0.62 if step == 0 else 0.4), t)
    if pattern[step] or step == 7:
        place(perc, slit_drum(step in (0, 3, 7), 0.7), t, 1.0, 0.3 if step % 2 else -0.3)
    if step % 2 == 1:
        place(perc, rattle(0.4, 0.1), t, 1.0, -0.6)
    t += beat / 2
    k += 1
place(music, conch(3.8, "Bb3"), S[5] + 0.3, 0.8, 0.0)                # caracol, cosmovisión
for k in range(6):
    place(perc, rattle(0.35, 0.3), S[5] + 4.5 + k * 1.7, 1.0, 0.4 * ((-1) ** k))
# decadencia: latido que se espacia
t, gap = S[6] + 0.3, 0.95
while t < S[7] - 1.0:
    place(perc, drum_low(0.5, 95, 40, 0.7), t)
    t += gap
    gap *= 1.12
place(perc, drum_low(0.9, 100, 40, 0.9), S[7] + 13.1)                 # título final
place(perc, drum_low(0.6, 90, 38, 1.0), TOTAL - 4.0)

ir = reverb_ir()
music_bus = music + 0.85 * lead
perc_bus = perc
wet = convolve_st(music_bus * 0.6 + perc_bus * 0.45, ir) * 0.32
score = music_bus + perc_bus * 0.9 + wet
score = highpass(score, 35)

# ---------------------------------------------------------------- voice track
voice = np.zeros((N, 2))
for i, at in enumerate(VOICE_AT):
    src = os.path.join(HERE, "narration", f"n{i + 1}.mp3")
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", src, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    v = np.frombuffer(raw, np.float32).astype(np.float64)
    place(voice, v, at)
voice = highpass(voice, 75)
# compresión suave (seguidor de envolvente)
env = np.abs(voice[:, 0])
env = signal.sosfilt(signal.butter(1, 12, "low", fs=SR, output="sos"), env)
thr = 0.12
gain = np.where(env > thr, (thr + (env - thr) * 0.45) / np.maximum(env, 1e-9), 1.0)
voice *= gain[:, None]

# Actividad de voz para atenuar música y efectos
speech = np.zeros(N)
for i, at in enumerate(VOICE_AT):
    w = json.load(open(os.path.join(HERE, "narration", f"n{i + 1}.words.json")))
    a, b = at + w[0]["start"] - 0.15, at + w[-1]["end"] + 0.25
    speech[int(a * SR):int(b * SR)] = 1
duck = 1 - speech * (1 - 10 ** (-8 / 20))
duck = signal.sosfiltfilt(signal.butter(1, 1.6, "low", fs=SR, output="sos"), duck)

# ---------------------------------------------------------------- ambience / sfx
SRC = os.path.join(HERE, "sfx_src")


def load(name):
    x, sr = sf.read(os.path.join(SRC, name), always_2d=True)
    if sr != SR:
        x = signal.resample_poly(x, SR, sr, axis=0)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    return x


def bed(buf, name, t0, t1, gain, fade=1.5):
    x = load(name)
    n = int((t1 - t0) * SR)
    reps = int(np.ceil(n / len(x)))
    y = np.tile(x, (reps, 1))[:n].copy()
    y *= env_adsr(n, fade, fade)[:, None]
    place(buf, y, t0, gain)


fx = np.zeros((N, 2))
db = lambda d: 10 ** (d / 20)
bed(fx, "wind_open.wav", 0.0, S[2] + 1.0, db(-6), 1.0)
bed(fx, "brook.wav", S[1] - 0.5, S[2] + 0.5, db(-9), 1.4)
bed(fx, "wind_open.wav", S[2], S[6], db(-14), 2.0)
for k, tt in enumerate([S[2] + 1.6, S[2] + 3.4, S[2] + 5.3, S[2] + 7.2, S[2] + 8.9]):   # bloques de piedra
    place(fx, lowpass(load(f"rock_{k % 4 + 1}.wav"), 2500), tt, db(-14), 0.2 * ((-1) ** k))
for k in range(9):                                                                         # tallado de obsidiana
    place(fx, load(f"glass_tick_{k % 4 + 1}.wav"), S[3] + 5.6 + k * 0.42 + (0.11 if k % 3 == 0 else 0), db(-21), 0.4)
for k in range(8):                                                                         # pasos en los patios
    place(fx, load(f"step_stone_{k % 4 + 1}.wav"), S[3] + 1.2 + k * 0.55, db(-22), -0.3)
bed(fx, "fire_camp.wav", S[5] + 6.0, S[6] + 1.0, db(-17), 2.0)                             # braseros
bed(fx, "wind_mountain.wav", S[6], S[7] + 2.0, db(-11), 2.5)
bed(fx, "fire_large.wav", S[6] + 4.5, S[6] + 13.5, db(-10), 2.0)                           # incendio
place(fx, load("thunder_distant.wav"), S[6] + 6.0, db(-16))
place(fx, load("rumble.wav") * env_adsr(int(6 * SR), 1.5, 3.0)[:, None], S[6] + 8.5, db(-15))
bed(fx, "crickets.wav", S[7] - 0.5, TOTAL, db(-20), 2.5)
bed(fx, "wind_open.wav", S[7], TOTAL, db(-12), 2.0)
# transiciones discretas: soplo grave filtrado entre escenas
for s in S[1:]:
    n = int(1.3 * SR)
    tt = np.arange(n) / SR
    sweep = bandpass(rng.standard_normal(n), 180, 1400) * np.sin(np.pi * tt / 1.3) ** 2
    place(fx, np.stack([sweep, np.roll(sweep, 240)], 1), s - 0.75, db(-20))

# ---------------------------------------------------------------- levels & write
def lufs(x):
    p = os.path.join(OUT, "_tmp.wav")
    sf.write(p, x, SR, subtype="FLOAT")
    o = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", p, "-af", "ebur128", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    os.remove(p)
    return float(o.rsplit("I:", 1)[1].split("LUFS")[0])


fade_out = np.ones(N)
fade_out[-int(2.5 * SR):] = np.linspace(1, 0, int(2.5 * SR)) ** 1.5

voice *= db(-16 - lufs(voice))
score *= db(-19 - lufs(score))           # nivel sin atenuar; la atenuación baja ~8 dB bajo la voz
fx *= db(-24 - lufs(fx))
score = score * duck[:, None] * fade_out[:, None]
fx = fx * (0.55 + 0.45 * duck)[:, None] * fade_out[:, None]

for name, x in (("voice.wav", voice), ("music.wav", score), ("sfx.wav", fx)):
    sf.write(os.path.join(OUT, name), np.clip(x, -0.98, 0.98).astype(np.float32), SR, subtype="PCM_16")
mix = voice + score + fx
print("peaks", [round(float(np.abs(a).max()), 3) for a in (voice, score, fx, mix)])
print("LUFS voice", round(lufs(voice), 1), "music", round(lufs(score), 1), "fx", round(lufs(fx), 1), "mix", round(lufs(mix), 1))
sf.write(os.path.join(HERE, "preview_mix.wav"), np.clip(mix, -0.98, 0.98).astype(np.float32), SR, subtype="PCM_16")
