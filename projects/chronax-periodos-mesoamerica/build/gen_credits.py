"""Registro de fuentes y licencias del reel (deliverables/FUENTES_Y_LICENCIAS.md).

Lee los metadatos guardados al descargar las imágenes (src/credits/commons.json y met.json)
y la tabla USO de este archivo, que dice qué archivo del proyecto sale de cada original y
en qué escena aparece.

uso: python3 -I build/gen_credits.py <raíz del proyecto>
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(sys.argv[1]).resolve()
COMMONS = json.loads((ROOT / "src/credits/commons.json").read_text())
MET = json.loads((ROOT / "src/credits/met.json").read_text())

# archivo del proyecto → (clave del original, escenas, rótulo en pantalla, cambios)
USO = [
    ("olmec_head", "olmec_head", "S01", "Monumento 4 de La Venta, Tabasco", "recorte sin visitantes; relieve 2.5D"),
    ("teotihuacan", "teotihuacan", "S01", "Teotihuacan · Calzada de los Muertos", "relieve 2.5D"),
    ("tula", "tula", "S01, S05", "Atlantes de Tula, Hidalgo (S01); Tula, Hidalgo (S05)", "relieve 2.5D en S01"),
    ("gamio", "LOC:gamio", "S02", "Manuel Gamio, 1924 · LoC", "recorte de bordes"),
    ("spinden_book", "spinden_book_c", "S02", "Spinden, ed. de 1922 · IA", "recorte de bordes"),
    ("vaillant_dig_48", "vaillant_dig_48", "S03", "Excavaciones de Vaillant, 1932 · SMVK", "recorte de bordes"),
    ("vaillant_dig_49", "vaillant_dig_49", "S03", "(sin rótulo propio; acompaña a la anterior)", "recorte de bordes"),
    ("vaillant_group", "vaillant_group", "S03", "Teotihuacan, 1932: «Dr. G. C.» Vaillant con un grupo · SMVK", "recorte de bordes"),
    ("teo_excav", "teo_excav_27", "S03", "Teotihuacan, 1932 · SMVK", "recorte de bordes"),
    ("caso", "caso_1946", "S04", "Alfonso Caso, 1946", "ninguno"),
    ("monte_alban", "monte_alban", "S04", "Monte Albán, Oaxaca", "ninguno"),
    ("uaxactun", "uaxactun", "S05", "Uaxactún, Guatemala", "recorte horizontal"),
    ("ekholm", "ekholm", "S07", "Gordon F. Ekholm", "recorte de bordes"),
    ("obj_pre", "MET:met_tlatilco", "S07", "Tlatilco · The Met", "recorte"),
    ("obj_cla", "MET:met_teo_tripod", "S07", "Teotihuacan · The Met", "recorte"),
    ("obj_post", "MET:met_aztec_temple", "S07", "Mexica · The Met", "recorte"),
    ("coe", "coe", "S09", "Michael D. Coe · CC BY-SA 3.0", "ninguno"),
    ("obj_olmec", "MET:met_olmec_bowl", "S09", "Vasija olmeca · The Met", "recorte"),
    ("obj_maya", "MET:met_maya_bird", "S09", "Vasija maya · The Met", "recorte"),
    ("pina_sign", "pina_chan_sign", "S10", "Museo «Dr. Román Piña Chan»", "ninguno"),
    ("teotenango", "teotenango", "S10", "Teotenango, Estado de México", "ninguno"),
]

LOC_GAMIO = {
    "title": "Dr. Manuel Gamio, 4/17/24",
    "page": "https://www.loc.gov/item/2016837317/",
    "artist": "National Photo Company",
    "date": "17 de abril de 1924",
    "license": "Sin restricciones conocidas de publicación (declaración de la Library of Congress)",
    "source": "Library of Congress, Prints and Photographs Division, National Photo Company Collection (LC-F8- 29998)",
}

DOCS = [
    ("doc_cover.jpg", "S05", "Portada del artículo (p. 1 del PDF)"),
    ("doc_vaillant.jpg", "S03", "Fragmento de columna sobre Vaillant"),
    ("doc_946.jpg", "S04", "Col. 946: Caso (1942) y Jiménez Moreno (1942)"),
    ("doc_948.jpg", "S06", "Col. 948: Strong y Bernal"),
    ("doc_950.jpg", "S08", "Col. 950: Ekholm, carbono 14 y Wauchope"),
    ("doc_953.jpg", "S10", "Col. 953: Piña Chan (1967), Sanders y Price, Weaver"),
]


def clean(s):
    s = re.sub(r"<[^>]+>", "", s or "")
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"date QS:.*$", "", s).strip()
    return s


def row_for(key):
    if key == "LOC:gamio":
        c = LOC_GAMIO
        return c["title"], c["artist"], c["date"], c["license"], c["source"], c["page"]
    if key.startswith("MET:"):
        c = MET[key[4:]]
        title = f"{c['title']} ({c['culture']}, {c['date']}; {c['medium']})"
        return title, "The Metropolitan Museum of Art", c["date"], c["license"], "The Met, Open Access", c["page"]
    c = COMMONS[key]
    return clean(c["title"]).replace("File:", ""), clean(c["artist"]), clean(c["date"]), c["license"] + (f" ({c['license_url']})" if c.get("license_url") else ""), "Wikimedia Commons", c["page"]


def main():
    out = []
    w = out.append
    w("# Fuentes y licencias")
    w("")
    w("Reel «¿Cómo surgieron los periodos de Mesoamérica?» (Chronax).")
    w("")
    w("## Fuente principal")
    w("")
    w("Jiménez Moreno, Wigberto. 1975. «Mesoamérica». *Enciclopedia de México*, tomo VIII. México.")
    w("")
    w("Todas las denominaciones de horizontes, fechas de presentación y de publicación que aparecen en el video se tomaron de este texto. "
      "Los fragmentos del PDF que se ven como documentos en pantalla son recortes breves de las columnas citadas, usados como referencia de la fuente:")
    w("")
    w("| Archivo | Escena | Contenido |")
    w("|---|---|---|")
    for f, sc, what in DOCS:
        w(f"| `assets/docs/{f}` | {sc} | {what} |")
    w("")
    w("El texto de 1975 sigue protegido por derechos de autor. Su reproducción parcial aquí tiene fines de cita y comentario; para una publicación comercial conviene revisar ese uso con la editorial.")
    w("")
    w("## Fotografías")
    w("")
    w("No se generó ningún retrato. Cuando no se encontró una fotografía de uso libre de un investigador (Spinden, Jiménez Moreno, Bernal, Wauchope, Piña Chan) se usó la portada o una ficha bibliográfica de su obra, una página del artículo de Jiménez Moreno o, en el caso de Piña Chan, la placa del museo que lleva su nombre.")
    w("")
    w("| Archivo del proyecto | Escena | Rótulo en pantalla | Original | Autor | Fecha | Licencia | Procedencia | Cambios |")
    w("|---|---|---|---|---|---|---|---|---|")
    for fname, key, sc, cap, mods in USO:
        title, artist, date, lic, src, page = row_for(key)
        w(f"| `assets/photos/{fname}.jpg` | {sc} | {cap} | [{title}]({page}) | {artist} | {date} | {lic} | {src} | {mods} |")
    w("")
    w("Las imágenes con licencia CC BY-SA 3.0 o 4.0 (Teotihuacan, Monte Albán, Uaxactún, Michael D. Coe, placa de Piña Chan) obligan a citar al autor y a compartir con la misma licencia las obras derivadas de esas imágenes. La de Tula (CC BY 2.0) obliga a citar al autor.")
    w("")
    w("Sobre la foto de grupo de 1932 (SMVK, Linné): el título de Commons está truncado («…fru Perez moder, Dr. G. C») y no se pudo consultar el título completo. El rótulo del video indica «Dr. G. C.» Vaillant con esa reserva.")
    w("")
    w("## Mapa")
    w("")
    w("Relieve de Mesoamérica (S07) calculado con `build/bake_map.py` a partir de Terrain Tiles (formato terrarium, zoom 6) del programa Open Data de AWS. "
      "Esos datos combinan, para esta región, SRTM (NASA), GMTED2010 (USGS) y ETOPO1 (NOAA). Las ocho áreas y su numeración siguen la tabla de Ekholm citada por Jiménez Moreno; la posición de cada marcador es aproximada.")
    w("")
    w("## Voz, música y efectos")
    w("")
    w("- Narración: voz sintética `es-MX-DaliaNeural` del servicio de lectura en voz alta de Microsoft Edge (biblioteca `edge-tts`), velocidad +6 %. "
      "Ese servicio no publica una licencia para uso comercial; para una publicación comercial se puede regenerar el audio con Azure AI Speech y la misma voz (`build/gen_tts.py`).")
    w("- Música: composición original sintetizada en `build/gen_audio.py` (cuerdas por síntesis aditiva, piano con parciales inarmónicos, bajo, golpes graves y aire). No usa muestras de terceros.")
    w("- Efectos: sintetizados en el mismo script y colocados con los eventos que registra `build/probe_events.mjs` (aparición de bloques, fotos, fichas y documentos; velocidad de la cámara).")
    w("")
    w("## Tipografías y programas")
    w("")
    w("- EB Garamond, Inter e IBM Plex Mono: SIL Open Font License 1.1.")
    w("- Three.js (MIT), GSAP 3 (licencia estándar sin costo de GreenSock), HyperFrames (Apache 2.0), FFmpeg, faster-whisper (MIT, sólo para verificar la pronunciación).")
    w("")
    (ROOT / "deliverables/FUENTES_Y_LICENCIAS.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print("ok")


main()
