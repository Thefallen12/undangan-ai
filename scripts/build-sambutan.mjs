// Extracts ultra-HD 2688x1512 Sambutan layers cleanly into public/assets/ + layout.generated.json
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = path.join(root, "_src", "gen", "Sambutan");
const out = path.join(root, "public", "assets");
const SW = 2688, SH = 1512;
const PW = 1344, PH = 756;

async function extractMaskedAndSave(inputPath, outFile, poly, maxW = 1100, quality = 92) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const x0 = Math.max(0, Math.min(...xs));
  const y0 = Math.max(0, Math.min(...ys));
  const x1 = Math.min(SW, Math.max(...xs));
  const y1 = Math.min(SH, Math.max(...ys));
  const w = x1 - x0;
  const h = y1 - y0;
  const pts = poly.map((p) => `${p[0] - x0},${p[1] - y0}`).join(" ");
  const maskSvg = Buffer.from(`<svg width="${w}" height="${h}"><polygon points="${pts}" fill="#fff"/></svg>`);
  const cropped = await sharp(inputPath).ensureAlpha().extract({ left: x0, top: y0, width: w, height: h }).png().toBuffer();
  const masked = await sharp(cropped).composite([{ input: maskSvg, blend: "dest-in" }]).png().toBuffer();
  const t = await sharp(masked).trim({ threshold: 2 }).toBuffer({ resolveWithObject: true });
  const offX = x0 + Math.abs(t.info.trimOffsetLeft ?? 0);
  const offY = y0 + Math.abs(t.info.trimOffsetTop ?? 0);
  await sharp(t.data)
    .resize({ width: Math.min(t.info.width, maxW), withoutEnlargement: true })
    .webp({ quality, alphaQuality: 100 })
    .toFile(path.join(out, outFile));
  return { x: offX / 2, y: offY / 2, w: t.info.width / 2, h: t.info.height / 2 };
}

async function trimAndSave(inputPath, outFile, box, maxW = 1400, quality = 92) {
  let buf;
  let bx = 0, by = 0;
  if (box) {
    bx = box.left; by = box.top;
    buf = await sharp(inputPath).ensureAlpha().extract(box).png().toBuffer();
  } else {
    buf = await sharp(inputPath).ensureAlpha().png().toBuffer();
  }
  const t = await sharp(buf).trim({ threshold: 2 }).toBuffer({ resolveWithObject: true });
  const offX = bx + Math.abs(t.info.trimOffsetLeft ?? 0);
  const offY = by + Math.abs(t.info.trimOffsetTop ?? 0);
  await sharp(t.data)
    .resize({ width: Math.min(t.info.width, maxW), withoutEnlargement: true })
    .webp({ quality, alphaQuality: 100 })
    .toFile(path.join(out, outFile));
  return { x: offX / 2, y: offY / 2, w: t.info.width / 2, h: t.info.height / 2 };
}

async function run() {
  // 1) Base damask wall background
  await sharp(path.join(src, "base Background.jpeg"))
    .resize(2560, 1440, { kernel: "lanczos3" })
    .jpeg({ quality: 90 })
    .toFile(path.join(out, "wall.jpg"));

  // 2) Central Frame & Mural Artwork
  const centralBox = await trimAndSave(path.join(src, "Central Frame & Mural Artwork.png"), "frame_central.webp", null, 1600, 92);

  // 3) The Bride & Groom
  const coupleMeta = await trimAndSave(path.join(src, "The Bride & Groom.png"), "couple.webp", null, 1000, 94);
  const coupleBuf = await sharp(path.join(out, "couple.webp")).metadata();
  const coupleBox = { ...coupleMeta, px: { w: coupleBuf.width, h: coupleBuf.height } };

  // 4) Slice the 4 tilted paintings + roses cleanly along their EXACT non-overlapping diagonal boundaries!
  const floatPath = path.join(src, "Floating Framed Paintings & Floral Accents.png");
  const tlBox = await extractMaskedAndSave(floatPath, "frame_tl.webp", [[0, 0], [1120, 0], [1120, 790], [0, 650]], 1100, 92);
  const blBox = await extractMaskedAndSave(floatPath, "frame_bl.webp", [[0, 650], [1120, 790], [1120, 1512], [0, 1512]], 1100, 92);
  const trBox = await extractMaskedAndSave(floatPath, "frame_tr.webp", [[1550, 0], [2688, 0], [2688, 495], [1550, 645]], 1100, 92);
  const brBox = await extractMaskedAndSave(floatPath, "frame_br.webp", [[1550, 645], [2688, 495], [2688, 1512], [1550, 1512]], 1100, 92);

  // Empty 4x4 transparent placeholders for legacy separate flower slots (roses now live ultra-sharp on the frame layers!)
  const emptyPng = await sharp({ create: { width: 4, height: 4, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).webp().toBuffer();
  const flowers = {};
  for (const fn of ["f_tl", "f_tr", "f_l", "f_bc", "f_r"]) {
    fs.writeFileSync(path.join(out, `${fn}.webp`), emptyPng);
    flowers[fn] = { x: 0, y: 0, w: 1, h: 1 };
  }

  // 5) Extract exact embossed gold title art, notched BUKA UNDANGAN button plaque, and ornate flourish!
  const textPath = path.join(src, "Gemini_Generated_Image_407f0743b7ebafe3.png");
  const titleBox = await trimAndSave(textPath, "hero_title.webp", { left: 780, top: 180, width: 1120, height: 450 }, 1200, 95);
  const btnBox = await trimAndSave(textPath, "hero_btn.webp", { left: 1020, top: 1290, width: 650, height: 190 }, 720, 95);
  const flourBox = await trimAndSave(textPath, "hero_flourish.webp", { left: 2100, top: 1350, width: 540, height: 130 }, 560, 95);

  const layout = {
    frames: { central: centralBox, tl: tlBox, bl: blBox, tr: trBox, br: brBox },
    flowers,
    couple: coupleBox,
    plate: { w: PW, h: PH },
  };
  fs.writeFileSync(path.join(root, "src", "data", "layout.generated.json"), JSON.stringify(layout, null, 2));
  console.log("ALL SAMBUTAN ASSETS DONE!", JSON.stringify({ centralBox, coupleBox, tlBox, blBox, trBox, brBox, titleBox, btnBox, flourBox }));
}

run().catch((e) => { console.error(e); process.exit(1); });
