"""Narración: una toma por escena con la voz es-MX-DaliaNeural (edge-tts) y tiempos por palabra.

Lee src/narration.json (campo "tts": texto con las grafías de pronunciación) y escribe
assets/audio/vo/<id>.mp3 y <id>.words.json. Después hay que correr build/timing.mjs.

uso: python3 build/gen_tts.py <raíz del proyecto> [velocidad, p. ej. +6%] [ids…]
Si la red usa un certificado propio, indíquelo con EXTRA_CA_BUNDLE=/ruta/al/ca.pem.
"""

import asyncio
import json
import os
import sys
from pathlib import Path

import edge_tts

if os.environ.get("EXTRA_CA_BUNDLE"):
    import edge_tts.network as _net

    _net.SSL_CTX.load_verify_locations(os.environ["EXTRA_CA_BUNDLE"])

ROOT = Path(sys.argv[1]).resolve()
RATE = sys.argv[2] if len(sys.argv) > 2 else "+6%"
ONLY = set(sys.argv[3:])
VOICE = "es-MX-DaliaNeural"
OUT = ROOT / "assets/audio/vo"


async def take(item):
    com = edge_tts.Communicate(item["tts"], VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    with open(OUT / f"{item['id']}.mp3", "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"text": ch["text"], "start": round(ch["offset"] / 1e7, 3), "end": round((ch["offset"] + ch["duration"]) / 1e7, 3)})
    (OUT / f"{item['id']}.words.json").write_text(json.dumps(words, ensure_ascii=False))
    return item["id"], len(words), words[-1]["end"]


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    items = json.loads((ROOT / "src/narration.json").read_text())
    total = 0.0
    for it in items:
        if ONLY and it["id"] not in ONLY:
            continue
        sid, n, dur = await take(it)
        total += dur
        print(sid, n, "palabras", dur, "s")
    print("habla total", round(total, 1), "s")


asyncio.run(main())
