// Shared mutable state between DOM, GSAP and the WebGL scene (no React re-renders).
export const input = {
  // raw pointer in NDC (-1..1), y up
  tx: 0,
  ty: 0,
  active: false,
  touchLike: false,
  lastMove: 0,
  // device tilt (gyro) in -1..1
  gx: 0,
  gy: 0,
  // heavily damped camera values (written by the scene each frame)
  x: 0,
  y: 0,
  speed: 0,
};

export const anim = {
  zoom: 0, // intro camera settle 0 -> 1
  haze: 1, // atmospheric haze 1 -> 0
  blur: 1, // depth of field blur 1 -> 0
  couple: 0, // golden-dust dissolve 0 -> 1
  particles: 0, // particle convergence 0 -> 1
  push: 0, // open transition 0 -> 1
  fade: 0, // final fade 0 -> 1
  reveal: {} as Record<string, number>,
};

export const flags = { reduced: false, mobile: false };

/** critically damped spring step */
export function spring(state: { x: number; v: number }, target: number, omega: number, dt: number) {
  const a = omega * omega * (target - state.x) - 2 * omega * state.v;
  state.v += a * dt;
  state.x += state.v * dt;
  return state.x;
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);
