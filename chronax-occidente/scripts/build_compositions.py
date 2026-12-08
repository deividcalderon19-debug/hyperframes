"""Arma la película: escenas/*.html (fuentes legibles) -> compositions/*.html, más subtítulos e index.html.

Cada fuente de escena tiene un <style>, el marcado y un <script> con la línea de tiempo de la escena. El armador:
  - envuelve todo en <template> con la raíz #root y el id de composición de la escena;
  - antepone las fuentes (@font-face) y los estilos compartidos (escenas/_comun.css);
  - antepone los ayudantes de animación (escenas/_comun.js) y registra la línea de tiempo;
  - resuelve marcadores:
      {{W:palabra}} / {{W:palabra#2}}   inicio de la palabra hablada en la escena, en segundos locales
      {{WE:palabra}}                     fin de esa palabra
      {{D:west:rivers.Lerma}}            el atributo d de una capa de mapas/<mapa>_paths.json
      {{X:west:Amapa}} {{Y:west:Amapa}}  coordenadas de un punto en píxeles de ese mapa
      {{M:p105}}                         matriz SVG que alinea el escaneo del Atlas sobre west_relief
      {{DUR}}                            duración de la escena

    python3 scripts/build_compositions.py
"""
import html
import json
import os
import re
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(os.path.join(ROOT, 'narracion', 'timeline.json')))
MAPS = {k: json.load(open(os.path.join(ROOT, 'mapas', f'{k}_paths.json'))) for k in ('west', 'mex', 'patz')}
SCAN = json.load(open(os.path.join(ROOT, 'mapas', 'scan_to_west.json')))
W, H = 1080, 1920
TOTAL = TL['total']

FONTS = """
@font-face { font-family: "Cormorant"; src: url("assets/fonts/cormorant-garamond-latin-500-normal.woff2") format("woff2"); font-weight: 500; font-style: normal; }
@font-face { font-family: "Cormorant"; src: url("assets/fonts/cormorant-garamond-latin-600-normal.woff2") format("woff2"); font-weight: 600; font-style: normal; }
@font-face { font-family: "Cormorant"; src: url("assets/fonts/cormorant-garamond-latin-700-normal.woff2") format("woff2"); font-weight: 700; font-style: normal; }
@font-face { font-family: "Cormorant"; src: url("assets/fonts/cormorant-garamond-latin-500-italic.woff2") format("woff2"); font-weight: 500; font-style: italic; }
@font-face { font-family: "InterC"; src: url("assets/fonts/inter-latin-400-normal.woff2") format("woff2"); font-weight: 400; font-style: normal; }
@font-face { font-family: "InterC"; src: url("assets/fonts/inter-latin-500-normal.woff2") format("woff2"); font-weight: 500; font-style: normal; }
@font-face { font-family: "InterC"; src: url("assets/fonts/inter-latin-600-normal.woff2") format("woff2"); font-weight: 600; font-style: normal; }
@font-face { font-family: "InterC"; src: url("assets/fonts/inter-latin-700-normal.woff2") format("woff2"); font-weight: 700; font-style: normal; }
"""


def norm(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9\-]', '', s)


def band(mp):
    """franja entre la frontera del Clásico (p. 105) y la del Posclásico (p. 196): ambas van de oeste a este"""
    def pts(d):
        n = [float(x) for x in re.findall(r'-?\d+\.?\d*', d)]
        return list(zip(n[0::2], n[1::2]))
    a = pts(mp['atlas']['frontera_clasico'])
    b = pts(mp['atlas']['frontera_posclasico'])[::-1]
    return 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in a + b) + ' Z'


def words_of(scene):
    return [w for w in TL['words'] if w['scene'] == scene]


