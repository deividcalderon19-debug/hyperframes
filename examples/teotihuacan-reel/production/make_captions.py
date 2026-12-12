"""Genera compositions/captions.html a partir de los tiempos de palabra de la narración.

El texto en pantalla es el campo `display` del guion (el que escribió la autora del encargo);
los tiempos vienen de los eventos WordBoundary de la síntesis (`tts`). Donde ambos difieren
("ochenta y cinco mil" → "85 mil"), los tokens se alinean con difflib.

    python3 make_captions.py
"""

import difflib
import html
import json
import re
import unicodedata
from pathlib import Path

from timeline import TOTAL, VOICE_AT

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent

MAX_CHARS = 52  # dos líneas de ~26-28 caracteres a 42 px en 660 px de ancho
MAX_WORDS = 9
PAUSE = 0.15

# términos que se resaltan con discreción (fases, cifras, fechas)
HIGHLIGHT = {
    "tzacualli",
    "miccaotli",
    "tlamimilolpa",
    "xolalpan",
    "metepec",
    "85",
    "mil",
    "750",
}


def norm(w):
    w = unicodedata.normalize("NFD", w.lower())
    w = "".join(c for c in w if unicodedata.category(c) != "Mn")
    return re.sub(r"[^\w]", "", w)


def align(display_tokens, words):
    """Devuelve (start, end) para cada token visible."""
    a = [norm(t) for t in display_tokens]
    b = [norm(w["text"]) for w in words]
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    times = [None] * len(a)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                w = words[j1 + k]
                times[i1 + k] = (w["start"], w["end"])
        elif tag in ("replace", "insert", "delete"):
            if i2 > i1 and j2 > j1:
                s0, s1 = words[j1]["start"], words[j2 - 1]["end"]
                n = i2 - i1
                for k in range(n):
                    times[i1 + k] = (s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n)
    # huecos (tokens sin palabra): heredan el final del anterior
    for i, t in enumerate(times):
        if t is None:
            prev = times[i - 1] if i else (words[0]["start"], words[0]["start"])
            times[i] = (prev[1], prev[1] + 0.05)
    return times


