"""Genera la narración con la voz es-MX-DaliaNeural (Microsoft Edge TTS) y guarda
las marcas de tiempo por palabra que devuelve el servicio."""
import asyncio, json, os, sys
import certifi
# detrás de un proxy con CA propia, SSL_CERT_FILE apunta al certificado
if os.environ.get("SSL_CERT_FILE"):
    certifi.where = lambda: os.environ["SSL_CERT_FILE"]
import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE = "es-MX-DaliaNeural"
RATE = sys.argv[1] if len(sys.argv) > 1 else "-4%"
PITCH = sys.argv[2] if len(sys.argv) > 2 else "-2Hz"

async def one(block):
    c = edge_tts.Communicate(block["tts"], VOICE, rate=RATE, pitch=PITCH,
                             proxy=os.environ.get("HTTPS_PROXY"), boundary="WordBoundary")
    words = []
    out = os.path.join(HERE, "narration", f"n{block['id']}.mp3")
    with open(out, "wb") as f:
        async for ch in c.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"text": ch["text"], "start": ch["offset"] / 1e7,
                              "end": (ch["offset"] + ch["duration"]) / 1e7})
    with open(os.path.join(HERE, "narration", f"n{block['id']}.words.json"), "w") as f:
        json.dump(words, f, ensure_ascii=False, indent=1)

async def main():
    blocks = json.load(open(os.path.join(HERE, "narration_script.json")))
    for b in blocks:
        await one(b)
        print("ok", b["id"])

asyncio.run(main())
