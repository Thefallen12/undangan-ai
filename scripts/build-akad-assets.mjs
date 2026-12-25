import sharp from "sharp";
import path from "node:path";
import fs from "node:fs";

const SRC = path.resolve("_src/gen/Content Lain Lain");
const OUT = path.resolve("public/assets/akad");
fs.mkdirSync(OUT, { recursive: true });

async function getAlphaBbox(buf, W, H, y0 = 0, y1 = H) {
  const { data } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  let minX = W, minY = y1, maxX = 0, maxY = y0;
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < W; x++) {
      if (data[(y * W + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { minX, minY, maxX, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

(async () => {
  // 1. Golden rays & embers background (1080x1920)
  await sharp(path.join(SRC, "Gemini_Generated_Image_ee581dd918075002.jpeg"))
    .resize({ width: 1080, height: 1920, fit: "cover" })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(OUT, "bg.jpg"));
  console.log("Saved public/assets/akad/bg.jpg");

  // 2. Delicate ornate corner border frame (trim to ink bbox for exact CSS 9-slice border-image)
  const frameSrc = path.join(SRC, "Gemini_Generated_Image_ee581dd918075002.png");
  const fMeta = await sharp(frameSrc).metadata();
  const fBuf = await sharp(frameSrc).ensureAlpha().png().toBuffer();
  const fb = await getAlphaBbox(fBuf, fMeta.width, fMeta.height);
  const fCrop = await sharp(fBuf).extract({ left: fb.minX, top: fb.minY, width: fb.w, height: fb.h }).toBuffer();
  await sharp(fCrop).webp({ lossless: true, effort: 6 }).toFile(path.join(OUT, "frame.webp"));
  console.log("Saved frame.webp:", fb);

  // Measure top-left corner scroll size on trimmed frame for exact border-image-slice
  const { data: fd, info: fi } = await sharp(fCrop).raw().toBuffer({ resolveWithObject: true });
  let cEndX = 0;
  for (let x = 0; x < 300; x++) {
    let any = false;
    for (let y = 12; y < 220; y++) {
      if (fd[(y * fi.width + x) * 4 + 3] > 20) { any = true; break; }
    }
    if (!any) { cEndX = x; break; }
  }
  console.log("frame trimmed size:", fi.width, "x", fi.height, "corner scroll ends at x~", cEndX);

  // 3. Ornate golden filigree dome pavilion
  const pavSrc = path.join(SRC, "Gemini_Generated_Image_ee581dd918075002 (1).png");
  const pMeta = await sharp(pavSrc).metadata();
  const pBuf = await sharp(pavSrc).ensureAlpha().png().toBuffer();
  const pb = await getAlphaBbox(pBuf, pMeta.width, pMeta.height);
  const pad = 12;
  const px0 = Math.max(0, pb.minX - pad), py0 = Math.max(0, pb.minY - pad);
  const pw = Math.min(pMeta.width - px0, pb.w + pad * 2);
  const ph = Math.min(pMeta.height - py0, pb.h + pad * 2);
  await sharp(pBuf).extract({ left: px0, top: py0, width: pw, height: ph })
    .resize({ width: 920, kernel: "lanczos3" })
    .webp({ quality: 92, alphaQuality: 96 })
    .toFile(path.join(OUT, "pavilion.webp"));
  console.log("Saved pavilion.webp:", { px0, py0, pw, ph });

  // 4. Split halo (upper half) and pedestal dais (lower half)
  const hpSrc = path.join(SRC, "Gemini_Generated_Image_ee581dd918075002 (2).png");
  const hMeta = await sharp(hpSrc).metadata();
  const hBuf = await sharp(hpSrc).ensureAlpha().png().toBuffer();
  const midY = Math.floor(hMeta.height * 0.5);
  const hb = await getAlphaBbox(hBuf, hMeta.width, hMeta.height, 0, midY);
  const hPad = 14;
  const hx0 = Math.max(0, hb.minX - hPad), hy0 = Math.max(0, hb.minY - hPad);
  const hw = Math.min(hMeta.width - hx0, hb.w + hPad * 2);
  const hh = Math.min(midY - hy0, hb.h + hPad * 2);
  await sharp(hBuf).extract({ left: hx0, top: hy0, width: hw, height: hh })
    .resize({ width: 820, kernel: "lanczos3" })
    .webp({ quality: 92, alphaQuality: 96 })
    .toFile(path.join(OUT, "halo.webp"));
  console.log("Saved halo.webp:", { hx0, hy0, hw, hh });

  const db = await getAlphaBbox(hBuf, hMeta.width, hMeta.height, midY, hMeta.height);
  const dPad = 14;
  const dx0 = Math.max(0, db.minX - dPad), dy0 = Math.max(midY, db.minY - dPad);
  const dw = Math.min(hMeta.width - dx0, db.w + dPad * 2);
  const dh = Math.min(hMeta.height - dy0, db.h + dPad * 2);
  await sharp(hBuf).extract({ left: dx0, top: dy0, width: dw, height: dh })
    .resize({ width: 1080, kernel: "lanczos3" })
    .webp({ quality: 92, alphaQuality: 96 })
    .toFile(path.join(OUT, "pedestal.webp"));
  console.log("Saved pedestal.webp:", { dx0, dy0, dw, dh });
})();
