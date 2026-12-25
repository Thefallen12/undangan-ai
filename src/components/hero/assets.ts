import * as THREE from "three";
import { ASSET_NAMES } from "./layout";

export type Mask = { w: number; h: number; data: Uint8Array };
export type Assets = {
  tex: Record<string, THREE.Texture>;
  masks: Record<string, Mask>;
  /** edge/porous pixels of the couple cutout: u,v (0..1, v up), rgb */
  pool: { uv: Float32Array; col: Float32Array; count: number };
  poolMobile: { uv: Float32Array; col: Float32Array; count: number };
};

const BASE = "/assets/";

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("failed " + url));
    img.src = url;
  });
}

function buildMask(img: HTMLImageElement, w = 96): Mask {
  const h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const data = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) data[i] = d[i * 4 + 3];
  return { w, h, data };
}

function samplePool(img: HTMLImageElement, max: number) {
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0);
  const px = x.getImageData(0, 0, W, H).data;
  const A = (i: number, j: number) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : px[(j * W + i) * 4 + 3]);
  const cand: number[] = [];
  const face = (i: number, j: number) => {
    const u = i / W, v = j / H;
    const a = ((u - 0.34) / 0.17) ** 2 + ((v - 0.14) / 0.16) ** 2;
    const b = ((u - 0.56) / 0.16) ** 2 + ((v - 0.19) / 0.15) ** 2;
    return a < 1 || b < 1;
  };
  for (let j = 2; j < H - 2; j += 1) {
    for (let i = 2; i < W - 2; i += 1) {
      const a = A(i, j);
      if (a < 10) continue;
      if (j > H - 4) continue; // bottom crop edge is off-screen, no dust there
      if (face(i, j)) continue;
      const r = 4;
      const mn = Math.min(A(i - r, j), A(i + r, j), A(i, j - r), A(i, j + r), A(i - r, j - r), A(i + r, j + r), A(i - r, j + r), A(i + r, j - r));
      if (mn < 235 || a < 200) cand.push(i, j);
    }
  }
  const n = Math.min(max, cand.length / 2);
  const uv = new Float32Array(max * 2);
  const col = new Float32Array(max * 3);
  for (let k = 0; k < max; k++) {
    const p = Math.floor(Math.random() * (cand.length / 2)) * 2;
    const i = cand[p] + (Math.random() - 0.5), j = cand[p + 1] + (Math.random() - 0.5);
    uv[k * 2] = i / W;
    uv[k * 2 + 1] = 1 - j / H;
    const o = (cand[p + 1] * W + cand[p]) * 4;
    col[k * 3] = px[o] / 255; col[k * 3 + 1] = px[o + 1] / 255; col[k * 3 + 2] = px[o + 2] / 255;
  }
  return { uv, col, count: n > 0 ? max : 0 };
}

export async function loadAssets(onProgress?: (p: number) => void): Promise<Assets> {
  let done = 0;
  const imgs = await Promise.all(
    ASSET_NAMES.map(async (n) => {
      const im = await loadImage(BASE + n);
      onProgress?.(++done / ASSET_NAMES.length);
      return [n, im] as const;
    }),
  );
  const tex: Record<string, THREE.Texture> = {};
  const masks: Record<string, Mask> = {};
  let pool!: Assets["pool"];
  let poolMobile!: Assets["poolMobile"];
  for (const [n, im] of imgs) {
    const id = n.replace(/\.(webp|jpg|png)$/, "");
    const t = new THREE.Texture(im);
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    tex[id] = t;
    if (id.startsWith("frame_")) masks[id.slice(6)] = buildMask(im);
    if (id === "couple") pool = samplePool(im, 16000);
    if (id === "couple_mobile") poolMobile = samplePool(im, 6000);
  }
  return { tex, masks, pool, poolMobile: poolMobile ?? pool };
}
