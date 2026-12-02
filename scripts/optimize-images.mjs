/**
 * Pipeline de imágenes de Hogares Victoria.
 *
 * Lee los ORIGINALES de `RECURSOS/IMAGENES:LOGO/` (nunca los modifica) y genera
 * versiones optimizadas en `public/images/` (WebP, sin metadatos EXIF/GPS).
 *
 * Uso:  npm run images
 *
 * Para añadir una foto nueva: añade una entrada a `PHOTOS` con el archivo
 * original y el nombre de salida, ejecuta el script y referencia la imagen
 * en `src/content/media.ts`.
 */
import sharp from "sharp";
import { mkdir, access, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "RECURSOS", "IMAGENES:LOGO");
const OUT = path.join(ROOT, "public", "images");
const BRAND = path.join(ROOT, "public", "brand");
const APP = path.join(ROOT, "src", "app");

/** @type {{src:string,out:string,width?:number,crop?:{top?:number,bottom?:number,left?:number,right?:number}}[]} */
const PHOTOS = [
  // Hero y manifiesto
  { src: "IMG_4722.jpeg", out: "hero-lago", width: 2400 },
  // Recortes dirigidos del hero: escritorio (grupo a la derecha) y móvil (vertical)
  { src: "IMG_4722.jpeg", out: "hero-lago-desktop", width: 2400, crop: { right: 0.25, top: 0.23, bottom: 0.1435 } },
  { src: "IMG_4722.jpeg", out: "hero-lago-mobile", width: 1100, crop: { left: 0.29, right: 0.25 } },
  { src: "ERIC.png", out: "manifiesto-abrazo", width: 1600 },
  // Vida en el hogar
  { src: "IMG_6860.jpeg", out: "hogar-mesa", width: 2000 },
  { src: "IMG_6954.jpeg", out: "hogar-grupo", width: 2000 },
  { src: "IMG_5990.jpeg", out: "hogar-patio", width: 2000 },
  { src: "IMG_4553.jpeg", out: "estudio-mesa", width: 2000 },
  { src: "IMG_4173.jpeg", out: "estudio-mesa-2", width: 2000 },
  { src: "IMG_5978.jpeg", out: "formacion-carpa", width: 2000 },
  // Fe y comunidad
  { src: "IMG_4549.jpeg", out: "campo-oracion", width: 2400 },
  // Hero (desde nov. 2026): el grupo en el campo al atardecer. Escritorio 16:9 y recorte vertical para móvil.
  { src: "IMG_4549.jpeg", out: "hero-campo-desktop", width: 2400 },
  { src: "IMG_4549.jpeg", out: "hero-campo-movil", width: 1100, crop: { left: 0.36, right: 0.22 } },
  { src: "IMG_4637.jpeg", out: "lago-alabanza", width: 2000 },
  { src: "4ce0888b-3ee4-4c19-93b2-71c624bc3d0f.jpg", out: "lago-alabanza-2", width: 2000 },
  { src: "IMG_4712.jpeg", out: "bautismo-lago", width: 2000 },
  { src: "b7b40dbb-5a3f-4f01-a78c-4695d0a8b89e.jpg", out: "bautismo-lago-2", width: 1920 },
  // Necesidades básicas
  { src: "IMG_4462.jpeg", out: "alimentos-equipo", width: 2000 },
  { src: "IMG_4464.jpeg", out: "alimentos-furgoneta", width: 2000 },
  // Intervención en calle (sin rostros de personas vulnerables)
  { src: "08.png", out: "calle-equipo", width: 1920, crop: { bottom: 0.05 } },
  { src: "WhatsApp Image 2023-07-29 at 11.08.42.jpeg", out: "calle-tienda", width: 2000 },
  { src: "WhatsApp Image 2023-07-29 at 11.06.47.jpeg", out: "calle-orientacion", width: 1600 },
  // Historia, reconocimientos y medios
  { src: "luis y vangie.jpg", out: "fundadores-luis-vangie", width: 1242 },
  { src: "CONDECORACION 4.png", out: "congreso-peru-1", width: 2000 },
  { src: "CONDECORACION 6.png", out: "congreso-peru-podio", width: 2000 },
  { src: "CONDECORACION 7.png", out: "congreso-peru-2", width: 2000 },
  { src: "CONDECORACION 2.png", out: "congreso-peru-3", width: 1374 },
  { src: "CONDECORACION chorrillos.png", out: "chorrillos-reconocimiento", width: 1458 },
  { src: "CONDECORACION chorrillos 2.png", out: "chorrillos-reconocimiento-2", width: 1616 },
  { src: "IMG_6092.jpeg", out: "tbn-entrevista", width: 2000 },
  { src: "FOTO 3.png", out: "evento-internacional", width: 985 },
];

const VIDEOS = ["B4Gy3Mvl3hE", "1g5KEm85EIU", "_fUnDCAz2b4", "elCWeGCFSBs", "NcgyRNsVxjo"];

const exists = (p) => access(p).then(() => true, () => false);

