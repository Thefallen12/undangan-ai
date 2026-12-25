"use client";

import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { anim, clamp, flags, input, spring } from "./engine";
import { FOV, getLayout, type Item, type Layout } from "./layout";
import type { Assets } from "./assets";
import {
  NOISE, TRAIL, coupleFrag, coupleVert, dustVert, edgePartVert, layerFrag, layerVert, partFrag, planeVert,
  postFrag, postVert, shadowFrag, shaftFrag,
} from "./shaders";

const TAN = Math.tan((FOV * Math.PI) / 360);
const WALL_Z = -7;
const FOCUS_Z = 1.5;
const HOVER_ORDER = ["bl", "br", "tr", "tl"];

type Rig = {
  item: string;
  g: THREE.Group;
  main: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  shadow?: THREE.Mesh;
  smat?: THREE.ShaderMaterial;
  sx: { x: number; v: number };
  sy: { x: number; v: number };
  hover: number;
  hovered: boolean;
  sheen: { t: number };
};

function makeTrail() {
  return {
    A: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 1)),
    B: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 0)),
  };
}

type Stamp = { x: number; y: number; dx: number; dy: number; s: number; age: number };

export type SceneProps = {
  assets: Assets;
  mobile: boolean;
  onReady: () => void;
};

export default function HeroCanvas({ assets, mobile, onReady }: SceneProps) {
  return (
    <Canvas
      flat
      linear
      dpr={[1, mobile ? 1.5 : 2]}
      camera={{ fov: FOV, near: 0.1, far: 200, position: [0, 0, 16] }}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: false }}
      style={{ position: "absolute", inset: 0, touchAction: "none" }}
    >
      <color attach="background" args={["#1a0708"]} />
      <World assets={assets} mobile={mobile} onReady={onReady} />
    </Canvas>
  );
}

