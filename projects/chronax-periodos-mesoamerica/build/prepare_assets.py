# Recorta y reduce las fotografías y los fragmentos del PDF que usa el reel.
# uso: python3 -I build/prepare_assets.py <photos_raw> <pdf_crops> <proyecto>
import sys, os
from PIL import Image, ImageOps
raw, pdf, proj = sys.argv[1:4]
P = os.path.join(proj, "assets/photos"); D = os.path.join(proj, "assets/docs")
os.makedirs(P, exist_ok=True); os.makedirs(D, exist_ok=True)
def out(src, dst, crop=None, maxside=1400, gray=False, q=88):
    im = Image.open(src); im = ImageOps.exif_transpose(im).convert("RGB")
    if crop:
        w, h = im.size; l, t, r, b = crop
        im = im.crop((int(l*w), int(t*h), int(r*w), int(b*h)))
    im.thumbnail((maxside, maxside), Image.LANCZOS)
    im.save(dst, quality=q); print(os.path.basename(dst), im.size)
B = (0.035, 0.035, 0.965, 0.965)
photos = {
    "olmec_head": ("olmec_head.jpg", (0.0, 0.03, 0.62, 0.97)),
    "teotihuacan": ("teotihuacan.jpg", None),
    "tula": ("tula.jpg", None),
    "gamio": ("gamio_loc.jpg", (0.04, 0.03, 0.96, 0.97)),
    "spinden_book": ("spinden_book_c.jpg", (0.02, 0.02, 0.98, 0.98)),
    "vaillant_dig_48": ("vaillant_dig_48.jpg", B),
    "vaillant_dig_49": ("vaillant_dig_49.jpg", B),
    "vaillant_group": ("vaillant_group.jpg", (0.05, 0.04, 0.95, 0.96)),
    "teo_excav": ("teo_excav_27.jpg", B),
    "caso": ("caso_1946.jpg", None),
    "monte_alban": ("monte_alban.jpg", None),
    "uaxactun": ("uaxactun.jpg", (0.0, 0.18, 1.0, 0.82)),
    "ekholm": ("ekholm.jpg", (0.02, 0.0, 0.98, 1.0)),
    "obj_pre": ("met_tlatilco.jpg", (0.12, 0.05, 0.88, 0.95)),
    "obj_cla": ("met_teo_tripod.jpg", (0.12, 0.1, 0.88, 0.95)),
    "obj_post": ("met_aztec_temple.jpg", (0.08, 0.04, 0.92, 0.92)),
    "obj_olmec": ("met_olmec_bowl.jpg", (0.05, 0.1, 0.95, 0.9)),
    "obj_maya": ("met_maya_bird.jpg", (0.08, 0.06, 0.92, 0.94)),
    "coe": ("coe.jpg", None),
    "pina_sign": ("pina_chan_sign.jpg", None),
    "teotenango": ("teotenango.jpg", None),
}
for k, (f, c) in photos.items():
    out(os.path.join(raw, f), os.path.join(P, k + ".jpg"), c)
docs = {
    "doc_cover": ("cover-01.png", (0.0, 0.0, 1.0, 1.0), 1600),
    "doc_946": ("c06_00.png", (0.0, 0.0, 1.0, 0.56), 1300),
    "doc_vaillant": ("c05_11.png", (0.0, 0.6, 1.0, 1.0), 1300),
    "doc_948": ("c06_11.png", (0.0, 0.14, 1.0, 0.92), 1300),
    "doc_950": ("c07_10.png", (0.0, 0.0, 1.0, 1.0), 1300),
    "doc_953": ("c09_01.png", (0.0, 0.18, 1.0, 0.6), 1300),
}
for k, (f, c, m) in docs.items():
    out(os.path.join(pdf, f), os.path.join(D, k + ".jpg"), c, m)
