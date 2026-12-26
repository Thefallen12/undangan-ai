// Shared mutable state driving the unified 3D world, loader, scroll choreography,
// and DOM overlays without causing per-frame React re-renders.

export type SectionId = 0 | 1 | 2 | 3 | 4 | 5;
// 0 = Hero, 1 = Opening Slide (Bismillah & 4-Photo Collage), 2 = Crystal 01 (Groom), 3 = Crystal 02 (Bride), 4 = Sacred Gateway, 5 = Particle Carousel

export const expState = {
  // target discrete section (0..5)
  targetSection: 0 as SectionId,
  // smoothly damped continuous section progress (0..5)
  progress: 0,
  progressVel: 0,
  // container border formation (0 = fullscreen hero, 1 = 95vw x 95vh rounded frame)
  frameOpen: 0,
  // crystal hover states (0..1)
  groomHover: 0,
  brideHover: 0,
  // crystal zoom-in modal state (0 = resting, 1 = zoomed inside)
  groomZoom: 0,
  brideZoom: 0,
  // gateway inner progress (0..1)
  gatewayTravel: 0,
  // carousel state
  carouselIndex: 0, // 0, 1, 2
  carouselFrom: 0,
  carouselTo: 0,
  carouselMorph: 1, // 0 -> 1 morph animation progress
  carouselSpin: 0, // user drag rotation offset (radians)
  carouselSpinVel: 0,
  // loader -> hero handoff
  loaded: false,
  heroStarted: false,
  // modal open lock
  modalOpen: false,
  // 202 (Isra) puts Bride crystal & slot2 first; 201 (Angga) puts Groom crystal & slot4 first
  brideFirst: false,
};
