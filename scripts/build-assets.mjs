// Builds all layered assets from the reference + generated clean plates.
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = path.join(root, "_src");
const out = path.join(root, "public", "assets");
fs.mkdirSync(out, { recursive: true });

const PW = 1344, PH = 756; // plate space == layout space

// polygons (plate coords) of the outer edge of each frame
const frames = {
  central: [[308, 32], [1024, 32], [1024, 558], [308, 558]],
  tl: [[127, 72], [405, 168], [372, 380], [69, 334]],
  bl: [[21, 377], [279, 336], [347, 546], [92, 626]],
  tr: [[931, 114], [1162, 9], [1243, 251], [1003, 302]],
  br: [[978, 372], [1344, 262], [1344, 290], [1290, 616], [932, 551]],
};

async function cutFrames() {
  const plate = path.join(src, "gen", "plate_frames.jpg");
  const meta = {};
  for (const [name, poly] of Object.entries(frames)) {
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const pad = 3;
    const x0 = Math.max(0, Math.min(...xs) - pad), y0 = Math.max(0, Math.min(...ys) - pad);
    const x1 = Math.min(PW, Math.max(...xs) + pad), y1 = Math.min(PH, Math.max(...ys) + pad);
    const w = x1 - x0, h = y1 - y0;
    const pts = poly.map((p) => `${p[0] - x0},${p[1] - y0}`).join(" ");
    const mask = Buffer.from(`<svg width="${w}" height="${h}"><polygon points="${pts}" fill="#fff" stroke="#fff" stroke-width="-1"/></svg>`);
    const crop = await sharp(plate).extract({ left: x0, top: y0, width: w, height: h })
      .resize(w * 2, h * 2, { kernel: "lanczos3" }).png().toBuffer();
    const maskBig = await sharp(mask, { density: 144 }).resize(w * 2, h * 2).png().toBuffer();
    await sharp(crop).ensureAlpha().composite([{ input: maskBig, blend: "dest-in" }]).webp({ quality: 90, alphaQuality: 100 }).toFile(path.join(out, `frame_${name}.webp`));
    meta[name] = { x: x0, y: y0, w, h };
  }
  return meta;
}

async function cutFlowers() {
  const boxes = {
    f_tl: [285, 10, 225, 205], f_tr: [815, 12, 220, 195], f_l: [0, 328, 160, 192],
    f_bc: [300, 408, 185, 185], f_r: [1180, 235, 164, 185],
  };
  const { data, info } = await sharp(path.join(src, "gen", "flowers_green.jpg")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.from(data);
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const d = g - Math.max(r, b);
    let a = 1 - Math.min(1, Math.max(0, (d - 25) / 90));
    if (d > 115) a = 0;
    rgba[i + 3] = Math.round(a * 255);
    if (d > 0) rgba[i + 1] = Math.max(r, b) + Math.min(d, 0); // despill
  }
  const full = sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } });
  const meta = {};
  for (const [name, [x, y, w, h]] of Object.entries(boxes)) {
    const buf = await full.clone().extract({ left: x, top: y, width: w, height: h }).resize(w * 3, h * 3, { kernel: "lanczos3" }).png().toBuffer();
    const t = await sharp(buf).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
    const off = t.info.trimOffsetLeft ?? 0, offT = t.info.trimOffsetTop ?? 0;
    await sharp(t.data).webp({ quality: 92, alphaQuality: 100 }).toFile(path.join(out, `${name}.webp`));
    meta[name] = { x: x - off / 3 * -1 + 0, y: y - offT / 3 * -1 + 0, w: t.info.width / 3, h: t.info.height / 3 };
    // trimOffset is negative in sharp; recompute precisely
    meta[name].x = x + Math.abs(off) / 3;
    meta[name].y = y + Math.abs(offT) / 3;
  }
  return meta;
}

async function wall() {
  await sharp(path.join(src, "gen", "wall_empty.jpg")).resize(2560, 1440, { kernel: "lanczos3" }).jpeg({ quality: 88 }).toFile(path.join(out, "wall.jpg"));
}

async function couple() {
  const ref = path.join(src, "reference.jpg");
  const box = { left: 735, top: 470, width: 565, height: 655 };
  const crop = await sharp(ref).extract(box).png().toBuffer();
  const { removeBackground } = await import("@imgly/background-removal-node");
  const blob = await removeBackground(new Blob([crop], { type: "image/png" }), { model: "medium", output: { format: "image/png" } });
  const cut0 = Buffer.from(await blob.arrayBuffer());
  // paint over the baked gold button (hidden by the DOM button anyway) by stretching the row above it
  const raw = await sharp(cut0).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = raw.info.width, buf = Buffer.from(raw.data);
  for (let x = 64; x < 468; x++) {
    const si = (514 * W + x) * 4;
    for (let y = 518; y < 616; y++) {
      const di = (y * W + x) * 4;
      const n = (Math.random() - 0.5) * 6;
      buf[di] = Math.max(0, buf[si] + n); buf[di + 1] = Math.max(0, buf[si + 1] + n); buf[di + 2] = Math.max(0, buf[si + 2] + n); buf[di + 3] = buf[si + 3];
    }
  }
  const cut = await sharp(buf, { raw: { width: W, height: raw.info.height, channels: 4 } }).png().toBuffer();  fs.writeFileSync(path.join(src, "couple_cut_raw.png"), cut);
  await sharp(cut).webp({ quality: 94, alphaQuality: 100 }).toFile(path.join(out, "couple.webp"));
  await sharp(cut).png().toFile(path.join(out, "couple.png"));
  const k = PW / 2000;
  return { x: box.left * k, y: box.top * k, w: box.width * k, h: box.height * k, px: { w: box.width, h: box.height } };
}

const which = process.argv.slice(2);
const run = (n) => which.length === 0 || which.includes(n);
const layout = {};
if (run("frames")) layout.frames = await cutFrames();
if (run("flowers")) layout.flowers = await cutFlowers();
if (run("wall")) await wall();
if (run("couple")) layout.couple = await couple();
const lp = path.join(root, "src", "data", "layout.generated.json");
fs.mkdirSync(path.dirname(lp), { recursive: true });
const prev = fs.existsSync(lp) ? JSON.parse(fs.readFileSync(lp, "utf8")) : {};
fs.writeFileSync(lp, JSON.stringify({ ...prev, ...layout, plate: { w: PW, h: PH } }, null, 1));
console.log(JSON.stringify(layout));





