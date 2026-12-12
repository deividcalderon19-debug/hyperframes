"""Banda sonora de Chronax: narración, música sintetizada, efectos y mezcla.

Todo se calcula aquí, sin muestras externas: la música es una partitura en re menor
(cuerdas por síntesis aditiva, piano con parciales inarmónicos, bajo, golpes graves y aire),
los efectos salen de los eventos que la sonda registró en el mundo 3D y la narración se
coloca con los tiempos de src/generated/cues.json (incluida la pausa de la escena 10).

uso: python3 -I build/gen_audio.py <raíz del proyecto>
Escribe:
  assets/audio/mix.m4a                mezcla final (AAC 48 kHz estéreo)
  deliverables/narracion.mp3 / .wav   sólo la voz, en la línea de tiempo del video
  deliverables/audio/musica.m4a       música sola
  deliverables/audio/efectos.m4a      efectos solos
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

ROOT = Path(sys.argv[1]).resolve()
SR = 48000
CUES = json.loads((ROOT / "src/generated/cues.json").read_text())
EVENTS = json.loads((ROOT / "src/generated/events.json").read_text())
TOTAL = CUES["total"]
N = int(round(TOTAL * SR))
rng = np.random.default_rng(20260417)
SC = {s["id"]: s for s in CUES["scenes"]}


def db(x):
    return 10 ** (x / 20)


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def sos(kind, f, order=2):
    return butter(order, f, btype=kind, fs=SR, output="sos")


def place(buf, sig, t, gain=1.0):
    """Suma sig (mono o estéreo) en buf a partir del tiempo t."""
    i = int(round(t * SR))
    if i >= buf.shape[-1]:
        return
    if i < 0:
        sig = sig[..., -i:]
        i = 0
    n = min(sig.shape[-1], buf.shape[-1] - i)
    if buf.ndim == 2 and sig.ndim == 1:
        buf[:, i : i + n] += gain * sig[:n]
    else:
        buf[..., i : i + n] += gain * sig[..., :n]


def env_adsr(n, a, r, sustain_level=1.0):
    t = np.arange(n) / SR
    e = np.ones(n) * sustain_level
    a_n = max(1, int(a * SR))
    e[:a_n] = sustain_level * (0.5 - 0.5 * np.cos(np.pi * np.arange(a_n) / a_n))[: min(a_n, n)]
    r_n = min(n, int(r * SR))
    if r_n > 0:
        e[n - r_n :] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(r_n) / r_n)
    return e


def decode(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
        check=True,
        capture_output=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


# ───────────────────────── Narración ─────────────────────────
def build_voice():
    vo = np.zeros(N)
    for s in CUES["scenes"]:
        x = decode(ROOT / f"assets/audio/vo/{s['id']}.mp3")
        t0 = s["start"] + s["vo"]
        if not s["gaps"]:
            place(vo, x, t0)
            continue
        # Pausas: se corta en g.at (tiempo de la toma original) y se desplaza el resto.
        cuts = [0.0] + [g["at"] for g in s["gaps"]] + [len(x) / SR]
        shift = 0.0
        for k in range(len(cuts) - 1):
            a, b = int(cuts[k] * SR), int(cuts[k + 1] * SR)
            seg = x[a:b].copy()
            fade = int(0.01 * SR)
            seg[:fade] *= np.linspace(0, 1, fade)
            seg[-fade:] *= np.linspace(1, 0, fade)
            place(vo, seg, t0 + cuts[k] + shift)
            if k < len(s["gaps"]):
                shift += s["gaps"][k]["add"]
    # Voz: limpieza de graves, leve presencia, nivel de habla a -18 dBFS RMS
    vo = sosfilt(sos("highpass", 80), vo)
    pres = sosfilt(sos("bandpass", [2500, 5000]), vo)
    vo = vo + 0.18 * pres
    active = np.abs(vo) > 1e-3
    rms = np.sqrt(np.mean(vo[active] ** 2))
    vo *= db(-18) / rms
    return vo


def voice_envelope(vo):
    """Envolvente lenta de la voz para atenuar la música mientras se habla."""
    hop = 480
    frames = np.sqrt(np.mean(vo[: len(vo) // hop * hop].reshape(-1, hop) ** 2, axis=1))
    speaking = (frames > db(-40)).astype(float)
    # Mantener 0.35 s después de cada frase; ataque 0.12 s, relajación 0.6 s
    hold = int(0.9 * SR / hop)
    held = speaking.copy()
    for i in range(1, hold + 1):
        held[i:] = np.maximum(held[i:], speaking[:-i])
    out = np.zeros_like(held)
    a, r = 1 - np.exp(-1 / (0.25 * SR / hop)), 1 - np.exp(-1 / (1.0 * SR / hop))
    v = 0.0
    for i, h in enumerate(held):
        v += (a if h > v else r) * (h - v)
        out[i] = v
    env = np.interp(np.arange(N), np.arange(len(out)) * hop + hop / 2, out)
    return env


# ───────────────────────── Música ─────────────────────────
# Re menor. Cada escena: dos acordes (notas MIDI). Las voces graves sostienen la tónica de cada acorde.
CHORDS = {
    "s01": [("Dm9", [50, 57, 62, 65, 69, 76]), ("Bb", [46, 53, 58, 62, 65, 69])],
    "s02": [("Dm", [50, 57, 62, 65, 69]), ("F", [41, 53, 57, 60, 65, 72])],
    "s03": [("Gm", [43, 55, 58, 62, 67, 70]), ("Dm/F", [41, 57, 62, 65, 69])],
    "s04": [("Bb", [46, 53, 58, 62, 65, 70]), ("C", [48, 55, 60, 64, 67, 72])],
    "s05": [("Dm", [50, 57, 62, 65, 69, 74]), ("Am", [45, 57, 60, 64, 69, 72])],
    "s06": [("F", [41, 53, 60, 65, 69, 72]), ("C/E", [40, 55, 60, 64, 67, 72])],
    "s07": [("Bb", [46, 53, 58, 62, 65, 69]), ("Gm", [43, 55, 58, 62, 67, 74])],
    "s08": [("Dm(add2)", [50, 57, 62, 64, 65, 69]), ("Asus4", [45, 57, 62, 64, 69, 74])],
    "s09": [("Gm", [43, 55, 58, 62, 67, 70]), ("Bb", [46, 58, 62, 65, 70, 74])],
    "s10": [("F", [41, 53, 57, 60, 65, 69]), ("C", [48, 55, 60, 64, 67, 72])],
    "s11": [("Bb", [46, 53, 58, 62, 65, 69]), ("Gm", [43, 55, 58, 62, 67, 70]), ("A", [45, 57, 61, 64, 69, 73]), ("Dm", [38, 50, 57, 62, 65, 69, 74])],
}


def additive(freq, n, partials, amp_fn, detune_cents=0.0, vib=(5.0, 0.0012, 1.2), phase_seed=0, shimmer=0.0):
    t = np.arange(n) / SR
    r = np.random.default_rng(phase_seed)
    f = freq * 2 ** (detune_cents / 1200)
    vrate, vdepth, vdelay = vib
    vib_env = np.clip((t - vdelay) / 1.5, 0, 1)
    # fase con vibrato: integral de f*(1 + d*sin)
    inst = f * (1 + vdepth * vib_env * np.sin(2 * np.pi * vrate * t + r.uniform(0, 6.28)))
    phase = 2 * np.pi * np.cumsum(inst) / SR
    out = np.zeros(n)
    for k in range(1, partials + 1):
        if f * k > 9000:
            break
        a = amp_fn(k)
        if shimmer:
            # cada parcial respira a su propio ritmo (arco)
            a = a * (1 + shimmer * np.sin(2 * np.pi * r.uniform(0.08, 0.45) * t + r.uniform(0, 6.28)))
        out += a * np.sin(k * phase + r.uniform(0, 6.28))
    return out


def string_note(midi, dur, seed, bright=1.0):
    n = int(dur * SR)
    f = mtof(midi)
    amp = lambda k: (1 / k ** 1.15) * (1.0 if k < 4 else bright * np.exp(-(k - 4) * 0.22))
    L = np.zeros(n)
    R = np.zeros(n)
    r = np.random.default_rng(seed)
    for j, dc in enumerate([-r.uniform(3, 9), r.uniform(-2, 2), r.uniform(3, 9)]):
        sig = additive(f, n, 14, amp, dc, (r.uniform(4.4, 5.6), 0.0032, r.uniform(0.6, 1.4)), seed * 7 + j, shimmer=0.35)
        L += sig * (0.9 if j != 2 else 0.55)
        R += sig * (0.9 if j != 0 else 0.55)
    return np.stack([L, R]) / 3


def piano_note(midi, vel, seed, dur=6.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = mtof(midi)
    B = 0.00035
    r = np.random.default_rng(seed)
    out = np.zeros(n)
    for k in range(1, 13):
        fk = f * k * np.sqrt(1 + B * k * k)
        if fk > 12000:
            break
        a = (1 / k ** 1.4) * (1 + 0.3 * (k == 2))
        dec = 0.35 + 0.28 * k + f / 900
        for dc in (-0.6, 0.6):
            out += 0.5 * a * np.exp(-t * dec) * np.sin(2 * np.pi * fk * (1 + dc / 1730) * t + r.uniform(0, 6.28))
    # martillo
    ham = r.standard_normal(int(0.012 * SR)) * np.exp(-np.arange(int(0.012 * SR)) / (0.002 * SR))
    ham = sosfilt(sos("bandpass", [800, 4000]), ham)
    out[: len(ham)] += 0.15 * ham
    out *= env_adsr(n, 0.004, 0.4)
    return vel * out / 2.2


def low_hit(seed, size=1.0):
    n = int(2.2 * SR)
    t = np.arange(n) / SR
    f = 46 + 50 * np.exp(-t / 0.07)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / (0.55 * size))
    r = np.random.default_rng(seed)
    nz = sosfilt(sos("lowpass", 380), r.standard_normal(n)) * np.exp(-t / 0.05) * 0.8
    skin = sosfilt(sos("bandpass", [140, 900]), r.standard_normal(n)) * np.exp(-t / 0.12) * 0.25
    return (body + nz + skin) * 0.8


def reverb_ir(seconds, seed, damp=4500):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    out = []
    for c in range(2):
        x = r.standard_normal(n) * np.exp(-t * 6.9 / seconds)
        x = sosfilt(sos("lowpass", damp), x)
        x[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
        out.append(x / np.sqrt(np.sum(x**2)))
    return np.stack(out)


def stereo_reverb(x, ir, wet):
    out = np.zeros_like(x)
    mono = x.mean(axis=0)
    for c in range(2):
        out[c] = fftconvolve(mono, ir[c])[: x.shape[1]]
    return x * (1 - wet) + out * wet * 3.0


def scene_bounds(sid):
    s = SC[sid]
    return s["start"], s["start"] + s["dur"]


def build_music():
    pads = np.zeros((2, N))
    bass = np.zeros((2, N))
    piano = np.zeros((2, N))
    perc = np.zeros((2, N))
    air = np.zeros((2, N))
    seed = 1
    # acordes
    segs = []
    for sid, chords in CHORDS.items():
        a, b = scene_bounds(sid)
        if sid == "s11":
            # Bb · Gm durante la tabla; A al subir los tres bloques; Dm desde el cierre
            marks = [a, a + 7.0, CUES["pero"] - 0.3, CUES["close"] - 0.4, TOTAL]
        elif sid == "s01":
            marks = [0.0, CUES["durante"] - 0.15, b]
        else:
            marks = [a, a + (b - a) * 0.5, b]
        for k, (name, notes) in enumerate(chords):
            segs.append((marks[k], marks[k + 1], name, notes, sid))
    for i, (a, b, name, notes, sid) in enumerate(segs):
        overlap = 1.6
        start = max(0.0, a - overlap * 0.5)
        end = min(TOTAL + 2.5, b + overlap)
        dur = end - start
        bright = 0.55 + 0.45 * (sid in ("s08", "s11"))
        for j, m in enumerate(notes[1:]):
            seed += 1
            sig = string_note(m, dur, seed, bright)
            lvl = 0.55 if m < 60 else (0.42 if m < 72 else 0.3)
            sig *= env_adsr(sig.shape[1], 2.2 if i else 4.0, 2.4) * lvl
            place(pads, sig, start)
        root = notes[0]
        nb = int(dur * SR)
        tb = np.arange(nb) / SR
        fb = mtof(root if root < 48 else root - 12)
        bsig = (np.sin(2 * np.pi * fb * tb) + 0.25 * np.sin(4 * np.pi * fb * tb) + 0.08 * np.sin(6 * np.pi * fb * tb))
        bsig *= env_adsr(nb, 1.8, 2.4) * 0.5
        place(bass, np.stack([bsig, bsig]), start)

    # piano: arpegio lento sobre los acordes, un patrón fijo por escena
    patt = [0, 2, 1, 3, 2, 4, 1, 3]
    for a, b, name, notes, sid in segs:
        if sid == "s01" and a < 1:
            t = 3.2  # el piano entra con «Seguramente»
        else:
            t = a + 0.4
        step = 1.5 if sid not in ("s08", "s10") else 1.25
        tones = sorted(set([m + 12 for m in notes[1:] if m + 12 >= 62] + [m for m in notes[1:] if m >= 62]))[:5]
        k = 0
        stop = b - 0.3 if sid != "s11" else min(b, CUES["black"] + 3.0)
        while t < stop:
            m = tones[patt[k % len(patt)] % len(tones)]
            vel = 0.55 + 0.25 * ((k % 4) == 0)
            if sid == "s11" and t > CUES["close"] - 0.4:
                step = 2.6
            pn = piano_note(m, vel, 1000 + k + int(t * 10))
            pan = 0.5 + 0.18 * np.sin(k * 1.7)
            place(piano, np.stack([pn * (1 - pan) * 1.4, pn * pan * 1.4]), t)
            if (k % 8) == 7 and sid not in ("s01",):
                pn2 = piano_note(tones[0] - 12, 0.45, 2000 + k)
                place(piano, np.stack([pn2, pn2]) * 0.6, t + step * 0.5)
            t += step
            k += 1
    # nota final de piano sobre el logotipo
    fin = piano_note(62, 0.8, 9001, 5.0) + piano_note(69, 0.6, 9002, 5.0) + piano_note(74, 0.5, 9003, 5.0)
    place(piano, np.stack([fin, fin]) * 0.8, CUES["end"])

    # golpes graves: costuras entre escenas y momentos de llegada
    hits = [(CUES["title"] - 0.05, 1.3, 1.0)]
    for s in CUES["scenes"][1:]:
        hits.append((s["start"] - 0.05, 0.55, 0.8))
    hits += [(CUES["pero"] + 1.15, 1.2, 1.2), (CUES["close"], 1.0, 1.3)]
    for i, (t, g, size) in enumerate(hits):
        h = low_hit(300 + i, size)
        place(perc, np.stack([h, h]), t, g)
    # pulso discreto en el laboratorio (s08) y en la reorganización de Piña Chan (s10)
    for sid, period, g in (("s08", 0.62, 0.16), ("s10", 0.75, 0.12)):
        a, b = scene_bounds(sid)
        t = a + 0.5
        k = 0
        while t < b - 0.8:
            n = int(0.25 * SR)
            tt = np.arange(n) / SR
            click = np.sin(2 * np.pi * (180 if k % 2 else 120) * tt) * np.exp(-tt / 0.06)
            place(perc, np.stack([click, click]), t, g * (1.0 if k % 2 == 0 else 0.6))
            t += period
            k += 1

    # aire: ruido rosa filtrado, más presente en S01, S08 y el cierre
    w = rng.standard_normal((2, N))
    w = sosfilt(sos("bandpass", [250, 2600]), w, axis=1)
    lvl = np.full(N, 0.035)
    for sid, v in (("s01", 0.07), ("s08", 0.08), ("s11", 0.06)):
        a, b = scene_bounds(sid)
        ia, ib = int(a * SR), int(b * SR)
        lvl[ia:ib] = v
    lvl = sosfiltfilt(sos("lowpass", 0.5), lvl)
    air = w * lvl

    ir = reverb_ir(3.4, 77)
    music = (
        stereo_reverb(pads * 0.7, ir, 0.45)
        + stereo_reverb(bass * 0.6, ir, 0.12)
        + stereo_reverb(piano * 0.55, ir, 0.38)
        + stereo_reverb(perc * 0.9, ir, 0.3)
        + air
    )
    # tono general: quitar subgraves, suavizar agudos
    music = sosfilt(sos("highpass", 32), music, axis=1)
    music = sosfilt(sos("lowpass", 9000), music, axis=1)
    # entrada desde silencio y fundido al final
    fi = int(1.2 * SR)
    music[:, :fi] *= np.linspace(0, 1, fi)
    fo_a = int((TOTAL - 2.2) * SR)
    music[:, fo_a:] *= np.linspace(1, 0, N - fo_a) ** 1.5
    return music


# ───────────────────────── Efectos ─────────────────────────
def noise(n, seed):
    return np.random.default_rng(seed).standard_normal(n)


def sfx_tap(seed, pitch=1.0):
    """Bloque que se asienta: golpe seco de piedra/madera, corto y grave."""
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f0 = 210 * pitch
    body = np.sin(2 * np.pi * f0 * t) * np.exp(-t / 0.05) + 0.5 * np.sin(2 * np.pi * f0 * 2.76 * t) * np.exp(-t / 0.025)
    click = sosfilt(sos("bandpass", [1200, 5000]), noise(n, seed)) * np.exp(-t / 0.006)
    return (body * 0.7 + click * 0.5) * 0.6


def sfx_slide(seed, dur=0.55):
    """Bloque que se desplaza: roce filtrado."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sosfilt(sos("bandpass", [400, 2200]), noise(n, seed))
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    return x * e * 0.35