async function photo({ src, out, width = 2000, crop }) {
  const input = path.join(SRC, src);
  let img = sharp(input).rotate(); // aplica orientación EXIF antes de descartar metadatos
  const meta = await img.metadata();
  if (crop) {
    const w = meta.width, h = meta.height;
    const left = Math.round((crop.left ?? 0) * w);
    const top = Math.round((crop.top ?? 0) * h);
    const width2 = w - left - Math.round((crop.right ?? 0) * w);
    const height2 = h - top - Math.round((crop.bottom ?? 0) * h);
    img = img.extract({ left, top, width: width2, height: height2 });
  }
  const dest = path.join(OUT, `${out}.webp`);
  const info = await img
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 76, effort: 5 })
    .toFile(dest);
  return { out, w: info.width, h: info.height, kb: Math.round(info.size / 1024) };
}

async function brand() {
  await mkdir(BRAND, { recursive: true });
  const logo = path.join(SRC, "LOGO.png");
  // Logo principal (PNG con transparencia, 2 tamaños)
  await sharp(logo).resize({ width: 342 }).png({ compressionLevel: 9 }).toFile(path.join(BRAND, "logo-hogares-victoria.png"));
  await sharp(logo).webp({ quality: 90 }).toFile(path.join(BRAND, "logo-hogares-victoria.webp"));
  await sharp(path.join(SRC, "LOGO SI SE PUEDE.png")).png({ compressionLevel: 9 }).toFile(path.join(BRAND, "si-se-puede.png"));
  // Iconos de la app (Next.js file conventions)
  const square = (size) =>
    sharp(logo)
      .resize({ width: Math.round(size * 0.9), height: Math.round(size * 0.9), fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .extend({
        top: Math.round(size * 0.05), bottom: size - Math.round(size * 0.9) - Math.round(size * 0.05),
        left: Math.round(size * 0.05), right: size - Math.round(size * 0.9) - Math.round(size * 0.05),
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      });
  await square(512).png().toFile(path.join(APP, "icon.png"));
  await sharp(logo)
    .resize({ width: 150, height: 150, fit: "contain", background: "#F5F1E8" })
    .extend({ top: 15, bottom: 15, left: 15, right: 15, background: "#F5F1E8" })
    .flatten({ background: "#F5F1E8" })
    .png()
    .toFile(path.join(APP, "apple-icon.png"));
  // Imagen Open Graph 1200x630: foto real + velo oscuro + logo oficial
  const bg = await sharp(path.join(SRC, "IMG_4722.jpeg")).rotate().resize(1200, 630, { fit: "cover", position: "centre" }).toBuffer();
  const veil = Buffer.from(
    `<svg width="1200" height="630"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#1F1D1B" stop-opacity=".78"/><stop offset=".6" stop-color="#1F1D1B" stop-opacity=".15"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/></svg>`
  );
  const mark = await sharp(logo).resize({ width: 330 }).toBuffer();
  await sharp(bg)
    .composite([{ input: veil }, { input: mark, left: 80, top: 172 }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(path.join(ROOT, "public", "og-hogares-victoria.jpg"));
}

async function videoPosters() {
  const dir = path.join(OUT, "videos");
  await mkdir(dir, { recursive: true });
  for (const id of VIDEOS) {
    const dest = path.join(dir, `${id}.webp`);
    if (await exists(dest)) continue;
    for (const q of ["maxresdefault", "sddefault", "hqdefault"]) {
      const res = await fetch(`https://i.ytimg.com/vi/${id}/${q}.jpg`);
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      const m = await sharp(buf).metadata();
      if ((m.width ?? 0) < 400) continue; // placeholder gris de YouTube
      await sharp(buf).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 74 }).toFile(dest);
      console.log(`  poster ${id} (${q})`);
      break;
    }
  }
}

async function documents() {
  const dir = path.join(ROOT, "public", "documentos");
  await mkdir(dir, { recursive: true });
  const base = "https://www.hogaresvictoria.es/wp-content/uploads/go-x/u";
  const docs = {
    "memoria-actividades-2025.pdf": `${base}/2dcb082c-c8c8-4720-bfe0-341689588982/memoria-ACTIVIDADES-2025.pdf`,
    "memoria-economica-2025.pdf": `${base}/d1090e2b-3248-4fab-80d6-ca443bc2d442/memoria-economica-2025.pdf`,
    "memoria-actividades-2024.pdf": `${base}/94348588-e413-40b4-9770-e89c00faf7e6/Memoria-de-Actividades-Asociacion-Hogares-Victoria-2024_1.pdf`,
    "memoria-economica-2024.pdf": `${base}/3e0f1fa2-7ca9-44a4-9433-7d84f1be8b8c/Memoria-Economica-Asociacion-Hogares-Victoria-2024_1.pdf`,
  };
  for (const [name, url] of Object.entries(docs)) {
    const dest = path.join(dir, name);
    if (await exists(dest)) continue;
    const res = await fetch(url);
    if (!res.ok) { console.warn(`  ! no se pudo descargar ${name}: HTTP ${res.status}`); continue; }
    await writeFile(dest, Buffer.from(await res.arrayBuffer()));
    console.log(`  documento ${name}`);
  }
}

await mkdir(OUT, { recursive: true });
const report = [];
for (const p of PHOTOS) report.push(await photo(p));
console.table(report);
await brand();
console.log("  brand + iconos + OG listos");
await videoPosters();
await documents();

