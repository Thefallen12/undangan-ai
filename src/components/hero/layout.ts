import gen from "@/data/layout.generated.json";
import mGen from "@/data/mobileLayout.generated.json";

export type Item = {
  id: string;
  kind: "frame" | "flower" | "couple";
  tex: string;
  parent?: string;
  /** apparent center + size at the z=0 reference plane (world units) */
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  par: number; // extra pointer parallax distance
  lag: number; // spring stiffness (smaller = heavier / later)
  tilt: number;
  floatAmp: number;
  phase: number;
  exit: [number, number];
  order: number;
  hover?: boolean;
  sway?: number;
  delay: number;
};

export type Layout = {
  mode: "landscape" | "portrait";
  d: number; // camera distance
  visH: number; // visible height at z=0
  stageW: number;
  stageH: number;
  items: Item[];
  titleY: number; // normalised screen y (0 top) of the title block, for DOM
  frameBox: { cx: number; cy: number; w: number; h: number };
};

const U = 16 / 1344;
const CX = 672;
const CY = 378;
const wx = (x: number) => (x - CX) * U;
const wy = (y: number) => -(y - CY) * U;
export const FOV = 32;
const TAN = Math.tan((FOV * Math.PI) / 360);

type Box = { x: number; y: number; w: number; h: number };
const g = gen as unknown as { frames: Record<string, Box>; flowers: Record<string, Box>; couple: Box };

const base = (b: Box) => ({ x: wx(b.x + b.w / 2), y: wy(b.y + b.h / 2), w: b.w * U, h: b.h * U });

const P = {
  central: { z: -2.6, par: 0.12, lag: 5.5, tilt: 0.25, floatAmp: 0.04, exit: [0, 0] as [number, number], order: 11, delay: 0 },
  tl: { z: -0.3, par: 0.42, lag: 3.4, tilt: 1.0, floatAmp: 0.1, exit: [-1, 0.55] as [number, number], order: 24, delay: 0.55, hover: true },
  bl: { z: 0.7, par: 0.62, lag: 2.9, tilt: 1.2, floatAmp: 0.12, exit: [-1, -0.5] as [number, number], order: 26, delay: 0.8, hover: true },
  tr: { z: -0.5, par: 0.48, lag: 3.1, tilt: 1.0, floatAmp: 0.1, exit: [1, 0.55] as [number, number], order: 25, delay: 0.68, hover: true },
  br: { z: 0.4, par: 0.68, lag: 2.7, tilt: 1.2, floatAmp: 0.12, exit: [1, -0.5] as [number, number], order: 27, delay: 0.92, hover: true },
};
const FL: Record<string, { parent: string; delay: number; phase: number }> = {
  f_tl: { parent: "central", delay: 1.5, phase: 0.4 },
  f_tr: { parent: "central", delay: 1.62, phase: 1.9 },
  f_l: { parent: "bl", delay: 1.74, phase: 3.1 },
  f_bc: { parent: "bl", delay: 1.86, phase: 4.4 },
  f_r: { parent: "br", delay: 1.98, phase: 5.3 },
};