def sfx_photo(seed):
    """Fotografía: chasquido de proyector de diapositivas, amortiguado."""
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    k1 = sosfilt(sos("bandpass", [900, 3500]), noise(n, seed)) * np.exp(-t / 0.008)
    t2 = np.clip(t - 0.07, 0, None)
    k2 = sosfilt(sos("bandpass", [600, 2500]), noise(n, seed + 1)) * np.exp(-t2 / 0.012) * (t >= 0.07)
    thump = np.sin(2 * np.pi * 95 * t) * np.exp(-t / 0.09)
    return (k1 * 0.6 + k2 * 0.45 + thump * 0.35) * 0.55


def sfx_paper(seed, dur=0.7):
    """Papel: crujido con ráfagas irregulares."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    x = sosfilt(sos("bandpass", [1500, 7000]), r.standard_normal(n))
    grains = np.zeros(n)
    for _ in range(int(dur * 40)):
        c = r.integers(0, n)
        w = int(r.uniform(0.004, 0.02) * SR)
        grains[c : c + w] += r.uniform(0.3, 1.0)
    grains = sosfiltfilt(sos("lowpass", 120), grains)
    e = np.sin(np.pi * t / dur) ** 0.8
    body = sosfilt(sos("bandpass", [300, 1200]), r.standard_normal(n)) * 0.3
    return (x * grains + body * grains) * e * 0.5


def sfx_shimmer(seed, dur=2.4):
    """Nube de términos: destellos agudos dispersos sobre un aire brillante."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    out = np.zeros(n)
    for _ in range(26):
        f = r.choice([1174.7, 1396.9, 1760.0, 2093.0, 2349.3, 2637.0])
        c = r.uniform(0, dur * 0.7)
        tt = np.clip(t - c, 0, None)
        out += (t >= c) * np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.35) * r.uniform(0.2, 0.5)
    airy = sosfilt(sos("bandpass", [3000, 9000]), r.standard_normal(n)) * np.sin(np.pi * t / dur) * 0.25
    return (out * 0.12 + airy) * 0.8


