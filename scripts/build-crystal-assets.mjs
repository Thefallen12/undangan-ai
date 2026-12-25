// Extracts and optimizes assets for Crystals 01 & 02 + Gallery.
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = path.join(root, "_src");
const out = path.join(root, "public", "assets");
fs.mkdirSync(out, { recursive: true });

async function cut(inputPath, outName, maskTopRight = false) {
  let buf = fs.readFileSync(inputPath);
  if (maskTopRight) {
    // Paint out Angga's torso in the upper-right of crop_isra.png so bg removal keeps only Isra cleanly
    const meta = await sharp(buf).metadata();
    const w = meta.width, h = meta.height;
    const svg = `<svg width="${w}" height="${h}"><polygon points="${Math.round(w*0.50)},0 ${w},0 ${w},${Math.round(h*0.36)} ${Math.round(w*0.72)},${Math.round(h*0.38)} ${Math.round(w*0.54)},${Math.round(h*0.18)}" fill="#b39a79"/></svg>`;
    buf = await sharp(buf).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
  }
  const { removeBackground } = await import("@imgly/background-removal-node");
  const blob = await removeBackground(new Blob([buf], { type: "image/png" }), {
    model: "medium",
    output: { format: "image/png" },
  });
  const cutBuf = Buffer.from(await blob.arrayBuffer());
  await sharp(cutBuf)
    .resize({ width: 900, withoutEnlargement: true })
    .webp({ quality: 92, alphaQuality: 100 })
    .toFile(path.join(out, outName + ".webp"));
  await sharp(cutBuf)
    .resize({ width: 900, withoutEnlargement: true })
    .png()
    .toFile(path.join(src, outName + "_cut.png"));
  console.log("saved", outName);
}

const which = process.argv.slice(2);
if (which.includes("backdrops")) {
  await sharp(path.join(src, "gen", "backdrop_groom.jpg"))
    .resize(960, 1280, { fit: "cover" })
    .jpeg({ quality: 88 })
    .toFile(path.join(out, "backdrop_groom.jpg"));
  await sharp(path.join(src, "gen", "backdrop_bride.jpg"))
    .resize(960, 1280, { fit: "cover" })
    .jpeg({ quality: 88 })
    .toFile(path.join(out, "backdrop_bride.jpg"));
  console.log("backdrops ready");
}
if (which.includes("angga")) {
  // Also save full studio jpg for modal
  await sharp(path.join(src, "gen", "angga_solo.jpg"))
    .resize(900, 1200, { fit: "cover" })
    .jpeg({ quality: 90 })
    .toFile(path.join(out, "portrait_angga_full.jpg"));
  const pngBuf = await sharp(path.join(src, "gen", "angga_solo.jpg")).png().toBuffer();
  fs.writeFileSync(path.join(src, "angga_solo.png"), pngBuf);
  await cut(path.join(src, "angga_solo.png"), "portrait_angga", false);
}
if (which.includes("isra_fallback")) {
  // Real pixel cutout of Isra from ref_crystal.jpg (exact 1:1 likeness!)
  await sharp(path.join(src, "ref_crystal.jpg"))
    .extract({ left: 790, top: 380, width: 390, height: 470 })
    .resize(780, 940, { kernel: "lanczos3" })
    .png()
    .toFile(path.join(src, "isra_src.png"));
  await cut(path.join(src, "isra_src.png"), "portrait_isra", true);
}
if (which.includes("isra_solo")) {
  await sharp(path.join(src, "gen", "isra_solo.jpg"))
    .resize(900, 1200, { fit: "cover" })
    .jpeg({ quality: 90 })
    .toFile(path.join(out, "portrait_isra_full.jpg"));
  const pngBuf = await sharp(path.join(src, "gen", "isra_solo.jpg")).png().toBuffer();
  fs.writeFileSync(path.join(src, "isra_solo.png"), pngBuf);
  await cut(path.join(src, "isra_solo.png"), "portrait_isra", false);
}
