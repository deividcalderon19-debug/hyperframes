// Captura la portada vertical (1080×1920) desde build/cover/portada.html.
// uso: node build/cover/shoot_cover.mjs http://127.0.0.1:8765/build/cover/portada.html deliverables/portada.png
import { chromium } from "playwright";
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1080, height: 1920 },
  deviceScaleFactor: 1,
});
await page.goto(url);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: out });
await browser.close();