def sfx_riser(dur=2.0, seed=5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = noise(n, seed)
    out = np.zeros(n)
    # barrido de filtro por bloques
    blk = 2400
    for i in range(0, n, blk):
        fc = 300 + 5000 * (i / n) ** 2
        seg = sosfilt(sos("bandpass", [fc * 0.7, fc * 1.3]), x[i : i + blk + 400])[: min(blk, n - i)]
        out[i : i + len(seg)] = seg
    return out * (t / dur) ** 2 * 0.5


def build_sfx():
    fx = np.zeros((2, N))
    ev = sorted(EVENTS["events"], key=lambda e: e["t"])
    seed = 500
    last = {}
    block_in_t = {}
    burst = []
    for e in ev:
        t, ty = e["t"], e["type"]
        key = ty
        if ty in ("photo-in", "doc-in", "card-in", "doc-open") and t - last.get(key, -9) < 0.12:
            continue
        last[key] = t
        seed += 1
        if ty == "block-in":
            block_in_t[e["text"] + str(round(t))] = t
            burst.append(t)
            continue
        if ty == "block-move":
            if t - last.get("slide", -9) < 0.35:
                continue
            # un desplazamiento justo después de su propia aparición ya suena con el golpe
            if any(abs(t - bt) < 0.45 for bt in burst[-12:]):
                continue
            last["slide"] = t
            place(fx, np.stack([sfx_slide(seed)] * 2), t - 0.05, 0.9)
        elif ty == "photo-in":
            place(fx, np.stack([sfx_photo(seed)] * 2), t - 0.06, 0.8)
        elif ty in ("doc-in", "card-in"):
            p = sfx_paper(seed, 0.55)
            place(fx, np.stack([p * 0.9, p]), t - 0.1, 0.9)
        elif ty == "doc-open":
            p = sfx_paper(seed, 0.9)
            place(fx, np.stack([p, p * 0.9]), t - 0.05, 1.1)
    # golpes de bloques: ráfagas densas (>6 en 0.4 s) se convierten en un destello; si no, toques con altura variable
    burst.sort()
    i = 0
    while i < len(burst):
        j = i
        while j + 1 < len(burst) and burst[j + 1] - burst[i] < 0.4:
            j += 1
        cnt = j - i + 1
        if cnt > 6:
            place(fx, np.stack([sfx_shimmer(seed + i)] * 2), burst[i] - 0.15, 0.9)
            i = j + 1
            continue
        for k in range(i, j + 1):
            pitch = [1.0, 1.12, 1.26, 1.33, 1.5][(k - i) % 5]
            tap = sfx_tap(seed + k, pitch)
            place(fx, np.stack([tap, tap]), burst[k] - 0.03, 0.75)
        i = j + 1
    # cámara: soplo continuo cuya intensidad sigue la velocidad de la cámara
    cam = np.array(EVENTS["camSpeed"])
    fps = EVENTS["fps"]
    sp = np.interp(np.arange(N) / SR, (np.arange(len(cam)) + 0.5) / fps, cam)
    sp = sosfiltfilt(sos("lowpass", 3), sp)
    acc = np.clip(sp / 6.0, 0, 1) ** 1.6
    w = sosfilt(sos("bandpass", [200, 1400]), rng.standard_normal((2, N)), axis=1)
    fx += w * acc * 0.12
    # título, subida final, cierre
    place(fx, np.stack([sfx_riser(2.0)] * 2), CUES["pero"] + 1.2 - 2.0, 0.6)
    ir = reverb_ir(1.8, 91, 6000)
    fx = stereo_reverb(fx, ir, 0.22)
    return fx


# ───────────────────────── Mezcla ─────────────────────────
def write(path, x, codec_args):
    path.parent.mkdir(parents=True, exist_ok=True)
    x = np.atleast_2d(x)
    data = (x.T.astype(np.float32)).tobytes()
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(x.shape[0]), "-i", "-", *codec_args, str(path)],
        input=data,
        check=True,
    )


