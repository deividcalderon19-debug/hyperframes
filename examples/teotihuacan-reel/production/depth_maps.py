"""Mapas de profundidad para el efecto 2.5D de las fotografías.
Modelo: Depth Anything V2 Small (ONNX, licencia Apache-2.0), ejecutado en CPU.
Uso: python3 depth_maps.py modelo.onnx foto1.jpg foto2.jpg ...
Escribe foto1.depth.png (8 bits, blanco = cerca) junto a cada foto."""
import sys
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

model = sys.argv[1]
sess = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
inp = sess.get_inputs()[0].name
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)

for path in sys.argv[2:]:
    im = Image.open(path).convert("RGB")
    w, h = im.size
    s = 518 / max(w, h)
    nw, nh = max(14, round(w * s / 14) * 14), max(14, round(h * s / 14) * 14)
    x = np.asarray(im.resize((nw, nh), Image.BICUBIC), np.float32) / 255.0
    x = ((x - MEAN) / STD).transpose(2, 0, 1)[None]
    d = sess.run(None, {inp: x})[0][0]
    d = (d - d.min()) / max(1e-6, d.max() - d.min())
    out = Image.fromarray((d * 255).astype(np.uint8)).resize((w // 2, h // 2), Image.BICUBIC)
    out = out.filter(ImageFilter.GaussianBlur(2))
    out.save(path.rsplit(".", 1)[0] + ".depth.png")
    print("depth", path, out.size)
