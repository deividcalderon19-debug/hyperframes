"""Arma la línea de tiempo maestra a partir de la duración real de cada narración.

Salida:
  narracion/timeline.json                 tiempos de escena, palabras absolutas y grupos de subtítulos
  narracion/CHRONAX_narracion_completa.wav  voz completa colocada en su tiempo final (48 kHz)
  subtitulos/CHRONAX_Occidente_Clasico_Posclasico.srt
  assets/voice/narracion.wav              copia para la composición
"""
import json, os, re, subprocess, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = json.load(open(os.path.join(ROOT, "guion", "narracion.json"), encoding="utf-8"))

LEAD = 0.30          # la voz empieza 0.3 s después del cuadro 0
GAP = 0.45           # pausa entre escenas
GAP_PERIOD = 0.70    # pausa antes de un cambio de periodo (Clásico, Posclásico) y del cierre
TAIL = 2.85         # tarjeta final después de la última palabra
PERIOD_BEFORE = {"s03", "s06", "s10"}

KEYWORDS = ["occidente de méxico", "clásico", "tumbas de tiro", "tierra caliente", "bajío", "guachimontones",
            "teuchitlán", "posclásico", "metalurgia", "señoríos", "purépechas"]

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")

def main():
    t = LEAD; scenes = []; words = []
    for i, sc in enumerate(cfg["scenes"]):
        w = json.load(open(os.path.join(ROOT, "narracion", f"{sc['id']}.words.json"), encoding="utf-8"))
        toks = sc["text"].split()
        assert len(toks) == len(w), (sc["id"], len(toks), len(w))
        if i > 0:
            t += GAP_PERIOD if sc["id"] in PERIOD_BEFORE else GAP
        file_start = t - w[0]["start"]            # colocar el archivo para que la voz empiece en t
        sp_start = t; sp_end = file_start + w[-1]["end"]
        for k, (tok, ww) in enumerate(zip(toks, w)):
            words.append({"id": f"{sc['id']}w{k}", "scene": sc["id"], "text": tok,
                          "start": round(file_start + ww["start"], 3), "end": round(file_start + ww["end"], 3)})
        scenes.append({"id": sc["id"], "title": sc["title"], "file": f"narracion/{sc['id']}.mp3",
                       "file_start": round(file_start, 3), "speech_start": round(sp_start, 3), "speech_end": round(sp_end, 3)})
        t = sp_end
    total = round(t + TAIL, 2)
    # límites visuales: cada escena abre en medio de la pausa previa
    for i, s in enumerate(scenes):
        s["start"] = 0.0 if i == 0 else round((scenes[i - 1]["speech_end"] + s["speech_start"]) / 2, 3)
    for i, s in enumerate(scenes):
        s["end"] = round(scenes[i + 1]["start"], 3) if i + 1 < len(scenes) else total
        s["duration"] = round(s["end"] - s["start"], 3)

    # palabras clave: marca por coincidencia de frase (sin acentos ni puntuación)
    clean = [norm(re.sub(r"[^\w\-áéíóúñü]", "", x["text"])) for x in words]
    for kw in KEYWORDS:
        kt = norm(kw).split(); n = len(kt)
        for j in range(len(words) - n + 1):
            if clean[j:j + n] == kt:
                for q in range(j, j + n): words[q]["key"] = True

    # grupos de subtítulos: no se corta dentro de nombres; corte en punto, dos puntos, pausa larga o 5 palabras / 34 car.
    GLUE = ["tumbas de tiro", "tierra caliente", "occidente de mexico", "el chanal", "ixtlan del rio", "fernan gonzalez de la vara",
            "200 y 600", "despues de cristo", "imperio mexica", "lago de patzcuaro", "cinco mil personas", "la vida cotidiana",
            "frontera mesoamericana", "rio lerma-santiago", "plazas circulares", "montículo central", "sur de sinaloa"]
    for ph in GLUE:
        kt = norm(ph).split(); n = len(kt)
        for j in range(len(words) - n + 1):
            if clean[j:j + n] == kt:
                for q in range(j, j + n - 1): words[q]["glue"] = True
    groups = []; cur = []
    def flush():
        if cur:
            groups.append({"id": f"g{len(groups)}", "scene": cur[0]["scene"], "words": [x["id"] for x in cur],
                           "start": round(max(cur[0]["start"] - 0.06, 0.1), 3), "end": round(cur[-1]["end"] + 0.12, 3),
                           "text": " ".join(x["text"] for x in cur)})
            cur.clear()
    for k, wd in enumerate(words):
        if cur:
            prev = cur[-1]; chars = len(" ".join(x["text"] for x in cur + [wd]))
            if wd["scene"] != prev["scene"]:
                flush()
            elif not prev.get("glue") and (len(cur) >= 5 or chars > 34 or wd["start"] - prev["end"] >= 0.3):
                flush()
        cur.append(wd)
        if re.search(r"[.:;]$", wd["text"]) or (wd["text"].endswith(",") and len(cur) >= 3):
            flush()
    flush()
    for a, b in zip(groups, groups[1:]):
        if a["end"] > b["start"] - 0.02: a["end"] = round(b["start"] - 0.02, 3)

    out = {"total": total, "fps": 30, "scenes": scenes, "words": words, "groups": groups}
    json.dump(out, open(os.path.join(ROOT, "narracion", "timeline.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # voz completa
    inputs = []; filt = []
    for i, s in enumerate(scenes):
        inputs += ["-i", os.path.join(ROOT, s["file"])]
        ms = int(round(s["file_start"] * 1000))
        filt.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=mono,adelay={ms}|{ms}[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(len(scenes))) + f"amix=inputs={len(scenes)}:normalize=0,apad=whole_dur={total}[out]")
    wav = os.path.join(ROOT, "narracion", "CHRONAX_narracion_completa.wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(filt), "-map", "[out]",
                    "-t", str(total), "-c:a", "pcm_s24le", wav], check=True)
    os.makedirs(os.path.join(ROOT, "assets", "voice"), exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "pcm_s16le", os.path.join(ROOT, "assets", "voice", "narracion.wav")], check=True)

    def ts(x):
        h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
        return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}".replace(",1000", ",999")
    os.makedirs(os.path.join(ROOT, "subtitulos"), exist_ok=True)
    with open(os.path.join(ROOT, "subtitulos", "CHRONAX_Occidente_Clasico_Posclasico.srt"), "w", encoding="utf-8") as f:
        for n, g in enumerate(groups, 1):
            f.write(f"{n}\n{ts(g['start'])} --> {ts(g['end'])}\n{g['text']}\n\n")
    print("total", total, "groups", len(groups))
    for s in scenes: print(s["id"], s["start"], s["end"], s["duration"], s["speech_start"], s["speech_end"])

main()