export function getLayout(aspect: number): Layout {
  const portrait = aspect < 0.85;
  const items: Item[] = [];
  const raw: Record<string, Item> = {};

  for (const id of ["central", "tl", "bl", "tr", "br"] as const) {
    const p = P[id];
    const b = base(g.frames[id]);
    raw[id] = {
      id, kind: "frame", tex: `frame_${id}`, ...b, z: p.z, par: p.par, lag: p.lag, tilt: p.tilt,
      floatAmp: p.floatAmp, phase: id.length * 1.7, exit: p.exit, order: p.order, hover: "hover" in p, delay: p.delay,
    };
  }
  const cb = base(g.couple);
  raw.couple = {
    id: "couple", kind: "couple", tex: "couple", ...cb, z: 1.5, par: 0.2, lag: 4.4, tilt: 0.35,
    floatAmp: 0.03, phase: 0.5, exit: [0, -0.3], order: 40, delay: 0.3,
  };
  for (const [id, meta] of Object.entries(FL)) {
    const b = base(g.flowers[id]);
    const par = raw[meta.parent];
    raw[id] = {
      id, kind: "flower", tex: id, parent: meta.parent, ...b, z: par.z + 1.1, par: par.par + 0.28, lag: par.lag - 0.5 + (meta.phase % 1),
      tilt: par.tilt, floatAmp: 0.09, phase: meta.phase, exit: par.exit, order: 50, sway: 0.1, delay: meta.delay,
    };
  }

  let d: number, visH: number, stageW: number, stageH: number;
  let frameBox: Layout["frameBox"];
  let titleY: number;

  if (!portrait) {
    stageW = 16;
    stageH = 9;
    visH = Math.max(9, 16 / aspect);
    d = visH / (2 * TAN);
    for (const k of Object.keys(raw)) items.push(raw[k]);
    const c = raw.central;
    frameBox = { cx: c.x, cy: c.y, w: c.w, h: c.h };
    titleY = 0.29;
  } else {
    stageW = 9;
    stageH = Math.min(22, Math.max(14, 9 / aspect));
    visH = stageH;
    d = visH / (2 * TAN);
    const H = stageH;
    // Exact 1:1 mobile portrait museum gallery built directly from the user's master 1512x2688 layers:
    // wall_mobile.jpg + m_frame_central.webp + m_frame_tl/bl/tr/br.webp + m_fl_tl/tr.webp + couple_mobile.webp
    const mp = mGen as unknown as { plate: { w: number; h: number }; parts: Record<string, Box> };
    const mk = 9 / mp.plate.w; // fit exact 9 world units wide so outer painting edges kiss viewport edges
    const yShift = H / 2 - 8.0 - 0.55; // anchor upper gallery right below top header bar
    const mBox = (b: Box) => ({
      x: (b.x + b.w / 2 - mp.plate.w / 2) * mk,
      y: -(b.y + b.h / 2 - mp.plate.h / 2) * mk + yShift,
      w: b.w * mk,
      h: b.h * mk,
    });

    // Clean rose-free central frame sized to sit tightly behind m_fl_tl & m_fl_tr rose garlands
    const flTL = mBox(mp.parts.m_fl_tl);
    const flTR = mBox(mp.parts.m_fl_tr);
    const topEdge = Math.max(flTL.y + flTL.h * 0.42, flTR.y + flTR.h * 0.42);
    const centralW = 7.98;
    const centralH = 8.45;
    items.push({
      ...raw.central,
      tex: "m_frame_central",
      x: 0,
      y: topEdge - centralH / 2,
      w: centralW,
      h: centralH,
      z: -2.6,
    });

    // 4 independent angled paintings from Floating Frames & Floral Accents mobile.png
    const mFrames: Record<string, { tex: string; z: number }> = {
      tl: { tex: "m_frame_tl", z: -0.35 },
      tr: { tex: "m_frame_tr", z: -0.35 },
      bl: { tex: "m_frame_bl", z: -0.15 },
      br: { tex: "m_frame_br", z: -0.12 },
    };
    for (const [id, meta] of Object.entries(mFrames)) {
      const b = mBox(mp.parts[`m_${id}`]);
      items.push({ ...raw[id], tex: meta.tex, ...b, z: meta.z });
    }

    // 2 independent elevated top rose garlands (swaying smoothly over central frame corners)
    items.push({ ...raw.f_tl, tex: "m_fl_tl", ...flTL, z: -1.1, sway: 0.08 });
    items.push({ ...raw.f_tr, tex: "m_fl_tr", ...flTR, z: -1.1, sway: 0.08 });

    // Full-length portrait couple (couple_mobile.webp, 840x1191, ratio 0.7053)
    // Shift right by (0.5 - 0.3934) * coupleW so heads/torsos sit DEAD CENTER (x = 0)
    const coupleH = Math.min(12.2, H * 0.63);
    const coupleW = coupleH * 0.7053;
    const couple = { ...raw.couple, tex: "couple_mobile" };
    couple.w = coupleW;
    couple.h = coupleH;
    couple.x = (0.5 - 0.3934) * coupleW;
    couple.y = -H / 2 + coupleH / 2 - 0.1;
    items.push(couple);

    frameBox = { cx: 0, cy: topEdge - centralH / 2, w: centralW, h: centralH };
    titleY = 0.5 - (topEdge - 2.35) / visH;
  }
  return { mode: portrait ? "portrait" : "landscape", d, visH, stageW, stageH, items, titleY, frameBox };
}

export const ASSET_NAMES = [
  "wall.jpg", "wall_mobile.jpg",
  "frame_central.webp", "frame_tl.webp", "frame_bl.webp", "frame_tr.webp", "frame_br.webp",
  "m_frame_central.webp", "m_frame_tl.webp", "m_frame_bl.webp", "m_frame_tr.webp", "m_frame_br.webp",
  "m_fl_tl.webp", "m_fl_tr.webp",
  "f_tl.webp", "f_tr.webp", "f_l.webp", "f_bc.webp", "f_r.webp",
  "couple.webp", "couple_mobile.webp",
  "crystal_groom_solo.webp", "crystal_bride_solo.webp",
  "sand_groom_couple.jpg", "sand_bride_couple.jpg",
  "portrait_angga_full.jpg", "portrait_isra_full.jpg",
];
