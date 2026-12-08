"""Narración por escena con Edge TTS (es-MX-DaliaNeural) y marcas por palabra.

Uso: python3 scripts/tts.py [--only s04,s05]
Escribe narracion/<id>.mp3 y narracion/<id>.words.json (tiempos en segundos).
"""
import asyncio, json, os, sys
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")

async def synth(scene, voice, rate, pitch):
    out_mp3 = os.path.join(ROOT, "narracion", f"{scene['id']}.mp3")
    out_json = os.path.join(ROOT, "narracion", f"{scene['id']}.words.json")
    comm = edge_tts.Communicate(scene["text"], voice, rate=rate, pitch=pitch,
                                boundary="WordBoundary", proxy=PROXY)
    words = []
    with open(out_mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 1e7
                dur = chunk["duration"] / 1e7
                words.append({"text": chunk["text"], "start": round(start, 3), "end": round(start + dur, 3)})
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=1)
    return out_mp3, len(words)

async def main():
    with open(os.path.join(ROOT, "guion", "narracion.json"), encoding="utf-8") as f:
        cfg = json.load(f)
    only = None
    if "--only" in sys.argv:
        only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    for sc in cfg["scenes"]:
        if only and sc["id"] not in only:
            continue
        rate = sc.get("rate", cfg["rate"]); pitch = sc.get("pitch", cfg["pitch"])
        path, n = await synth(sc, cfg["voice"], rate, pitch)
        print(sc["id"], n, "palabras ->", path)

asyncio.run(main())
