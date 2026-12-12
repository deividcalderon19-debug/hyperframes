// Genera cover/portada.jpg (1080 × 1920) a partir de cover/portada.html.
// Uso: node production/make_cover.cjs   (requiere playwright con Chromium)
//
// El fondo, cover/fondo.jpg, es el fotograma de 96 s de la composición world sin
// las capas de rótulos y subtítulos (snapshot de una copia del proyecto con
// #overlays y #captions ocultos).
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

(async () => {
  // Las fuentes se cargan desde file://; Chromium las bloquea sin este permiso.
  const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  try {
    const page = await browser.newPage({
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: 1,
    });
    await page.goto(pathToFileURL(path.join(root, "cover", "portada.html")).href);
    await page.waitForFunction(() => window.__coverReady === true, null, { timeout: 30000 });
    const fonts = await page.evaluate(() =>
      ["600 100px Cinzel", "italic 500 60px 'Cormorant Garamond'", "500 20px Montserrat"].map(
        (f) => [f, document.fonts.check(f)],
      ),
    );
    const missing = fonts.filter(([, ok]) => !ok).map(([f]) => f);
    if (missing.length) throw new Error("Fuentes sin cargar: " + missing.join(", "));
    const size = await page.evaluate(() => window.__coverTitleSize);
    await page.screenshot({
      path: path.join(root, "cover", "portada.jpg"),
      type: "jpeg",
      quality: 92,
    });
    console.log("cover/portada.jpg · título a " + size + " px");
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
