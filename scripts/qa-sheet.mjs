/**
 * Une los fotogramas de qa-screens (--frames) en hojas de contacto JPG.
 * Uso: node scripts/qa-sheet.mjs <carpeta> <prefijoSalida> [anchoTile=720] [cols=2] [filas=2]
 */
import sharp from "sharp";
import { readdirSync } from "node:fs";
const [dir, out, tw = "720", cols = "2", rows = "2"] = process.argv.slice(2);
const W = +tw, C = +cols, R = +rows, N = C * R;
const files = readdirSync(dir).filter((x) => /-f\d+\.png$/.test(x)).sort();
for (let i = 0; i < files.length; i += N) {
  const tiles = await Promise.all(files.slice(i, i + N).map((x) => sharp(`${dir}/${x}`).resize({ width: W }).toBuffer({ resolveWithObject: true })));
  const th = tiles[0].info.height;
  await sharp({ create: { width: W * C + (C - 1) * 8, height: th * R + (R - 1) * 8, channels: 3, background: "#777" } })
    .composite(tiles.map((b, j) => ({ input: b.data, left: (j % C) * (W + 8), top: Math.floor(j / C) * (th + 8) })))
    .jpeg({ quality: 72 })
    .toFile(`${out}-${i / N}.jpg`);
}
console.log(`${files.length} fotogramas → ${Math.ceil(files.length / N)} hojas`);