function World({ assets, mobile, onReady }: SceneProps) {
  const { size, camera, gl, scene, setDpr } = useThree();
  const aspect = size.width / size.height;
  const layout = useMemo(() => getLayout(aspect), [aspect]);
  const layoutRef = useRef<Layout>(layout);
  layoutRef.current = layout;

  const shared = useMemo(() => {
    const trail = makeTrail();
    const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
    const geoFlower = new THREE.PlaneGeometry(1, 1, 10, 10);
    return { trail, geo, geoFlower, stamps: [] as Stamp[] };
  }, []);

  // ---- build rigs once per asset set
  const rigs = useMemo(() => {
    const map: Record<string, Rig> = {};
    const L = getLayout(1.78);
    const mk = (it: Item): Rig => {
      const tex = assets.tex[it.tex];
      const g = new THREE.Group();
      let mat: THREE.ShaderMaterial;
      if (it.kind === "couple") {
        mat = new THREE.ShaderMaterial({
          uniforms: {
            uMap: { value: tex }, uSize: { value: new THREE.Vector2(1, 1) }, uPx: { value: new THREE.Vector2(1 / 565, 1 / 655) },
            uProgress: { value: 0 }, uTime: { value: 0 }, uAmp: { value: 0.5 }, uReveal: { value: 0 },
            uTrailA: { value: shared.trail.A }, uTrailB: { value: shared.trail.B },
          },
          vertexShader: coupleVert, fragmentShader: coupleFrag, transparent: true, depthTest: false, depthWrite: false,
        });
      } else {
        mat = new THREE.ShaderMaterial({
          uniforms: {
            uMap: { value: tex }, uBlur: { value: 0 }, uCorner: { value: 0.003 }, uGlobal: { value: 1 }, uHover: { value: 0 },
            uSheen: { value: 0 }, uReveal: { value: 0 }, uTime: { value: 0 }, uBright: { value: 1 }, uSway: { value: it.sway ?? 0 },
          },
          vertexShader: layerVert, fragmentShader: layerFrag, transparent: true, depthTest: false, depthWrite: false,
        });
      }
      const main = new THREE.Mesh(it.kind === "flower" ? shared.geoFlower : shared.geo, mat);
      main.renderOrder = it.order;
      main.frustumCulled = false;
      let shadow: THREE.Mesh | undefined, smat: THREE.ShaderMaterial | undefined;
      if (it.kind !== "flower") {
        smat = new THREE.ShaderMaterial({
          uniforms: {
            uMap: { value: tex }, uReveal: { value: 0 }, uOpacity: { value: it.kind === "couple" ? 0.5 : 0.62 },
            uRadius: { value: it.kind === "couple" ? 0.03 : 0.022 }, uS: { value: 1.22 },
          },
          vertexShader: planeVert, fragmentShader: shadowFrag, transparent: true, depthTest: false, depthWrite: false,
        });
        shadow = new THREE.Mesh(shared.geo, smat);
        shadow.renderOrder = it.order - 1;
        shadow.frustumCulled = false;
        g.add(shadow);
      }
      g.add(main);
      return { item: it.id, g, main, mat, shadow, smat, sx: { x: 0, v: 0 }, sy: { x: 0, v: 0 }, hover: 0, hovered: false, sheen: { t: 0 } };
    };
    for (const it of L.items) map[it.id] = mk(it);
    return map;
  }, [assets, shared]);

  // ---- wall + light shaft
  const wall = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: assets.tex["wall"] }, uBlur: { value: 0.0015 }, uCorner: { value: 0 }, uGlobal: { value: 1 }, uHover: { value: 0 },
        uSheen: { value: 0 }, uReveal: { value: 1 }, uTime: { value: 0 }, uBright: { value: 1 }, uSway: { value: 0 },
      },
      vertexShader: layerVert, fragmentShader: layerFrag, transparent: false, depthTest: false, depthWrite: false,
    });
    const m = new THREE.Mesh(shared.geo, mat);
    m.renderOrder = 0; m.frustumCulled = false;
    return m;
  }, [assets, shared]);

  const shaft = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uStrength: { value: 0 } },
      vertexShader: planeVert, fragmentShader: shaftFrag, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
    });
    const m = new THREE.Mesh(shared.geo, mat);
    m.renderOrder = 6; m.frustumCulled = false;
    return m;
  }, [shared]);

  // ---- particles
  const edgeCount = mobile ? 6500 : 15000;
  const coupleItem = layout.items.find((i) => i.id === "couple")!;
  const cf = (layout.d - coupleItem.z) / layout.d;
  const cw = Math.round(coupleItem.w * cf * 10) / 10, ch = Math.round(coupleItem.h * cf * 10) / 10;

  const edge = useMemo(() => {
    const n = edgeCount;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = i % (assets.pool.uv.length / 2);
      pos[i * 3] = (assets.pool.uv[k * 2] - 0.5) * cw;
      pos[i * 3 + 1] = (assets.pool.uv[k * 2 + 1] - 0.5) * ch;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      col.set([assets.pool.col[k * 3], assets.pool.col[k * 3 + 1], assets.pool.col[k * 3 + 2]], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
    geo.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uIntro: { value: 0 }, uPush: { value: 0 }, uSize: { value: 0.05 }, uScale: { value: 800 }, uAmp: { value: 0.62 },
        uTrailA: { value: shared.trail.A }, uTrailB: { value: shared.trail.B },
      },
      vertexShader: edgePartVert, fragmentShader: partFrag, transparent: true, depthTest: false, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 60; pts.frustumCulled = false;
    return pts;
  }, [assets, edgeCount, cw, ch, shared]);

  const dust = useMemo(() => {
    const mk = (n: number, z0: number, z1: number, order: number) => {
      const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        pos.set([(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 18, z0 + Math.random() * (z1 - z0)], i * 3);
        seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 }, uPush: { value: 0 }, uSize: { value: 0.055 }, uScale: { value: 800 }, uFocus: { value: FOCUS_Z },
          uIntro: { value: 0 }, uAmp: { value: 0.5 }, uTrailA: { value: shared.trail.A }, uTrailB: { value: shared.trail.B },
        },
        vertexShader: dustVert, fragmentShader: partFrag, transparent: true, depthTest: false, depthWrite: false,
      });
      const p = new THREE.Points(geo, mat);
      p.renderOrder = order; p.frustumCulled = false;
      return p;
    };
    return { back: mk(mobile ? 380 : 900, -6, 0.8, 8), front: mk(mobile ? 140 : 320, 2.6, 7, 90) };
  }, [mobile, shared]);

  // ---- post pass
  const post = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, samples: 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uHaze: { value: 1 },
        uBlur: { value: 1 }, uPush: { value: 0 }, uFade: { value: 0 },
      },
      vertexShader: postVert, fragmentShader: postFrag, depthTest: false, depthWrite: false,
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    const s = new THREE.Scene();
    s.add(mesh);
    return { rt, mat, scene: s, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }, []);

  const st = useRef({
    t: 0, cx: { x: 0, v: 0 }, cy: { x: 0, v: 0 }, idle: 1, frame: 0, ready: false,
    cur: new THREE.Vector2(), vel: new THREE.Vector2(), lastStamp: new THREE.Vector2(1e3, 1e3), have: false,
    acc: 0, n: 0, dprCur: 0,
  });
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const tmp = useMemo(() => ({ v2: new THREE.Vector2(), v3: new THREE.Vector3(), plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0) }), []);

  useEffect(() => {
    gl.setClearColor("#1a0708");
    return () => {
      post.rt.dispose();
    };
  }, [gl, post]);

  // main loop
  useFrame((state, dtRaw) => {
    const s = st.current;
    const dt = Math.min(dtRaw, 1 / 30);
    s.t += dt;
    const t = s.t;
    const L = layoutRef.current;
    const now = performance.now();

    // ---- adaptive resolution
    s.acc += dtRaw; s.n++;
    if (s.n >= 90) {
      const avg = s.acc / s.n;
      s.acc = 0; s.n = 0;
      const cur = state.gl.getPixelRatio();
      if (avg > 0.024 && cur > 1) setDpr(Math.max(1, cur * 0.8));
    }

    // ---- pointer -> damped camera values
    const wantsIdle = !input.active || now - input.lastMove > 2600 ? 1 : 0;
    s.idle += (wantsIdle - s.idle) * (1 - Math.exp(-dt * 1.2));
    const idleX = Math.sin(t * 0.21) * 0.5 + Math.sin(t * 0.13 + 1) * 0.25;
    const idleY = Math.cos(t * 0.27) * 0.28;
    const tx = clamp(input.tx * (1 - s.idle) + idleX * s.idle + input.gx, -1.2, 1.2);
    const ty = clamp(input.ty * (1 - s.idle) + idleY * s.idle + input.gy, -1.2, 1.2);
    spring(s.cx, tx, 1.9, dt);
    spring(s.cy, ty, 1.9, dt);
    input.x = s.cx.x; input.y = s.cy.x;

    const push = anim.push;
    const zoomE = 1 - Math.pow(1 - anim.zoom, 3);
    const camZ = L.d * (1 - 0.2 * (1 - zoomE)) * (1 - 0.74 * push);
    const camAmt = 1 - push;
    camera.position.set(s.cx.x * 1.7 * camAmt, s.cy.x * 0.95 * camAmt, camZ);
    const fb = L.frameBox;
    camera.lookAt(fb.cx * push, fb.cy * push * 0.9, -1.2 - 1.4 * push);
    const persp = camera as THREE.PerspectiveCamera;
    if (persp.fov !== FOV) { persp.fov = FOV; persp.updateProjectionMatrix(); }

    const pxScale = state.gl.domElement.height / (2 * TAN);

    // ---- cursor on the couple plane + trail
    const coupleRig = rigs["couple"];
    const zc = coupleRig.g.position.z || FOCUS_Z;
    ray.setFromCamera(tmp.v2.set(input.tx, input.ty), camera);
    tmp.plane.constant = -zc;
    const hit = ray.ray.intersectPlane(tmp.plane, tmp.v3);
    const trail = shared.trail;
    if (hit && input.active) {
      if (!s.have) { s.cur.set(hit.x, hit.y); s.have = true; s.lastStamp.set(hit.x, hit.y); }
      const px = s.cur.x, py = s.cur.y;
      s.cur.x += (hit.x - s.cur.x) * (1 - Math.exp(-dt * 16));
      s.cur.y += (hit.y - s.cur.y) * (1 - Math.exp(-dt * 16));
      s.vel.set((s.cur.x - px) / Math.max(dt, 1e-3), (s.cur.y - py) / Math.max(dt, 1e-3));
    } else {
      s.vel.multiplyScalar(0.9);
    }
    const speed = s.vel.length();
    input.speed = speed;
    const active = hit && input.active && now - input.lastMove < 4000;
    if (active && s.cur.distanceTo(s.lastStamp) > 0.2 && speed > 0.4) {
      const d = s.vel.clone().normalize().multiplyScalar(Math.min(speed * 0.05, 0.7));
      shared.stamps.unshift({ x: s.cur.x, y: s.cur.y, dx: d.x, dy: d.y, s: clamp(0.25 + speed * 0.06, 0.25, 1), age: 0 });
      if (shared.stamps.length > 15) shared.stamps.pop();
      s.lastStamp.copy(s.cur);
    }
    // slot 0: live presence of the cursor
    const presence = active ? 0.3 + Math.min(speed * 0.08, 0.45) : 0;
    const vdir = s.vel.clone().multiplyScalar(0.05);
    if (vdir.length() > 0.6) vdir.setLength(0.6);
    trail.A[0].set(s.cur.x, s.cur.y, presence, 1.1);
    trail.B[0].set(vdir.x, vdir.y, 0, 0);
    for (let i = 1; i < 16; i++) {
      const sp = shared.stamps[i - 1];
      if (!sp) { trail.A[i].z = 0; continue; }
      sp.age += dt;
      const str = sp.s * Math.exp(-sp.age * 1.25);
      trail.A[i].set(sp.x, sp.y, str < 0.01 ? 0 : str, 0.95 + sp.age * 0.4);
      trail.B[i].set(sp.dx, sp.dy, 0, 0);
    }
    while (shared.stamps.length && shared.stamps[shared.stamps.length - 1].age > 5) shared.stamps.pop();

    // ---- hover picking among tilted paintings (alpha-accurate)
    let hoverId = "";
    if (input.active && !input.touchLike && push < 0.05) {
      ray.setFromCamera(tmp.v2.set(input.tx, input.ty), camera);
      for (const id of HOVER_ORDER) {
        const r = rigs[id];
        if (!r || !(anim.reveal[id] > 0.9)) continue;
        const hits = ray.intersectObject(r.main, false);
        if (hits.length && hits[0].uv) {
          const m = assets.masks[id];
          const u = hits[0].uv;
          const a = m.data[Math.min(m.h - 1, Math.floor((1 - u.y) * m.h)) * m.w + Math.min(m.w - 1, Math.floor(u.x * m.w))];
          if (a > 90) { hoverId = id; break; }
        }
      }
    }

    // ---- layers
    for (const it of L.items) {
      const r = rigs[it.id];
      if (!r) continue;
      const f = (L.d - it.z) / L.d;
      const sx = spring(r.sx, s.cx.x, it.lag, dt);
      const sy = spring(r.sy, s.cy.x, it.lag, dt);
      const rv = clamp(anim.reveal[it.id] ?? 0, 0, 1);
      const intro = Math.pow(1 - rv, 2);
      const tgt = hoverId === it.id ? 1 : 0;
      if (tgt && !r.hovered) gsap.fromTo(r.sheen, { t: 0 }, { t: 1, duration: 1.5, ease: "power2.inOut", overwrite: true });
      r.hovered = !!tgt;
      r.hover += (tgt - r.hover) * (1 - Math.exp(-dt * (tgt ? 5.5 : 3.2)));
      const h = r.hover;
      const coupleLike = it.kind === "couple";
      const x = it.x * f + sx * it.par * 1.1 + Math.sin(t * 0.5 + it.phase) * it.floatAmp * 0.6 + it.exit[0] * (intro * 3.4 + push * 11);
      const y = it.y * f + sy * it.par * 0.7 + Math.cos(t * 0.42 + it.phase * 1.3) * it.floatAmp + it.exit[1] * (intro * 2.2 + push * 6) - (coupleLike ? intro * 0.8 : 0);
      const z = it.z + h * 0.9 - intro * 3 + push * (coupleLike ? 12 : 2.5);
      r.g.position.set(x, y, z);
      r.g.rotation.set(
        -sy * it.tilt * 0.055 + Math.sin(t * 0.37 + it.phase) * 0.006 - h * 0.02,
        sx * it.tilt * 0.08 + Math.cos(t * 0.31 + it.phase) * 0.008,
        it.exit[0] * intro * 0.35 + push * it.exit[0] * 0.25,
      );
      const sc = 1 + h * 0.03;
      r.main.scale.set(it.w * f * sc, it.h * f * sc, 1);
      if (r.shadow) {
        r.shadow.scale.set(it.w * f * sc * 1.22, it.h * f * sc * 1.22, 1);
        r.shadow.position.set(-0.16 - h * 0.1, -0.26 - h * 0.12, -0.2);
      }
      const reveal = clamp(rv * 1.35, 0, 1);
      const u = r.mat.uniforms;
      u.uTime.value = t;
      u.uReveal.value = reveal * (1 - clamp((push - 0.55) * 2.2, 0, 1) * (coupleLike ? 1 : 0));
      if (r.smat) { r.smat.uniforms.uReveal.value = reveal * (coupleLike ? clamp(anim.couple * 2.2, 0, 1) : 1); }
      if (coupleLike) {
        u.uProgress.value = anim.couple;
        u.uSize.value.set(it.w * f, it.h * f);
        u.uAmp.value = 0.5;
      } else {
        u.uBlur.value = Math.min(0.0045, Math.abs(it.z - FOCUS_Z) * 0.0008);
        u.uGlobal.value = anim.blur;
        u.uHover.value = h;
        u.uSheen.value = r.sheen.t;
        u.uBright.value = 1;
      }
      if (it.kind === "frame" && it.hover) r.main.updateWorldMatrix(true, false);
    }

    // couple particles ride the couple group
    const cr = rigs["couple"];
    if (edge.parent !== cr.g) cr.g.add(edge);
    edge.renderOrder = 60;
    const em = edge.material as THREE.ShaderMaterial;
    em.uniforms.uTime.value = t;
    em.uniforms.uIntro.value = anim.particles;
    em.uniforms.uPush.value = push;
    em.uniforms.uScale.value = pxScale;
    em.uniforms.uSize.value = 0.05;

    for (const p of [dust.back, dust.front]) {
      const m = p.material as THREE.ShaderMaterial;
      m.uniforms.uTime.value = t;
      m.uniforms.uPush.value = push;
      m.uniforms.uScale.value = pxScale;
      m.uniforms.uIntro.value = clamp(anim.particles * 1.4, 0, 1);
    }

    // wall (cover) + shaft
    const visH = 2 * (L.d + 7) * TAN * 1.0;
    const cw0 = visH * aspect * 1.16, ch0 = visH * 1.16;
    let ww: number, wh: number;
    if (cw0 / ch0 > 16 / 9) { ww = cw0; wh = (cw0 * 9) / 16; } else { wh = ch0; ww = (ch0 * 16) / 9; }
    wall.position.set(-s.cx.x * 0.55 * (1 - push), -s.cy.x * 0.3 - 0.0, WALL_Z);
    wall.scale.set(ww, wh, 1);
    const wu = (wall.material as THREE.ShaderMaterial).uniforms;
    wu.uGlobal.value = anim.blur; wu.uTime.value = t;
    shaft.position.set(1.2 - s.cx.x * 0.4, 0.5, -1.2);
    const sh = 2 * (L.d + 1.2) * TAN * 1.25;
    shaft.scale.set(sh * aspect, sh, 1);
    const shm = shaft.material as THREE.ShaderMaterial;
    shm.uniforms.uTime.value = t;
    shm.uniforms.uStrength.value = 0.26 * (1 - anim.haze * 0.4) * (1 - clamp((push - 0.3) * 1.6, 0, 1)) * (0.92 + Math.sin(t * 0.35) * 0.08);

    // ---- render scene -> RT -> post
    const gl2 = state.gl;
    const v = tmp.v2;
    gl2.getDrawingBufferSize(v);
    if (post.rt.width !== v.x || post.rt.height !== v.y) post.rt.setSize(v.x, v.y);
    const pu = post.mat.uniforms;
    pu.uRes.value.set(v.x, v.y);
    pu.uTime.value = t;
    pu.uHaze.value = anim.haze;
    pu.uBlur.value = anim.blur;
    pu.uPush.value = push;
    pu.uFade.value = anim.fade;
    gl2.setRenderTarget(post.rt);
    gl2.clear();
    gl2.render(scene, camera);
    gl2.setRenderTarget(null);
    gl2.render(post.scene, post.cam);

    if (!s.ready && ++s.frame > 3) { s.ready = true; onReady(); }
  }, 1);

  return (
    <>
      <primitive object={wall} />
      <primitive object={shaft} />
      <primitive object={dust.back} />
      {Object.values(rigs).map((r) => (
        <primitive key={r.item} object={r.g} />
      ))}
      <primitive object={dust.front} />
    </>
  );
}

// make TRAIL / NOISE imports used by bundlers' tree-shaking checks
void NOISE; void TRAIL;
