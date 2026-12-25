import sharp from "sharp";
import path from "node:path";

const SRC = path.resolve("_src/gen/Ar Rum/versi mobile");
const OUT = path.resolve("public/assets/arrum");

async function trimSave(inFile, outName, resizeW = 960, circleCrop = false) {
  let buf = await sharp(path.join(SRC, inFile)).ensureAlpha().png().toBuffer();
  const meta = await sharp(buf).metadata();
  const W = meta.width, H = meta.height;

  // Measure tight alpha bbox
  const { data } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });

  if (circleCrop) {
    // Pure symmetrical floral mandala circle (excludes static crest & clipped outer arc stubs)
    const cx = 754, cy = 1352, r = 735;
    const maskSvg = `<svg width="${W}" height="${H}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/></svg>`;
    buf = await sharp(buf)
      .composite([{ input: Buffer.from(maskSvg), blend: "dest-in" }])
      .png()
      .toBuffer();
    const sq = await sharp(buf).extract({ left: cx - r, top: cy - r, width: r * 2, height: r * 2 }).toBuffer();
    await sharp(sq).resize({ width: resizeW, height: resizeW, kernel: "lanczos3" })
      .webp({ quality: 88, alphaQuality: 94 })
      .toFile(path.join(OUT, outName));
    console.log(`Saved clean ${outName}: square ${resizeW}x${resizeW}`);
    return;
  }

  let minX = W, minY = H, maxX = 0, maxY = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (data[(y * W + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const pad = 6;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(W - 1, maxX + pad);
  maxY = Math.min(H - 1, maxY + pad);
  const w = maxX - minX + 1, h = maxY - minY + 1;

  const crop = await sharp(buf).extract({ left: minX, top: minY, width: w, height: h }).toBuffer();
  await sharp(crop)
    .resize({ width: Math.min(w, resizeW), kernel: "lanczos3" })
    .webp({ quality: 92, alphaQuality: 96 })
    .toFile(path.join(OUT, outName));
  console.log(`Saved ${outName}: x=${minX} y=${minY} w=${w} h=${h}`);
}

(async () => {
  await sharp(path.join(SRC, "Base Background.jpeg"))
    .resize({ width: 1080, height: 1920, fit: "cover" })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(OUT, "bg_mobile.jpg"));
  console.log("Saved bg_mobile.jpg (1080x1920)");

  await trimSave("Gemini_Generated_Image_af8711e2326e7de6.png", "mandala_mobile.webp", 920, true);
  await trimSave("Gemini_Generated_Image_af8711e2326e7de6 (1).png", "arabic_mobile.webp", 960);
  await trimSave("Gemini_Generated_Image_af8711e2326e7de6 (2).png", "translation_mobile.webp", 960);
})();