def resolve(text, scene):
    sc = next(s for s in TL['scenes'] if s['id'] == scene) if scene else None
    ws = words_of(scene) if scene else []

    def word(m, key):
        name, _, nth = m.group(1).partition('#')
        nth = int(nth or 1)
        hits = [w for w in ws if norm(w['text']) == norm(name)]
        if len(hits) < nth:
            raise KeyError(f'{scene}: palabra {name!r} #{nth} no está en la narración')
        return f"{hits[nth - 1][key] - sc['start']:.3f}"

    def layer(m):
        mp, path = m.group(1), m.group(2).split('.')
        node = MAPS[mp]
        for k in path:
            node = node[k]
        return node

    def point(m, i):
        return f"{MAPS[m.group(1)]['points'][m.group(2)][i]:.1f}"

    text = re.sub(r'\{\{W:([^}]+)\}\}', lambda m: word(m, 'start'), text)
    text = re.sub(r'\{\{WE:([^}]+)\}\}', lambda m: word(m, 'end'), text)
    text = re.sub(r'\{\{D:(\w+):([^}]+)\}\}', layer, text)
    text = re.sub(r'\{\{X:(\w+):([^}]+)\}\}', lambda m: point(m, 0), text)
    text = re.sub(r'\{\{Y:(\w+):([^}]+)\}\}', lambda m: point(m, 1), text)
    text = re.sub(r'\{\{BAND:(\w+)\}\}', lambda m: band(MAPS[m.group(1)]), text)
    text = re.sub(r'\{\{M:(\w+)\}\}', lambda m: ' '.join(f'{v:.6f}' for v in SCAN[m.group(1)]['svg_matrix']), text)
    if sc:
        text = text.replace('{{DUR}}', f"{sc['duration']:.3f}")
    left = re.findall(r'\{\{[^}]*\}\}', text)
    if left:
        raise ValueError(f'{scene}: marcadores sin resolver {left[:5]}')
    return text


def build_scene(cid, src_name, scene_for_words):
    src = open(os.path.join(ROOT, 'escenas', src_name)).read()
    src = resolve(src, scene_for_words)
    style = '\n'.join(re.findall(r'<style>(.*?)</style>', src, re.S))
    script = '\n'.join(re.findall(r'<script>(.*?)</script>', src, re.S))
    markup = re.sub(r'<style>.*?</style>|<script>.*?</script>', '', src, flags=re.S).strip()
    common_css = open(os.path.join(ROOT, 'escenas', '_comun.css')).read()
    common_js = open(os.path.join(ROOT, 'escenas', '_comun.js')).read()
    out = f"""<template>
  <style>
{FONTS}
{common_css}
{style}
  </style>
  <div id="root" data-composition-id="{cid}" data-width="{W}" data-height="{H}">
{markup}
  </div>
  <script>
    (() => {{
{common_js}
{script}
      window.__timelines["{cid}"] = tl;
    }})();
  </script>
</template>
"""
    path = os.path.join(ROOT, 'compositions', f'{cid}.html')
    open(path, 'w').write(out)
    return path


def build_captions():
    """un grupo por frase corta; cada palabra se enciende al decirse; cierre duro al final del grupo"""
    groups = TL['groups']
    words = {w['id']: w for w in TL['words']}
    parts, js = [], []
    for i, g in enumerate(groups):
        gid = f'cap-{i:02d}'
        spans = []
        for j, wid in enumerate(g['words']):
            w = words[wid]
            cls = 'w kw' if w.get('key') else 'w'
            spans.append(f'<span id="{gid}-{j}" class="{cls}">{html.escape(w["text"])}</span>')
        parts.append(f'      <div id="{gid}" class="cap"><span class="cap-in">{" ".join(spans)}</span></div>')
        start, end = g['start'], g['end']
        open_t = max(0.12, start)
        close_t = end
        if i + 1 < len(groups):
            close_t = min(close_t, groups[i + 1]['start'] - 0.04)
        js.append(f'      tl.fromTo("#{gid}", {{ autoAlpha: 0 }}, {{ autoAlpha: 1, duration: 0.1, ease: "power1.out" }}, {open_t:.3f});')
        for j, wid in enumerate(g['words']):
            js.append(f'      tl.fromTo("#{gid}-{j}", {{ opacity: 0.5 }}, {{ opacity: 1, duration: 0.08, ease: "none" }}, {words[wid]["start"]:.3f});')
        js.append(f'      tl.to("#{gid}", {{ opacity: 0, duration: 0.1, ease: "power2.in" }}, {close_t - 0.1:.3f});')
        js.append(f'      tl.set("#{gid}", {{ opacity: 0, visibility: "hidden" }}, {close_t:.3f});')
    css = """
      #root { position: absolute; inset: 0; pointer-events: none; }
      .cap { position: absolute; left: 120px; width: 660px; bottom: 672px; text-align: center; visibility: hidden; opacity: 0; overflow: visible; }
      .cap-in { display: inline; padding: 8px 20px 10px; line-height: 1.42; border-radius: 12px;
        background: rgba(25, 24, 23, 0.66); -webkit-box-decoration-break: clone; box-decoration-break: clone;
        font: 600 46px/1.42 "InterC", sans-serif; color: #f3ead8; letter-spacing: 0.005em; }
      .w { opacity: 0.5; }
      .kw { color: #d9b878; }
"""
    out = f"""<template>
  <style>
{FONTS}
{css}
  </style>
  <div id="root" data-composition-id="captions" data-width="{W}" data-height="{H}">
{chr(10).join(parts)}
  </div>
  <script>
    (() => {{
      const tl = gsap.timeline({{ paused: true }});
{chr(10).join(js)}
      tl.set({{}}, {{}}, {TOTAL:.3f});
      window.__timelines["captions"] = tl;
    }})();
  </script>
</template>
"""
    open(os.path.join(ROOT, 'compositions', 'captions.html'), 'w').write(out)