def loudness(path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    tail = r.stderr[r.stderr.rfind("Summary:") :]
    return " ".join(tail.split())


def main():
    print("voz…")
    vo = build_voice()
    venv = voice_envelope(vo)
    print("música…")
    music = build_music()
    print("efectos…")
    fx = build_sfx()

    # niveles: música -27 dBFS RMS fuera de la voz y 7.5 dB menos bajo la voz
    m_rms = np.sqrt(np.mean(music**2))
    music *= db(-27) / m_rms
    duck = db(-7.5) ** venv
    # final: la música sube sin voz; se modera 3 dB
    fin = np.clip((np.arange(N) / SR - (CUES["close"] - 1.0)) / 1.5, 0, 1)
    music *= db(-3) ** fin
    music *= duck
    fx_rms = np.sqrt(np.mean(fx[:, np.abs(fx[0]) > 1e-4] ** 2)) if np.any(np.abs(fx[0]) > 1e-4) else 1
    fx *= db(-30) / fx_rms
    fx *= db(-4) ** venv

    mix = music + fx + np.stack([vo, vo])
    peak = np.max(np.abs(mix))
    print(f"pico antes de normalizar: {20 * np.log10(peak):.1f} dBFS")

    tmp = ROOT / "build/.mix_tmp.wav"
    write(tmp, mix, ["-c:a", "pcm_f32le"])
    # normalización a -15 LUFS integrados, pico real ≤ -1.5 dBTP (dos pasadas de loudnorm)
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(tmp), "-af", "loudnorm=I=-15:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    js = json.loads(r.stderr[r.stderr.rfind("{") : r.stderr.rfind("}") + 1])
    ln = (
        f"loudnorm=I=-15:TP=-1.5:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:"
        f"measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true"
    )
    out = ROOT / "assets/audio/mix.m4a"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-af", ln + ",aresample=48000", "-c:a", "aac", "-b:a", "192k", str(out)], check=True)
    tmp.unlink()
    print("mezcla:", loudness(out))

    d = ROOT / "deliverables"
    write(d / "narracion.wav", vo / max(1e-9, np.max(np.abs(vo))) * db(-1.5), ["-c:a", "pcm_s16le"])
    write(d / "narracion.mp3", vo / max(1e-9, np.max(np.abs(vo))) * db(-1.5), ["-c:a", "libmp3lame", "-b:a", "192k"])
    write(d / "audio/musica.m4a", music / np.max(np.abs(music)) * db(-3), ["-c:a", "aac", "-b:a", "192k"])
    write(d / "audio/efectos.m4a", fx / np.max(np.abs(fx)) * db(-3), ["-c:a", "aac", "-b:a", "160k"])
    print("listo")


main()
