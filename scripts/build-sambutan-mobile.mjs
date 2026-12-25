import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const SRC = path.resolve("_src/gen/Sambutan");
const OUT = path.resolve("public/assets");

async function saveMaskedBox(buf, W, H, maskSvg, outName) {
  const masked = await sharp(buf)
    .composite([{ input: Buffer.from(maskSvg), blend: "dest-in" }])
    .png()
    .toBuffer();

  // Compute tight non-transparent bounding box manually (avoids sharp extract+trim quirk)
  const { data } = await sharp(masked).raw().toBuffer({ resolveWithObject: true });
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
  const pad = 4;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(W - 1, maxX + pad);
  maxY = Math.min(H - 1, maxY + pad);
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;

  const crop = await sharp(masked).extract({ left: minX, top: minY, width: w, height: h }).toBuffer();
  await sharp(crop)
    .webp({ quality: 90, alphaQuality: 96 })
    .toFile(path.join(OUT, outName));

  console.log(`${outName}: x=${minX} y=${minY} w=${w} h=${h}`);
  return { x: minX, y: minY, w, h };
}

(async () => {
  // 1. Mobile burgundy damask + wooden wainscoting + floor background (1512x2688 -> 1080x1920)
  await sharp(path.join(SRC, "base Background versi Mobile.jpeg"))
    .resize({ width: 1080, height: 1920, fit: "cover" })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(OUT, "wall_mobile.jpg"));
  console.log("Saved public/assets/wall_mobile.jpg (1080x1920)");

  // 2. Load master 1512x2688 transparent frames & florals layer
  const srcPath = path.join(SRC, "Floating Frames & Floral Accents mobile.png");
  const meta = await sharp(srcPath).metadata();
  const W = meta.width, H = meta.height;
  const rawPng = await sharp(srcPath).ensureAlpha().png().toBuffer();

  // Exact polygon masks separating all 6 elements with generous margin inside transparent gaps
  const rectMask = (x, y, w, h) =>
    `<svg width="${W}" height="${H}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/></svg>`;
  const polyMask = (pts) =>
    `<svg width="${W}" height="${H}"><polygon points="${pts}" fill="#fff"/></svg>`;

  const boxes = {
    // Top-left & top-right rose garlands (left bands: 257..634, right bands: 256..630)
    m_fl_tl: await saveMaskedBox(rawPng, W, H, rectMask(0, 0, 750, 700), "m_fl_tl.webp"),
    m_fl_tr: await saveMaskedBox(rawPng, W, H, rectMask(760, 0, W - 760, 700), "m_fl_tr.webp"),
    // Left paintings (gap between y=1155 and y=1174)
    m_tl: await saveMaskedBox(rawPng, W, H, rectMask(0, 700, 750, 464), "m_frame_tl.webp"),
    m_bl: await saveMaskedBox(rawPng, W, H, rectMask(0, 1164, 750, 600), "m_frame_bl.webp"),
    // Right paintings (clean diagonal gap: x=1250 -> y=1172, x=1490 -> y=1112)
    m_tr: await saveMaskedBox(rawPng, W, H, polyMask(`760,700 ${W},700 ${W},1110 1440,1128 1320,1158 1250,1172 760,1272`), "m_frame_tr.webp"),
    m_br: await saveMaskedBox(rawPng, W, H, polyMask(`760,1272 1250,1172 1320,1158 1440,1128 ${W},1110 ${W},1760 760,1760`), "m_frame_br.webp"),
  };

  // Save exact 1512x2688 plate coords
  fs.writeFileSync(
    path.resolve("src/data/mobileLayout.generated.json"),
    JSON.stringify({ plate: { w: W, h: H }, parts: boxes }, null, 2) + "\n",
  );
  console.log("Saved src/data/mobileLayout.generated.json");
})();
