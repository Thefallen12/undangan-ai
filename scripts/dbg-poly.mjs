import sharp from "sharp";
const polys = {
  br: ["968,384 1344,266 1344,598 1296,618 930,548", "cyan"],
  tr: ["931,114 1162,9 1243,251 1003,302", "lime"],
  tl: ["127,72 405,168 372,380 69,334", "cyan"],
  bl: ["21,377 279,336 347,546 92,626", "lime"],
};
const svg = `<svg width="1344" height="756">${Object.values(polys).map(([p, c]) => `<polygon points="${p}" fill="none" stroke="${c}" stroke-width="1.5"/>`).join("")}</svg>`;
await sharp("_src/gen/plate_frames.jpg").composite([{ input: Buffer.from(svg) }]).png().toFile("_src/dbg_poly.png");