def build_index():
    hosts = []
    for i, s in enumerate(TL['scenes']):
        hosts.append(f"""      <div
        id="{s['id']}"
        data-composition-id="{s['id']}"
        data-composition-src="compositions/{s['id']}.html"
        data-start="{s['start']:.3f}"
        data-duration="{s['duration']:.3f}"
        data-track-index="1"
        data-track-kind="graphics"
        data-width="{W}"
        data-height="{H}"
        style="z-index: 2"
      ></div>""")
    chrome_end = TL['scenes'][-1]['start']
    out = f"""<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>CHRONAX · El Occidente de México: del Clásico al Posclásico</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ width: {W}px; height: {H}px; overflow: hidden; background: #191817; }}
      #root {{ position: relative; width: {W}px; height: {H}px; overflow: hidden; }}
      #ground {{ position: absolute; inset: 0; background: #191817; }}
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="{TOTAL:.3f}"
      data-width="{W}"
      data-height="{H}"
    >
      <div id="ground"></div>
{chr(10).join(hosts)}
      <div
        id="chrome"
        data-composition-id="chrome"
        data-composition-src="compositions/chrome.html"
        data-start="0"
        data-duration="{chrome_end:.3f}"
        data-track-index="2"
        data-track-kind="graphics"
        data-width="{W}"
        data-height="{H}"
        style="z-index: 5"
      ></div>
      <div
        id="captions"
        data-composition-id="captions"
        data-composition-src="compositions/captions.html"
        data-start="0"
        data-duration="{TOTAL:.3f}"
        data-track-index="3"
        data-track-kind="captions"
        data-width="{W}"
        data-height="{H}"
        style="z-index: 10"
      ></div>
      <audio id="voz" src="assets/voice/narracion_mix.wav" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="4" data-volume="1"></audio>
      <audio id="musica" src="assets/music/musica_mix.wav" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="5" data-volume="1"></audio>
      <audio id="efectos" src="assets/sfx/efectos_mix.wav" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="6" data-volume="1"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      const tl = gsap.timeline({{ paused: true }});
      tl.set({{}}, {{}}, {TOTAL:.3f});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
"""
    open(os.path.join(ROOT, 'index.html'), 'w').write(out)


def main():
    os.makedirs(os.path.join(ROOT, 'compositions'), exist_ok=True)
    built = []
    for s in TL['scenes']:
        if os.path.exists(os.path.join(ROOT, 'escenas', f"{s['id']}.html")):
            built.append(build_scene(s['id'], f"{s['id']}.html", s['id']))
        else:                                   # escena aún sin fuente: una lámina vacía para poder revisar las demás
            open(os.path.join(ROOT, 'compositions', f"{s['id']}.html"), 'w').write(
                f'<template><style>#root {{ position: absolute; inset: 0; background: #191817; }}</style>'
                f'<div id="root" data-composition-id="{s["id"]}" data-width="{W}" data-height="{H}"></div>'
                f'<script>(() => {{ const tl = gsap.timeline({{ paused: true }}); tl.set({{}}, {{}}, {s["duration"]:.3f}); '
                f'window.__timelines["{s["id"]}"] = tl; }})();</script></template>')
    built.append(build_scene('chrome', 'chrome.html', None))
    build_captions()
    build_index()
    print('\n'.join(os.path.relpath(p, ROOT) for p in built))


if __name__ == '__main__':
    main()