def split_sentence(idx, tokens, times):
    """Parte una oración en grupos equilibrados de hasta MAX_CHARS, prefiriendo cortes en comas y pausas."""
    n = len(idx)
    lens = [len(tokens[i]) for i in idx]

    def glen(a, b):
        return sum(lens[a:b]) + (b - a - 1)

    total = glen(0, n)
    best = None
    kmin = max(1, -(-total // MAX_CHARS))
    for k in (kmin, kmin + 1):
        target = total / k
        # dp[j][g] = (coste, cortes) para los primeros j tokens en g grupos
        INF = float("inf")
        dp = [[(INF, None)] * (k + 1) for _ in range(n + 1)]
        dp[0][0] = (0.0, [])
        for j in range(1, n + 1):
            for g in range(1, k + 1):
                for i in range(g - 1, j):
                    prev = dp[i][g - 1]
                    if prev[0] == INF:
                        continue
                    L = glen(i, j)
                    if L > MAX_CHARS or (j - i) > MAX_WORDS:
                        continue
                    c = (L - target) ** 2
                    if L < 14 and k > 1:
                        c += 900  # evita palabras huérfanas
                    last = idx[j - 1]
                    if j < n:
                        tok = tokens[last]
                        gap = times[last + 1][0] - times[last][1]
                        if tok.endswith((",", ":", ";")):
                            c -= 160
                        elif gap >= PAUSE:
                            c -= 80
                        if norm(tok) in {"de", "la", "el", "los", "las", "y", "a", "en", "del", "su", "un", "una", "por", "con", "se", "hacia", "al"}:
                            c += 400  # no terminar un grupo en artículo o preposición
                    tot = prev[0] + c
                    if tot < dp[j][g][0]:
                        dp[j][g] = (tot, prev[1] + [j])
        cand = dp[n][k]
        if cand[0] < INF and (best is None or cand[0] + 120 * k < best[0]):
            best = (cand[0] + 120 * k, cand[1])
    cuts = best[1]
    out, a = [], 0
    for b in cuts:
        out.append(idx[a:b])
        a = b
    return out


def groups_for(tokens, times):
    out, cur = [], []
    for i, tok in enumerate(tokens):
        cur.append(i)
        if tok.endswith(".") or i == len(tokens) - 1:
            out.extend(split_sentence(cur, tokens, times))
            cur = []
    return out


def word_html(tok):
    core = norm(tok)
    esc = html.escape(tok)
    if core in HIGHLIGHT:
        return f'<span class="cap-hl">{esc}</span>'
    return esc


def main():
    script = json.loads((HERE / "narration_script.json").read_text())
    cues = []
    for blk, at in zip(script, VOICE_AT):
        words = json.loads((HERE / "narration" / f"n{blk['id']}.words.json").read_text())
        tokens = blk["display"].split()
        times = align(tokens, words)
        for g in groups_for(tokens, times):
            start = at + times[g[0]][0]
            end = at + times[g[-1]][1]
            cues.append({"start": start, "end": end, "html": " ".join(word_html(tokens[j]) for j in g)})
    # aperturas y cierres: abrir 0.06 s antes de la primera palabra; cerrar al empezar el siguiente
    # o 0.35 s después de la última palabra
    for i, c in enumerate(cues):
        c["open"] = max(0.15, c["start"] - 0.06)
        nxt = cues[i + 1]["start"] - 0.06 if i + 1 < len(cues) else TOTAL
        c["close"] = min(nxt, c["end"] + 0.35)
        if i + 1 < len(cues) and cues[i + 1]["start"] - c["end"] < 0.6:
            c["close"] = nxt  # sin parpadeo entre grupos contiguos

    rows = []
    for i, c in enumerate(cues):
        rows.append(
            f'      <div class="cap" id="cap-{i}"><span class="cap-t">{c["html"]}</span></div>'
        )
    timing = json.dumps([[round(c["open"], 3), round(c["close"], 3)] for c in cues])
    doc = TEMPLATE.replace("%ROWS%", "\n".join(rows)).replace("%TIMING%", timing).replace(
        "%TOTAL%", f"{TOTAL:g}"
    )
    (ROOT / "compositions" / "captions.html").write_text(doc)
    (HERE / "captions.json").write_text(
        json.dumps(
            [{"start": round(c["open"], 3), "end": round(c["close"], 3), "html": c["html"]} for c in cues],
            ensure_ascii=False,
            indent=1,
        )
    )
    print(len(cues), "grupos")
    for c in cues:
        plain = re.sub("<[^>]+>", "", c["html"])
        print(f'{c["open"]:7.2f} {c["close"]:7.2f}  {len(plain):2d}  {plain}')


TEMPLATE = """<template>
  <style>
    @font-face {
      font-family: "Montserrat";
      src: url("assets/fonts/Montserrat-var.woff2") format("woff2");
      font-weight: 100 900;
      font-style: normal;
    }
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .cap {
      position: absolute;
      left: 120px;
      width: 660px;
      bottom: 690px;
      opacity: 0;
      visibility: hidden;
      font-family: "Montserrat", sans-serif;
      font-weight: 600;
      font-size: 42px;
      line-height: 1.3;
      color: #f6eedf;
      text-align: left;
      overflow: visible;
    }
    .cap-t {
      display: inline;
      padding: 4px 14px;
      background: rgba(14, 10, 8, 0.4);
      border-radius: 6px;
      -webkit-box-decoration-break: clone;
      box-decoration-break: clone;
      text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
    }
    .cap-hl {
      color: #e3c27e;
    }
  </style>
  <div id="root" data-composition-id="captions" data-width="1080" data-height="1920" data-duration="%TOTAL%">
%ROWS%
  </div>
  <script>
    (function () {
      // [apertura, cierre] de cada grupo en segundos; generado por production/make_captions.py
      const T = %TIMING%;
      const tl = gsap.timeline({ paused: true });
      T.forEach(function (w, i) {
        const el = "#cap-" + i;
        tl.set(el, { visibility: "visible" }, w[0]);
        tl.fromTo(el, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.16, ease: "power2.out" }, w[0]);
        tl.to(el, { opacity: 0, duration: 0.12, ease: "power2.in" }, w[1] - 0.12);
        tl.set(el, { opacity: 0, visibility: "hidden" }, w[1]);
      });
      tl.set({}, {}, %TOTAL%);
      window.__timelines = window.__timelines || {};
      window.__timelines["captions"] = tl;
    })();
  </script>
</template>
"""

if __name__ == "__main__":
    main()
