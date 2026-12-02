/**
 * QA del movimiento con el Chrome del sistema (playwright-core).
 * Uso: node scripts/qa-motion.mjs [--base=http://localhost:5000]
 * Comprueba: errores de consola, Lenis activo, cortina entre páginas,
 * sección horizontal fijada, fotos visibles tras el revelado y que con
 * `prefers-reduced-motion: reduce` no quede nada oculto.
 */
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=") ?? d;
const BASE = arg("base", "http://localhost:5000");
const EXEC = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
await mkdir("qa-output/motion", { recursive: true });

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const results = [];
const ok = (name, pass, info = "") => results.push({ test: name, ok: pass ? "✓" : "✗", info });

async function scrollThrough(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.5) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 140));
    }
    await new Promise((r) => setTimeout(r, 2200));
  });
}

/* 1. Escritorio con movimiento */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/hydrat|inject_|Failed to load resource/.test(m.text()) && errors.push(m.text()));
  page.on("response", (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url()}`));
  await page.goto(`${BASE}/es`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  ok("Lenis activo (html.lenis)", await page.evaluate(() => document.documentElement.classList.contains("lenis")));
  ok("Motor de movimiento listo", await page.evaluate(() => document.documentElement.classList.contains("motion-ready")));

  // Sección horizontal: se fija y el carril se desplaza.
  const h = await page.evaluate(async () => {
    const s = document.querySelector("[data-hscroll]");
    const track = s?.querySelector("[data-hscroll-track]");
    if (!s || !track) return null;
    const top = s.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + 600);
    await new Promise((r) => setTimeout(r, 1500));
    return { x: new DOMMatrix(getComputedStyle(track).transform).m41, top: Math.round(s.getBoundingClientRect().top) };
  });
  ok("Historia: scroll horizontal fijado", !!h && h.x < -100 && Math.abs(h.top) < 4, JSON.stringify(h));
  await page.screenshot({ path: "qa-output/motion/hscroll.png" });

  await scrollThrough(page);
  const hiddenPhotos = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-photo]")).filter((el) => {
      const cp = getComputedStyle(el).clipPath;
      return cp && cp !== "none" && cp.includes("100%");
    }).length
  );
  ok("Fotos visibles tras revelarse", hiddenPhotos === 0, `${hiddenPhotos} ocultas`);

  const hiddenText = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-reveal], [data-reveal-item]")).filter((el) => getComputedStyle(el).opacity === "0").length
  );
  ok("Textos visibles tras revelarse", hiddenText === 0, `${hiddenText} ocultos`);

  // Cortina al navegar a otra página.
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.click('header nav a[href="/es/quienes-somos"]');
  await page.waitForURL("**/es/quienes-somos");
  await page.waitForTimeout(150);
  const curtain = await page.evaluate(() => {
    const c = document.querySelector(".route-curtain");
    return c ? { hidden: c.hidden, clip: getComputedStyle(c).clipPath } : null;
  });
  await page.screenshot({ path: "qa-output/motion/curtain.png" });
  ok("Cortina visible al navegar", !!curtain && !curtain.hidden, JSON.stringify(curtain));
  await page.waitForTimeout(2200);
  ok(
    "Cortina retirada después",
    await page.evaluate(() => document.querySelector(".route-curtain")?.hidden === true)
  );
  ok("Navegación a Quiénes somos", page.url().endsWith("/es/quienes-somos"), page.url());
  await page.screenshot({ path: "qa-output/motion/about-top.png" });
  ok("Sin errores de consola", errors.length === 0, errors.slice(0, 3).join(" | "));
  await ctx.close();
}

/* 1b. Páginas interiores: todas las fotos reveladas y sin paneles de color pendientes */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  for (const path of ["/es/quienes-somos", "/es/nuestra-labor", "/es/historias", "/es/impacto", "/es/colabora", "/en/get-help"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await scrollThrough(page);
    const r = await page.evaluate(() => ({
      photos: document.querySelectorAll("[data-photo]").length,
      hidden: Array.from(document.querySelectorAll("[data-photo]")).filter((el) => (getComputedStyle(el).clipPath || "").includes("100%")).length,
      wipes: document.querySelectorAll(".photo-wipe").length,
    }));
    ok(`Fotos ${path}`, r.hidden === 0 && r.wipes === 0, `${r.photos} fotos · ${r.hidden} ocultas · ${r.wipes} paneles`);
  }
  await ctx.close();
}

/* 2. Movimiento reducido: nada oculto, sin Lenis */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/es`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  ok("Reducido: sin Lenis", !(await page.evaluate(() => document.documentElement.classList.contains("lenis"))));
  const hidden = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-reveal], [data-reveal-item], [data-hero-fade], [data-photo]")).filter((el) => {
      const s = getComputedStyle(el);
      return s.opacity === "0" || (s.clipPath && s.clipPath.includes("100%"));
    }).length
  );
  ok("Reducido: todo visible", hidden === 0, `${hidden} ocultos`);
  await page.screenshot({ path: "qa-output/motion/reduced.png", fullPage: false });
  await ctx.close();
}

/* 3. Móvil */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/es`, { waitUntil: "networkidle" });
  await scrollThrough(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok("Móvil: sin scroll horizontal", overflow <= 1, `${overflow}px`);
  ok("Móvil: sin errores", errors.length === 0, errors.slice(0, 3).join(" | "));
  await ctx.close();
}

await browser.close();
console.table(results);
if (results.some((r) => r.ok === "✗")) process.exitCode = 1;
