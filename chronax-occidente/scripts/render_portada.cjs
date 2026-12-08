// Captura la portada vertical (1080x1920) desde portada/portada.html con el Chromium local.
// Uso: node scripts/render_portada.cjs [salida.png]
const path = require("path");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "..");
  const out = process.argv[2] || path.join(root, "exportaciones", "CHRONAX_Occidente_portada.png");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto("file://" + path.join(root, "portada", "portada.html"));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  await page.locator("#c").screenshot({ path: out });
  await browser.close();
  console.log(out);
})();
