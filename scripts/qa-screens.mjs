/**
 * Capturas de QA a página completa con el Chrome del sistema (playwright-core).
 * Uso: npm run qa:screens -- [--base=http://localhost:5000] [--paths=/es,/en] [--widths=390,1440] [--reduced]
 * Salida: ./qa-output/<ancho>/<ruta>.png (carpeta ignorada por git).
 */
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=") ?? d;
const BASE = arg("base", process.env.QA_BASE_URL ?? "http://localhost:5000");
const PATHS = arg("paths", "/es,/en").split(",");
const WIDTHS = arg("widths", "390,768,1440,1920").split(",").map(Number);
const REDUCED = process.argv.includes("--reduced");
// --frames: además, capturas de pantalla sucesivas (lo que ve la persona al hacer scroll).
const FRAMES = process.argv.includes("--frames");
const EXEC = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const errors = [];
for (const width of WIDTHS) {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : width < 1100 ? 1024 : 900 },
    deviceScaleFactor: 1,
    reducedMotion: REDUCED ? "reduce" : "no-preference",
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`[${width}] pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`[${width}] console: ${m.text()}`));
  for (const p of PATHS) {
    await page.goto(BASE + p, { waitUntil: "networkidle" });
    // Recorre la página para disparar ScrollTrigger y carga diferida.
    await page.evaluate(async () => {
      const step = innerHeight * 0.6;
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      await new Promise((r) => setTimeout(r, 1200));
      scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 1600));
    });
    const dir = path.join("qa-output", `${width}${REDUCED ? "-reduced" : ""}`);
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `${p.replace(/^\//, "").replace(/\//g, "_") || "root"}.png`);
    await page.screenshot({ path: file, fullPage: true });
    console.log("✓", file);
    if (FRAMES) {
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      const vh = page.viewportSize().height;
      let i = 0;
      for (let y = 0; y < total; y += Math.round(vh * 0.85)) {
        await page.evaluate((yy) => scrollTo(0, yy), y);
        await page.waitForTimeout(1300);
        await page.screenshot({ path: file.replace(/\.png$/, `-f${String(i++).padStart(2, "0")}.png`) });
      }
      console.log(`  ${i} frames`);
    }
  }
  await ctx.close();
}
await browser.close();
if (errors.length) {
  console.log("\nErrores en consola:\n" + [...new Set(errors)].join("\n"));
  process.exitCode = 1;
}
