"use client";

import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { anim, clamp, input, spring } from "@/components/hero/engine";
import { FOV, getLayout, type Item, type Layout } from "@/components/hero/layout";
import type { Assets } from "@/components/hero/assets";
import {
  coupleFrag, coupleVert, dustVert, edgePartVert, layerFrag, layerVert,
  partFrag, planeVert, postFrag, postVert, shadowFrag, shaftFrag,
} from "@/components/hero/shaders";
import {
  causticsFrag, carouselPartFrag, carouselPartVert, crystalBackdropFrag,
  crystalInteriorVert, crystalPortraitFrag, crystalRayFrag, crystalShellFrag,
  crystalShellVert, gatewayBackdropFrag, mistBgFrag, photoCrystalFrag, portalMembraneFrag,
  sandRevealFrag, sandTrailFrag,
} from "./shaders";
import { ambientMusic } from "@/lib/audio";
import { WEDDING } from "@/data/wedding";
import { buildCrystalGeometries } from "./crystalGeo";
import { createPlatformTexture } from "./textures";
import { buildGununganPoints, buildPavilionPoints, buildRingsPoints } from "./sculptures";
import { expState } from "./state";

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

type Stamp = { x: number; y: number; dx: number; dy: number; s: number; age: number };

function makeTrail() {
  return {
    A: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 1)),
    B: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 0)),
  };
}

const band = (p: number, center: number, width = 0.9) =>
  Math.max(0, 1 - Math.abs(p - center) / width);

const smooth01 = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

export type GalleryCanvasProps = {
  assets: Assets;
  mobile: boolean;
  onReady: () => void;
  onSelectCrystal: (who: "groom" | "bride") => void;
};

export default function GalleryCanvas({ assets, mobile, onReady, onSelectCrystal }: GalleryCanvasProps) {
  return (
    <div style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "none" }}>
      <Canvas
        flat
        linear
        dpr={mobile ? [1, 1.5] : [1, 2]}
        resize={{ scroll: false, debounce: { scroll: 50, resize: 0 } }}
        camera={{ fov: FOV, near: 0.1, far: 200, position: [0, 0, 16] }}
        gl={{
          antialias: false,
          alpha: false,
          powerPreference: mobile ? "default" : "high-performance",
          stencil: false,
          depth: false,
          preserveDrawingBuffer: false,
          failIfMajorPerformanceCaveat: false,
        }}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          dom.addEventListener(
            "webglcontextlost",
            (e) => {
              e.preventDefault();
            },
            false,
          );
          dom.addEventListener(
            "webglcontextrestored",
            () => {
              gl.setClearColor("#140605");
            },
            false,
          );
        }}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", touchAction: "none" }}
      >
        <color attach="background" args={["#140605"]} />
        <UnifiedWorld assets={assets} mobile={mobile} onReady={onReady} onSelectCrystal={onSelectCrystal} />
      </Canvas>
    </div>
  );
}

function UnifiedWorld({ assets, mobile, onReady, onSelectCrystal }: GalleryCanvasProps) {
  const { size, camera, gl, scene, setDpr } = useThree();
  const aspect = size.width / Math.max(size.height, 1);
  const layout = useMemo(() => getLayout(aspect), [aspect]);
  const layoutRef = useRef<Layout>(layout);
  layoutRef.current = layout;

  const shared = useMemo(() => {
    const trail = makeTrail();
    const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
    const geoFlower = new THREE.PlaneGeometry(1, 1, 10, 10);
    return { trail, geo, geoFlower, stamps: [] as Stamp[] };
  }, []);

  // =========================================================================
  // 0. HERO RIGS (Damask Wall, 5 Frames, 5 Floral Clusters, Couple Portrait)
  // =========================================================================
  const heroGroup = useMemo(() => new THREE.Group(), []);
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
            uMap: { value: tex }, uBlur: { value: 0 }, uCorner: { value: 0.0025 }, uGlobal: { value: 1 }, uHover: { value: 0 },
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

  const wall = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: assets.tex["wall"] }, uBlur: { value: 0.0012 }, uCorner: { value: 0 }, uGlobal: { value: 1 }, uHover: { value: 0 },
        uSheen: { value: 0 }, uReveal: { value: 1 }, uTime: { value: 0 }, uBright: { value: 1 }, uSway: { value: 0 },
      },
      vertexShader: layerVert, fragmentShader: layerFrag, transparent: true, depthTest: false, depthWrite: false,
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

  const edgeCount = mobile ? 6000 : 14000;
  const coupleItem = layout.items.find((i) => i.id === "couple")!;
  const cf0 = (layout.d - coupleItem.z) / layout.d;
  const cw0 = Math.round(coupleItem.w * cf0 * 10) / 10;
  const ch0 = Math.round(coupleItem.h * cf0 * 10) / 10;
  const activePool = layout.mode === "portrait" ? assets.poolMobile : assets.pool;

  const edge = useMemo(() => {
    const n = edgeCount;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = i % (activePool.uv.length / 2);
      pos[i * 3] = (activePool.uv[k * 2] - 0.5) * cw0;
      pos[i * 3 + 1] = (activePool.uv[k * 2 + 1] - 0.5) * ch0;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      col.set([activePool.col[k * 3], activePool.col[k * 3 + 1], activePool.col[k * 3 + 2]], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
    geo.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uIntro: { value: 0 }, uPush: { value: 0 }, uSize: { value: 0.036 }, uScale: { value: 800 }, uAmp: { value: 0.62 },
        uTrailA: { value: shared.trail.A }, uTrailB: { value: shared.trail.B },
      },
      vertexShader: edgePartVert, fragmentShader: partFrag, transparent: true, depthTest: false, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 60; pts.frustumCulled = false;
    return pts;
  }, [activePool, edgeCount, cw0, ch0, shared]);

  // Ambient dust motes persisting across ALL sections
  const dust = useMemo(() => {
    const mk = (n: number, z0: number, z1: number, order: number) => {
      const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        pos.set([(Math.random() - 0.5) * 32, (Math.random() - 0.5) * 18, z0 + Math.random() * (z1 - z0)], i * 3);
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
    return { back: mk(mobile ? 350 : 820, -6, 0.8, 8), front: mk(mobile ? 130 : 300, 2.6, 7, 140) };
  }, [mobile, shared]);

  // =========================================================================
  // 1 & 2. CRYSTALS (User's exact solo crystal cutouts + caustics + wireframe!)
  // =========================================================================
  const makeCrystalAssembly = (variant: "groom" | "bride") => {
    const isGroom = variant === "groom";
    const group = new THREE.Group();
    const { shell, innerMask, edges } = buildCrystalGeometries(variant);
    void shell; void innerMask; void edges;

    // Subtle atmospheric radial backdrop plane inside the rounded container
    const rayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(isGroom ? "#ffb963" : "#f2ce96") },
      },
      vertexShader: planeVert,
      fragmentShader: crystalRayFrag,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    const rayMesh = new THREE.Mesh(shared.geo, rayMat);
    rayMesh.scale.set(28, 18, 1);
    rayMesh.position.set(1.2, 0.8, -5.5);
    rayMesh.renderOrder = 2;
    group.add(rayMesh);

    // Lightweight placeholder uniforms (unused by user's transparent solo crystal PNGs)
    const bgMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: assets.tex["sand_groom_couple"] },
        uTime: { value: 0 }, uHover: { value: 0 }, uOpacity: { value: 0 },
        uParallax: { value: new THREE.Vector2() }, uWarmTint: { value: new THREE.Color("#d8a05b") },
      },
      vertexShader: crystalInteriorVert, fragmentShader: crystalBackdropFrag, transparent: true, depthTest: false, depthWrite: false,
    });
    const pMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: assets.tex[isGroom ? "crystal_groom_solo" : "crystal_bride_solo"] },
        uTime: { value: 0 }, uHover: { value: 0 }, uOpacity: { value: 0 },
        uParallax: { value: new THREE.Vector2() }, uFaceCenter: { value: new THREE.Vector2(0.5, 0.7) },
        uRimColor: { value: new THREE.Color("#ffcf85") },
      },
      vertexShader: crystalInteriorVert, fragmentShader: crystalPortraitFrag, transparent: true, depthTest: false, depthWrite: false,
    });

    // User's EXACT photorealistic transparent solo crystal PNG (553x892 ratio!)
    const shellMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: assets.tex[isGroom ? "crystal_groom_solo" : "crystal_bride_solo"] },
        uTime: { value: 0 },
        uHover: { value: 0 },
        uOpacity: { value: 0 },
        uPointer: { value: new THREE.Vector2() },
        uRimColor: { value: new THREE.Color(isGroom ? "#f8c973" : "#f5ddb0") },
        uTint: { value: new THREE.Color(isGroom ? "#9a662b" : "#8f7e5c") },
        uAccent: { value: new THREE.Color(isGroom ? "#f5be62" : "#eed8a4") },
      },
      vertexShader: crystalInteriorVert,
      fragmentShader: photoCrystalFrag,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const soloPlane = new THREE.Mesh(shared.geo, shellMat);
    const soloTex = assets.tex[isGroom ? "crystal_groom_solo" : "crystal_bride_solo"];
    const soloImg = soloTex?.image as HTMLImageElement | undefined;
    const soloAspect =
      soloImg && soloImg.naturalWidth && soloImg.naturalHeight
        ? soloImg.naturalWidth / soloImg.naturalHeight
        : 553 / 892;
    // Match exact natural crystal height (~5.24 world units) with 1:1 aspect ratio
    const soloH = 3.25 * (892 / 553);
    soloPlane.scale.set(soloH * soloAspect, soloH, 1);
    soloPlane.renderOrder = 80;
    group.add(soloPlane);

    const edgeMat = new THREE.LineBasicMaterial({
      color: isGroom ? "#f5ce80" : "#f2e0b4",
      transparent: true,
      opacity: 0,
      depthTest: false,
    });

    // Delicate refe4.webm-style rotating 3D geometric constellation wireframe cage hugging the crystal!
    const wireGrp = new THREE.Group();
    const wireMat = new THREE.LineBasicMaterial({
      color: isGroom ? "#edd090" : "#f2e2bc",
      transparent: true,
      opacity: 0,
      depthTest: false,
    });
    const octGeo = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(isGroom ? 2.15 : 2.12, 0));
    const oct = new THREE.LineSegments(octGeo, wireMat);
    oct.scale.set(0.92, 1.24, 0.55);
    oct.renderOrder = 83;

    const orbitPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      orbitPts.push(new THREE.Vector3(Math.cos(a) * 2.22, Math.sin(a) * 2.22, 0));
    }
    const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
    const orbit = new THREE.Line(orbitGeo, wireMat);
    orbit.rotation.set(Math.PI * 0.36, Math.PI * 0.18, isGroom ? 0.3 : -0.35);
    orbit.renderOrder = 83;
    wireGrp.add(oct, orbit);
    group.add(wireGrp);

    // Invisible hit collider for reliable cursor hover & click
    const hitMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 4.9),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.z = 0.5;
    group.add(hitMesh);

    // Projected golden caustics glowing softly on the museum floor beneath the crystal
    const causticMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(isGroom ? "#f0b45a" : "#e3cfa0") },
      },
      vertexShader: planeVert,
      fragmentShader: causticsFrag,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    const causticMesh = new THREE.Mesh(shared.geo, causticMat);
    causticMesh.rotation.x = -Math.PI * 0.44;
    causticMesh.position.set(0, -2.85, -0.3);
    causticMesh.scale.set(7.4, 4.4, 1);
    causticMesh.renderOrder = 65;
    group.add(causticMesh);

    // Floating warm golden dust sparkling around the crystal's bevel
    const cDustCount = mobile ? 220 : 520;
    const cPos = new Float32Array(cDustCount * 3);
    const cSeed = new Float32Array(cDustCount * 4);
    for (let i = 0; i < cDustCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.55 + Math.random() * 2.2;
      cPos[i * 3] = Math.cos(a) * r;
      cPos[i * 3 + 1] = (Math.random() - 0.5) * 5.2;
      cPos[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
      cSeed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const cDustGeo = new THREE.BufferGeometry();
    cDustGeo.setAttribute("position", new THREE.BufferAttribute(cPos, 3));
    cDustGeo.setAttribute("aSeed", new THREE.BufferAttribute(cSeed, 4));
    const cDustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uPush: { value: 0 }, uSize: { value: 0.042 }, uScale: { value: 800 },
        uFocus: { value: 0 }, uIntro: { value: 0 }, uAmp: { value: 0.35 },
        uTrailA: { value: shared.trail.A }, uTrailB: { value: shared.trail.B },
      },
      vertexShader: dustVert, fragmentShader: partFrag, transparent: true, depthTest: false, depthWrite: false,
    });
    const cDust = new THREE.Points(cDustGeo, cDustMat);
    cDust.renderOrder = 85;
    group.add(cDust);

    return { group, shellMat, bgMat, pMat, edgeMat, wireMat, wireGrp, causticMat, rayMat, cDustMat, hitMesh, shellMesh: soloPlane, bgMesh: soloPlane, pMesh: soloPlane };
  };

  const groomCrystal = useMemo(() => makeCrystalAssembly("groom"), [assets, mobile]);
  const brideCrystal = useMemo(() => makeCrystalAssembly("bride"), [assets, mobile]);

  // =========================================================================
  // 3. SACRED GATEWAY — Heavy 6-Block Rounded-Bevel Portal + Corona Web Membrane
  //    (Faithfully recreating the 3 uploaded ring reference shots in warm museum bronze/gold!)
  // =========================================================================
  const gateway = useMemo(() => {
    const group = new THREE.Group();

    // Soft luminous portal haze far behind the membrane
    const portalMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      vertexShader: planeVert,
      fragmentShader: gatewayBackdropFrag,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    const portal = new THREE.Mesh(shared.geo, portalMat);
    portal.position.set(0, 0, -14);
    portal.scale.set(18, 18, 1);
    portal.renderOrder = 89;
    group.add(portal);

    // Wide soft luminous corona halo + glowing seam bleed + Voronoi caustic web membrane!
    const membraneMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uZoomGlow: { value: 0 } },
      vertexShader: planeVert,
      fragmentShader: portalMembraneFrag,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    const membrane = new THREE.Mesh(shared.geo, membraneMat);
    membrane.position.set(0, 0, 0.28);
    membrane.scale.set(10.0, 10.0, 1);
    membrane.renderOrder = 102;
    group.add(membrane);

    // Helper: heavy pillowy rounded-bevel masonry arc block (smooth curved corners!)
    const makeRoundedArc = (
      innerR: number,
      outerR: number,
      startA: number,
      endA: number,
      depth: number,
      bThick: number,
      bSize: number,
    ) => {
      const sh = new THREE.Shape();
      sh.absarc(0, 0, outerR, startA, endA, false);
      sh.absarc(0, 0, innerR, endA, startA, true);
      sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, {
        depth,
        bevelEnabled: true,
        bevelThickness: bThick,
        bevelSize: bSize,
        bevelSegments: 6,
        curveSegments: 32,
      });
      g.translate(0, 0, -depth / 2);
      return g;
    };

    const rings: { mesh: THREE.Object3D; speed: number; baseZ: number; mats: (THREE.MeshStandardMaterial | THREE.MeshBasicMaterial)[] }[] = [];

    // 1) MASSIVE OUTER 6-BLOCK PILLOWY STONE/BRONZE PORTAL RING (clean matte weathered shading, zero stretched UV!)
    const outerGrp = new THREE.Group();
    outerGrp.position.z = 0;
    const outerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#7f674b"),
      emissive: new THREE.Color("#a87b3e"),
      emissiveIntensity: 0.08,
      metalness: 0.24,
      roughness: 0.68,
      transparent: true,
      opacity: 0,
    });
    const segsOuter = 6;
    const stepO = (Math.PI * 2) / segsOuter;
    for (let s = 0; s < segsOuter; s++) {
      // Razor-thin seam gap (matches image 1 & 2 exact masonry joint look!)
      const g0 = makeRoundedArc(3.78, 4.92, s * stepO + 0.042, (s + 1) * stepO - 0.042, 0.72, 0.22, 0.14);
      const m = new THREE.Mesh(g0, outerMat);
      m.renderOrder = 99;
      outerGrp.add(m);
    }
    group.add(outerGrp);
    rings.push({ mesh: outerGrp, speed: 0.025, baseZ: 0, mats: [outerMat] });

    // 2) FLOATING ASYMMETRICAL PILLOWY INNER ARC BLOCKS (varied Z-depths, organic cluster like image 1 & 2!)
    const innerBlocks = [
      // [innerR, outerR, startDeg, endDeg, z, depth, speed, rotZOffset]
      { iR: 2.38, oR: 2.95, a0: 145, a1: 278, z: -1.35, d: 0.42, speed: 0.085, matIdx: 0 },
      { iR: 2.38, oR: 2.95, a0: 25, a1: 82, z: -1.55, d: 0.40, speed: -0.075, matIdx: 1 },
      { iR: 2.38, oR: 2.95, a0: 98, a1: 126, z: -1.85, d: 0.38, speed: 0.095, matIdx: 0 },
      { iR: 2.38, oR: 2.95, a0: -28, a1: -8, z: -1.25, d: 0.40, speed: 0.085, matIdx: 1 },
      // Deeper mid ring chunks
      { iR: 1.56, oR: 2.02, a0: 62, a1: 158, z: -2.9, d: 0.36, speed: -0.14, matIdx: 0 },
      { iR: 1.56, oR: 2.02, a0: 205, a1: 295, z: -3.2, d: 0.36, speed: 0.13, matIdx: 1 },
      { iR: 1.56, oR: 2.02, a0: -18, a1: 28, z: -2.7, d: 0.34, speed: -0.12, matIdx: 0 },
      // Innermost small chunky floating stones near vortex core
      { iR: 0.92, oR: 1.24, a0: 18, a1: 62, z: -4.2, d: 0.30, speed: 0.22, matIdx: 1 },
      { iR: 0.92, oR: 1.24, a0: 118, a1: 196, z: -4.5, d: 0.30, speed: -0.20, matIdx: 0 },
      { iR: 0.92, oR: 1.24, a0: 245, a1: 318, z: -4.1, d: 0.28, speed: 0.18, matIdx: 1 },
    ];

    const innerMatA = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#9c815f"),
      emissive: new THREE.Color("#c9994a"),
      emissiveIntensity: 0.07,
      metalness: 0.22,
      roughness: 0.64,
      transparent: true,
      opacity: 0,
    });
    const innerMatB = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#776046"),
      emissive: new THREE.Color("#a87c3b"),
      emissiveIntensity: 0.05,
      metalness: 0.25,
      roughness: 0.68,
      transparent: true,
      opacity: 0,
    });

    innerBlocks.forEach((b, idx) => {
      const grp = new THREE.Group();
      grp.position.z = b.z;
      const g = makeRoundedArc(
        b.iR,
        b.oR,
        (b.a0 * Math.PI) / 180,
        (b.a1 * Math.PI) / 180,
        b.d,
        0.13,
        0.09,
      );
      const bm = new THREE.Mesh(g, b.matIdx === 0 ? innerMatA : innerMatB);
      bm.renderOrder = 96 - Math.floor(idx / 3);
      grp.add(bm);
      group.add(grp);
      rings.push({ mesh: grp, speed: b.speed, baseZ: b.z, mats: [b.matIdx === 0 ? innerMatA : innerMatB] });
    });

    // Dense swirling golden-ivory vortex nebula ball glowing at the exact center (image 2 & 3!)
    const coreCount = mobile ? 550 : 1200;
    const corePos = new Float32Array(coreCount * 3);
    const coreSeed = new Float32Array(coreCount * 4);
    for (let i = 0; i < coreCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.pow(Math.random(), 1.35) * 0.92;
      corePos.set([Math.cos(a) * rr, Math.sin(a) * rr, -5.2 + (Math.random() - 0.5) * 1.4], i * 3);
      coreSeed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const coreGeo = new THREE.BufferGeometry();
    coreGeo.setAttribute("position", new THREE.BufferAttribute(corePos, 3));
    coreGeo.setAttribute("aSeed", new THREE.BufferAttribute(coreSeed, 4));
    const coreMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uPush: { value: 0 }, uSize: { value: 0.052 }, uScale: { value: 800 },
        uFocus: { value: -5.2 }, uIntro: { value: 1 }, uAmp: { value: 0.25 },
        uTrailA: { value: shared.trail.A }, uTrailB: { value: shared.trail.B },
      },
      vertexShader: dustVert, fragmentShader: partFrag, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
    });
    const corePts = new THREE.Points(coreGeo, coreMat);
    corePts.renderOrder = 93;
    group.add(corePts);

    // Soft ambient fill + gentle key light for smooth pillowy bronze masonry shading
    const l1 = new THREE.PointLight("#ffe4ae", 52, 34, 1.0);
    l1.position.set(4.0, 4.2, 6.5);
    const l2 = new THREE.PointLight("#d19a4f", 34, 34, 1.1);
    l2.position.set(-4.0, -3.2, 3.0);
    const amb = new THREE.AmbientLight("#8b7457", 1.35);
    group.add(l1, l2, amb);

    return { group, rings, portalMat, membraneMat, coreMat, l1, l2 };
  }, [shared, mobile]);

  // =========================================================================
  // GPU PING-PONG FBO SAND-REVEAL (Exclusive to Crystal 01 & 02 backgrounds!)
  // =========================================================================
  const sandReveal = useMemo(() => {
    const rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      type: THREE.UnsignedByteType,
    };
    const rw = mobile ? 192 : 288;
    const rh = mobile ? 108 : 162;
    let rtA = new THREE.WebGLRenderTarget(rw, rh, rtOpts);
    let rtB = new THREE.WebGLRenderTarget(rw, rh, rtOpts);

    const trailMat = new THREE.ShaderMaterial({
      uniforms: {
        uPrev: { value: rtA.texture },
        uPointer: { value: new THREE.Vector2(0.5, 0.5) },
        uPrevPointer: { value: new THREE.Vector2(0.5, 0.5) },
        uSpeed: { value: 0 },
        uActive: { value: 0 },
        uDt: { value: 0.016 },
        uTime: { value: 0 },
      },
      vertexShader: postVert,
      fragmentShader: sandTrailFrag,
      depthTest: false,
      depthWrite: false,
    });
    const fboGeo = new THREE.BufferGeometry();
    fboGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    fboGeo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    const fboScene = new THREE.Scene();
    fboScene.add(new THREE.Mesh(fboGeo, trailMat));
    const fboCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const texFromSrc = (src: string) => {
      const key = src.replace("/assets/", "").replace(/\.(webp|jpg|png)$/, "");
      return assets.tex[key] ?? assets.tex["sand_groom_couple"];
    };
    const rectVec = (i: { x: number; y: number; w: number; h: number }) =>
      new THREE.Vector4(i.x, i.y, i.w, i.h);

    const gImgs = WEDDING.groom.sandRevealImages;
    const bImgs = WEDDING.bride.sandRevealImages;

    const dispMat = new THREE.ShaderMaterial({
      uniforms: {
        uTrail: { value: rtB.texture },
        uImg0: { value: texFromSrc(gImgs[0].src) },
        uImg1: { value: texFromSrc(gImgs[1].src) },
        uImg2: { value: texFromSrc(gImgs[2].src) },
        uImg3: { value: texFromSrc(gImgs[3].src) },
        uRect0: { value: rectVec(gImgs[0]) },
        uRect1: { value: rectVec(gImgs[1]) },
        uRect2: { value: rectVec(gImgs[2]) },
        uRect3: { value: rectVec(gImgs[3]) },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uAspect: { value: 16 / 9 },
        uSandBase: { value: new THREE.Color("#2b1e12") },
        uSandRidge: { value: new THREE.Color("#d8b068") },
      },
      vertexShader: planeVert,
      fragmentShader: sandRevealFrag,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    const dispMesh = new THREE.Mesh(shared.geo, dispMat);
    dispMesh.renderOrder = 3; // right above mistBg (-1), strictly behind Crystals (70+)!
    dispMesh.frustumCulled = false;

    return {
      dispMesh,
      dispMat,
      trailMat,
      fboScene,
      fboCam,
      get rtA() { return rtA; },
      get rtB() { return rtB; },
      swap() { const tmpRt = rtA; rtA = rtB; rtB = tmpRt; },
      gImgs: gImgs.map((it) => ({ tex: texFromSrc(it.src), rect: rectVec(it) })),
      bImgs: bImgs.map((it) => ({ tex: texFromSrc(it.src), rect: rectVec(it) })),
      mode: "groom" as "groom" | "bride",
      prevUv: new THREE.Vector2(0.5, 0.5),
      havePrev: false,
      dispose() { rtA.dispose(); rtB.dispose(); fboGeo.dispose(); },
    };
  }, [assets, mobile, shared]);

  // Warm luminous atmospheric mist plane (Igloo-style moody diffused background!)
  const mistBg = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uColorCenter: { value: new THREE.Color("#6e5235") },
        uColorEdge: { value: new THREE.Color("#18100a") },
      },
      vertexShader: planeVert,
      fragmentShader: mistBgFrag,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const m = new THREE.Mesh(shared.geo, mat);
    m.position.set(0, 0, -28);
    m.scale.set(52, 34, 1);
    m.renderOrder = -1;
    m.frustumCulled = false;
    return { mesh: m, mat };
  }, [shared]);

  // =========================================================================
  // 4. INTERACTIVE 3D PARTICLE CAROUSEL (24K Velvety Shaded Grains + Stepped Dais!)
  // =========================================================================
  const carousel = useMemo(() => {
    const group = new THREE.Group();
    const count = mobile ? 9500 : 23000;

    const s0 = buildPavilionPoints(count);
    const s1 = buildGununganPoints(count);
    const s2 = buildRingsPoints(count);
    const shapes = [s0, s1, s2];

    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }

    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(new Float32Array(s0.pos), 3);
    const fromAttr = new THREE.BufferAttribute(new Float32Array(s0.pos), 3);
    const toAttr = new THREE.BufferAttribute(new Float32Array(s0.pos), 3);
    const toneFromAttr = new THREE.BufferAttribute(new Float32Array(s0.tone), 1);
    const toneToAttr = new THREE.BufferAttribute(new Float32Array(s0.tone), 1);

    geo.setAttribute("position", posAttr);
    geo.setAttribute("aFrom", fromAttr);
    geo.setAttribute("aTo", toAttr);
    geo.setAttribute("aToneFrom", toneFromAttr);
    geo.setAttribute("aToneTo", toneToAttr);
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 1 },
        uAssemble: { value: 0 },
        uSize: { value: mobile ? 0.036 : 0.029 },
        uScale: { value: 800 },
        uAmp: { value: 0.65 },
        uOpacity: { value: 0 },
        uTrailA: { value: shared.trail.A },
        uTrailB: { value: shared.trail.B },
      },
      vertexShader: carouselPartVert,
      fragmentShader: carouselPartFrag,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.renderOrder = 120;
    points.frustumCulled = false;

    // Real concentric stepped circular pedestal / dais (matching Igloo t=22.63s -> 34.03s!)
    const platTex = createPlatformTexture();
    const platMat = new THREE.MeshBasicMaterial({
      map: platTex,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const platMesh = new THREE.Mesh(shared.geo, platMat);
    platMesh.rotation.x = -Math.PI * 0.48;
    platMesh.position.set(0, -2.22, 0);
    platMesh.scale.set(9.2, 9.2, 1);
    platMesh.renderOrder = 110;

    // Glowing luminous rim ring encircling the stepped dais (iconic Igloo halo ring!)
    const rimRingMat = new THREE.MeshBasicMaterial({
      color: "#f7dfb0",
      transparent: true,
      opacity: 0,
      depthTest: false,
    });
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.055, 10, 96), rimRingMat);
    rimRing.rotation.x = Math.PI * 0.5;
    rimRing.position.set(0, -2.18, 0);
    rimRing.renderOrder = 113;

    const rimOuterMat = new THREE.MeshBasicMaterial({
      color: "#cfa054",
      transparent: true,
      opacity: 0,
      depthTest: false,
    });
    const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.03, 8, 96), rimOuterMat);
    rimOuter.rotation.x = Math.PI * 0.5;
    rimOuter.position.set(0, -2.24, 0);
    rimOuter.renderOrder = 111;

    // Soft matching overhead luminous halo ring (echoes Igloo t=24.68s-34.03s ceiling ring!)
    const topRingMat = new THREE.MeshBasicMaterial({
      color: "#f2d69c",
      transparent: true,
      opacity: 0,
      depthTest: false,
    });
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.04, 8, 72), topRingMat);
    topRing.rotation.x = Math.PI * 0.5;
    topRing.position.set(0, 3.65, -0.5);
    topRing.renderOrder = 109;

    // Soft glowing warm caustic aura beneath the sculpture
    const glowMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color("#f0be6e") } },
      vertexShader: planeVert,
      fragmentShader: causticsFrag,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    const glowMesh = new THREE.Mesh(shared.geo, glowMat);
    glowMesh.rotation.x = -Math.PI * 0.48;
    glowMesh.position.set(0, -2.15, 0);
    glowMesh.scale.set(6.8, 6.8, 1);
    glowMesh.renderOrder = 112;

    const spinGroup = new THREE.Group();
    spinGroup.add(points, platMesh, glowMesh, rimRing, rimOuter);
    group.add(spinGroup, topRing);

    return { group, spinGroup, shapes, fromAttr, toAttr, toneFromAttr, toneToAttr, mat, platMat, glowMat, rimRingMat, rimOuterMat, topRingMat, appliedFrom: 0, appliedTo: 0 };
  }, [mobile, shared]);

  // =========================================================================
  // POST-PROCESSING PASS (Soft corner blur, irregular vignette, film grain)
  // =========================================================================
  const post = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(4, 4, {
      depthBuffer: false,
      stencilBuffer: false,
      samples: 0,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
    });
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: rt.texture },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uHaze: { value: 1 },
        uBlur: { value: 1 },
        uPush: { value: 0 },
        uFade: { value: 0 },
        uDispersion: { value: 0 },
      },
      vertexShader: postVert,
      fragmentShader: postFrag,
      depthTest: false,
      depthWrite: false,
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
    t: 0,
    cx: { x: 0, v: 0 },
    cy: { x: 0, v: 0 },
    prog: { x: 0, v: 0 },
    idle: 1,
    frame: 0,
    ready: false,
    cur: new THREE.Vector2(),
    vel: new THREE.Vector2(),
    lastStamp: new THREE.Vector2(1e3, 1e3),
    have: false,
    acc: 0,
    n: 0,
    gx: { x: 0, v: 0 },
    gy: { x: 0, v: 0 },
  });
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const tmp = useMemo(
    () => ({
      v2: new THREE.Vector2(),
      v3: new THREE.Vector3(),
      plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
    }),
    [],
  );

  // Click handler for Crystals 01 & 02
  useEffect(() => {
    const dom = gl.domElement;
    const onClick = (e: PointerEvent) => {
      if (expState.modalOpen) return;
      const p = expState.progress - 1;
      if (p < 0.65 || p > 2.35) return;
      const rect = dom.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
      ray.setFromCamera(tmp.v2.set(nx, ny), camera);
      if (p < 1.55) {
        const firstIsBride = expState.brideFirst;
        const target = firstIsBride ? brideCrystal.hitMesh : groomCrystal.hitMesh;
        const hits = ray.intersectObject(target, false);
        if (hits.length) onSelectCrystal(firstIsBride ? "bride" : "groom");
      } else {
        const secondIsBride = !expState.brideFirst;
        const target = secondIsBride ? brideCrystal.hitMesh : groomCrystal.hitMesh;
        const hits = ray.intersectObject(target, false);
        if (hits.length) onSelectCrystal(secondIsBride ? "bride" : "groom");
      }
    };
    dom.addEventListener("pointerup", onClick);
    return () => dom.removeEventListener("pointerup", onClick);
  }, [gl, camera, ray, tmp, groomCrystal, brideCrystal, onSelectCrystal]);

  useEffect(() => {
    gl.setClearColor("#140605");
    return () => {
      post.rt.dispose();
      sandReveal.dispose();
    };
  }, [gl, post, sandReveal]);

  // =========================================================================
  // MAIN ANIMATION LOOP
  // =========================================================================
  const akadFade = useRef(0);
  useFrame((state, dtRaw) => {
    const s = st.current;
    const dt = Math.min(dtRaw, 1 / 30);
    s.t += dt;
    const t = s.t;
    const L = layoutRef.current;
    const now = performance.now();

    // Adaptive DPR for locked 60 FPS on slower GPUs
    s.acc += dtRaw;
    s.n++;
    if (s.n >= 90) {
      const avg = s.acc / s.n;
      s.acc = 0;
      s.n = 0;
      const cur = state.gl.getPixelRatio();
      if (avg > 0.025 && cur > 1) setDpr(Math.max(1, cur * 0.8));
    }

    // Smooth heavily-damped continuous section progress (igloo.inc inertia)
    const rawP = spring(s.prog, expState.targetSection, 2.35, dt);
    expState.progress = rawP;
    expState.progressVel = s.prog.v;
    expState.frameOpen = smooth01(rawP / 0.85);

    // Hero lives at rawP = 0; OpeningSlide (DOM) lives at rawP = 1;
    // Crystals (2/3), Gateway (4) & Carousel (5) map cleanly to shifted p = rawP - 1 (1..4)
    const p = Math.max(0, rawP - 1);

    // Weights for each chapter
    const wHero = band(rawP, 0, 0.95);
    const wGroom = band(p, 1, 0.85);
    const wBride = band(p, 2, 0.85);
    const wGate = band(p, 3, 0.92);
    const wCarousel = smooth01((p - 3.25) / 0.65);

    // Pointer + idle breathing damping
    const wantsIdle = !input.active || now - input.lastMove > 2600 ? 1 : 0;
    s.idle += (wantsIdle - s.idle) * (1 - Math.exp(-dt * 1.2));
    const idleX = Math.sin(t * 0.21) * 0.45 + Math.sin(t * 0.13 + 1) * 0.22;
    const idleY = Math.cos(t * 0.27) * 0.24;
    const tx = clamp(input.tx * (1 - s.idle) + idleX * s.idle + input.gx, -1.2, 1.2);
    const ty = clamp(input.ty * (1 - s.idle) + idleY * s.idle + input.gy, -1.2, 1.2);
    spring(s.cx, tx, 1.9, dt);
    spring(s.cy, ty, 1.9, dt);
    input.x = s.cx.x;
    input.y = s.cy.x;

    // Camera choreography across the 5 sections
    const zoomE = 1 - Math.pow(1 - anim.zoom, 3);
    const pushHero = clamp(rawP, 0, 1);
    const gZoom = expState.groomZoom;
    const bZoom = expState.brideZoom;

    let camZ = L.d;
    if (rawP <= 1.0) {
      camZ = L.d * (1 - 0.2 * (1 - zoomE)) * (1 - 0.56 * pushHero) + 0.0;
    } else if (p <= 2.5) {
      camZ = L.d * 0.44 + (L.d * 0.1) * Math.sin(p * Math.PI);
    } else {
      camZ = Math.max(8.5, L.d * 0.65);
    }
    // Mobile portrait aspect-safe camera distance (zero change on desktop!)
    const portraitFitZ = L.mode === "portrait" ? 4.45 / (2 * TAN * Math.max(aspect, 0.35)) : 0;
    const portraitScale = L.mode === "portrait" ? 1.22 : 1.0;
    const crystalCamZ =
      (L.mode === "portrait" ? Math.max(11.4, portraitFitZ) : 9.4) - gZoom * 3.2 * wGroom - bZoom * 3.2 * wBride;

    const finalCamZ = p < 0.85
      ? THREE.MathUtils.lerp(camZ, crystalCamZ, smooth01(p))
      : p < 2.5
        ? crystalCamZ
        : THREE.MathUtils.lerp(
            crystalCamZ,
            L.mode === "portrait" ? Math.max(9.6 * portraitScale, portraitFitZ * 0.92) : 9.6,
            smooth01((p - 2.5) / 0.8),
          );

    const camX = s.cx.x * (p < 0.8 ? 1.55 : 0.72) * (1 - wGate * 0.65);
    // Iconic Igloo elevated dive entering the carousel pedestal (t=21.56s -> t=24.68s!)
    const diveIn = smooth01((p - 3.0) / 0.95);
    const diveArc = Math.sin(diveIn * Math.PI) * 3.8;
    const camY = s.cy.x * (p < 0.8 ? 0.85 : 0.42) * (1 - wGate * 0.65) + diveArc;
    camera.position.set(camX, camY, finalCamZ);
    camera.lookAt(0, diveArc * -0.18, -1.5);

    // Update luminous warm misty background (transitions smoothly across all sections!)
    const mistOp = smooth01(p / 0.7);
    mistBg.mesh.visible = mistOp > 0.005;
    if (mistBg.mesh.visible) {
      mistBg.mat.uniforms.uTime.value = t;
      mistBg.mat.uniforms.uOpacity.value = mistOp;
      const cA = new THREE.Color("#7c5c39"); // amber-taupe (Angga)
      const cB = new THREE.Color("#7c7058"); // champagne olive-rose (Isra)
      const cC = new THREE.Color("#6b5130"); // warm golden-sepia gateway
      const cD = new THREE.Color("#5a462f"); // warm bronzed horizon (Carousel)
      const eA = new THREE.Color("#1f150c");
      const eB = new THREE.Color("#1f1912");
      const eC = new THREE.Color("#161009");
      const eD = new THREE.Color("#140e08");
      const cc = mistBg.mat.uniforms.uColorCenter.value as THREE.Color;
      const ce = mistBg.mat.uniforms.uColorEdge.value as THREE.Color;
      if (p < 2) {
        const k = smooth01(p - 1);
        cc.copy(cA).lerp(cB, k);
        ce.copy(eA).lerp(eB, k);
      } else if (p < 3) {
        const k = smooth01(p - 2);
        cc.copy(cB).lerp(cC, k);
        ce.copy(eB).lerp(eC, k);
      } else {
        const k = smooth01(p - 3);
        cc.copy(cC).lerp(cD, k);
        ce.copy(eC).lerp(eD, k);
      }
    }
    const persp = camera as THREE.PerspectiveCamera;
    if (persp.fov !== FOV || Math.abs(persp.aspect - aspect) > 0.001) {
      persp.fov = FOV;
      persp.aspect = aspect;
      persp.updateProjectionMatrix();
    }

    const pxScale = state.gl.domElement.height / (2 * TAN);

    // Cursor trail field (projected onto z = 0..1.5 active plane)
    const activePlaneZ = p < 0.6 ? FOCUS_Z : 0;
    ray.setFromCamera(tmp.v2.set(input.tx, input.ty), camera);
    tmp.plane.constant = -activePlaneZ;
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
    const activeCur = hit && input.active && now - input.lastMove < 4000;
    if (activeCur && s.cur.distanceTo(s.lastStamp) > 0.18 && speed > 0.35) {
      const d = s.vel.clone().normalize().multiplyScalar(Math.min(speed * 0.05, 0.72));
      shared.stamps.unshift({ x: s.cur.x, y: s.cur.y, dx: d.x, dy: d.y, s: clamp(0.28 + speed * 0.06, 0.25, 1), age: 0 });
      if (shared.stamps.length > 15) shared.stamps.pop();
      s.lastStamp.copy(s.cur);
    }
    const presence = activeCur ? 0.32 + Math.min(speed * 0.08, 0.45) : 0;
    const vdir = s.vel.clone().multiplyScalar(0.05);
    if (vdir.length() > 0.6) vdir.setLength(0.6);
    trail.A[0].set(s.cur.x, s.cur.y, presence, 1.15);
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

    // =======================================================================
    // UPDATE SECTION 0: HERO
    // =======================================================================
    heroGroup.visible = wHero > 0.005;
    if (heroGroup.visible) {
      let hoverId = "";
      if (input.active && !input.touchLike && pushHero < 0.05 && !expState.modalOpen) {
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

      const heroFade = Math.pow(wHero, 1.35);
      const activeIds = new Set(L.items.map((it) => it.id));
      for (const [id, r] of Object.entries(rigs)) {
        r.g.visible = activeIds.has(id);
      }
      for (const it of L.items) {
        const r = rigs[it.id];
        if (!r) continue;
        // Dynamically swap textures when switching between desktop & mobile master layers
        const desiredTex = assets.tex[it.tex];
        if (desiredTex && r.mat.uniforms.uMap.value !== desiredTex) {
          r.mat.uniforms.uMap.value = desiredTex;
          if (r.smat) r.smat.uniforms.uMap.value = desiredTex;
        }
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
        const x = it.x * f + sx * it.par * 1.1 + Math.sin(t * 0.5 + it.phase) * it.floatAmp * 0.6 + it.exit[0] * (intro * 3.4 + pushHero * 11);
        const y = it.y * f + sy * it.par * 0.7 + Math.cos(t * 0.42 + it.phase * 1.3) * it.floatAmp + it.exit[1] * (intro * 2.2 + pushHero * 6) - (coupleLike ? intro * 0.8 : 0);
        const z = it.z + h * 0.9 - intro * 3 + pushHero * (coupleLike ? 8 : 2.5);
        r.g.position.set(x, y, z);
        r.g.rotation.set(
          -sy * it.tilt * 0.055 + Math.sin(t * 0.37 + it.phase) * 0.006 - h * 0.02,
          sx * it.tilt * 0.08 + Math.cos(t * 0.31 + it.phase) * 0.008,
          it.exit[0] * intro * 0.35 + pushHero * it.exit[0] * 0.25,
        );
        const sc = 1 + h * 0.03;
        r.main.scale.set(it.w * f * sc, it.h * f * sc, 1);
        if (r.shadow) {
          r.shadow.scale.set(it.w * f * sc * 1.22, it.h * f * sc * 1.22, 1);
          r.shadow.position.set(-0.16 - h * 0.1, -0.26 - h * 0.12, -0.2);
        }
        const reveal = clamp(rv * 1.35, 0, 1) * heroFade;
        const u = r.mat.uniforms;
        u.uTime.value = t;
        u.uReveal.value = reveal * (1 - clamp((pushHero - 0.55) * 2.2, 0, 1) * (coupleLike ? 1 : 0));
        if (r.smat) r.smat.uniforms.uReveal.value = reveal * (coupleLike ? clamp(anim.couple * 2.2, 0, 1) : 1);
        if (coupleLike) {
          u.uProgress.value = anim.couple;
          u.uSize.value.set(it.w * f, it.h * f);
          u.uAmp.value = 0.5;
        } else {
          u.uBlur.value = Math.min(0.004, Math.abs(it.z - FOCUS_Z) * 0.0007);
          u.uGlobal.value = anim.blur;
          u.uHover.value = h;
          u.uSheen.value = r.sheen.t;
        }
        if (it.kind === "frame" && it.hover) r.main.updateWorldMatrix(true, false);
      }

      const cr = rigs["couple"];
      if (edge.parent !== cr.g) cr.g.add(edge);
      edge.renderOrder = 60;
      const em = edge.material as THREE.ShaderMaterial;
      em.uniforms.uTime.value = t;
      em.uniforms.uIntro.value = anim.particles * heroFade;
      em.uniforms.uPush.value = pushHero;
      em.uniforms.uScale.value = pxScale;

      // Wall (cover) + upper-right light shaft — dedicated 9:16 wall on portrait mobile
      const wu = (wall.material as THREE.ShaderMaterial).uniforms;
      const desiredWall = L.mode === "portrait" ? assets.tex.wall_mobile : assets.tex.wall;
      if (desiredWall && wu.uMap.value !== desiredWall) wu.uMap.value = desiredWall;
      const wallAspect = L.mode === "portrait" ? 9 / 16 : 16 / 9;
      const visH = 2 * (L.d + 7) * TAN;
      const cW = visH * aspect * 1.18, cH = visH * 1.18;
      let ww: number, wh: number;
      if (cW / cH > wallAspect) { ww = cW; wh = cW / wallAspect; } else { wh = cH; ww = cH * wallAspect; }
      wall.position.set(-s.cx.x * 0.55 * (1 - pushHero), -s.cy.x * 0.3, WALL_Z);
      wall.scale.set(ww, wh, 1);
      wu.uGlobal.value = anim.blur;
      wu.uTime.value = t;
      wu.uReveal.value = heroFade;
      shaft.position.set(1.2 - s.cx.x * 0.4, 0.5, -1.2);
      const sh = 2 * (L.d + 1.2) * TAN * 1.25;
      shaft.scale.set(sh * aspect, sh, 1);
      const shm = shaft.material as THREE.ShaderMaterial;
      shm.uniforms.uTime.value = t;
      shm.uniforms.uStrength.value = 0.25 * heroFade * (1 - anim.haze * 0.4);
    }

    // Ambient dust persists everywhere
    for (const dp of [dust.back, dust.front]) {
      const m = dp.material as THREE.ShaderMaterial;
      m.uniforms.uTime.value = t;
      m.uniforms.uPush.value = rawP < 1.0 ? pushHero * 0.55 : wGate * 0.7;
      m.uniforms.uScale.value = pxScale;
      m.uniforms.uIntro.value = clamp(anim.particles * 1.4, 0, 1);
    }

    // =======================================================================
    // UPDATE SECTIONS 1 & 2: CRYSTALS 01 (GROOM) & 02 (BRIDE)
    // =======================================================================
    const updateCrystal = (
      asm: ReturnType<typeof makeCrystalAssembly>,
      weight: number,
      offsetDir: number,
      localDelta: number,
      isGroom: boolean,
    ) => {
      asm.group.visible = weight > 0.005;
      if (!asm.group.visible) return;

      // Hover detection
      let isHov = false;
      if (input.active && !input.touchLike && weight > 0.55 && !expState.modalOpen) {
        ray.setFromCamera(tmp.v2.set(input.tx, input.ty), camera);
        if (ray.intersectObject(asm.hitMesh, false).length) isHov = true;
      }
      const hovKey = isGroom ? "groomHover" : "brideHover";
      const wasHov = expState[hovKey] > 0.25;
      expState[hovKey] += ((isHov ? 1 : 0) - expState[hovKey]) * (1 - Math.exp(-dt * 5.0));
      if (isHov && !wasHov && weight > 0.55) ambientMusic.playCrystalHover(isGroom ? "groom" : "bride");
      const hv = expState[hovKey];
      if (isHov && weight > 0.55) gl.domElement.style.cursor = "pointer";

      // Iconic Igloo vertical elevator crystal choreography (descends from +Y, exits downward -Y!)
      const driftX = s.cx.x * 0.30 * offsetDir;
      const driftY = -localDelta * 6.8;
      const driftZ = -Math.abs(localDelta) * 3.8;
      const mobileScale = L.mode === "portrait" ? 0.70 : 0.84;
      const zoomScale = 1 + (isGroom ? gZoom : bZoom) * 0.28;
      const sc = mobileScale * zoomScale * (0.86 + weight * 0.14 + hv * 0.045);

      asm.group.position.set(
        driftX,
        driftY + Math.sin(t * 0.58 + (isGroom ? 0 : 2.1)) * 0.14 + s.cy.x * 0.16,
        driftZ + hv * 0.45,
      );
      asm.group.scale.setScalar(sc);
      asm.group.rotation.set(
        -s.cy.x * 0.14 + localDelta * 0.22 + Math.sin(t * 0.4 + (isGroom ? 0 : 1)) * 0.025,
        s.cx.x * 0.24 + localDelta * 0.95 + Math.cos(t * 0.32 + (isGroom ? 0.5 : 2)) * 0.045,
        localDelta * 0.14 + Math.sin(t * 0.25) * 0.012,
      );

      const op = smooth01(weight * 1.35);
      asm.shellMat.uniforms.uTime.value = t;
      asm.shellMat.uniforms.uHover.value = hv;
      asm.shellMat.uniforms.uOpacity.value = op;
      asm.shellMat.uniforms.uPointer.value.set(s.cx.x, s.cy.x);

      asm.bgMat.uniforms.uTime.value = t;
      asm.bgMat.uniforms.uHover.value = hv;
      asm.bgMat.uniforms.uOpacity.value = op;
      asm.bgMat.uniforms.uParallax.value.set(s.cx.x, s.cy.x);

      asm.pMat.uniforms.uTime.value = t;
      asm.pMat.uniforms.uHover.value = hv;
      asm.pMat.uniforms.uOpacity.value = op;
      asm.pMat.uniforms.uParallax.value.set(s.cx.x, s.cy.x);

      asm.edgeMat.opacity = op * (0.36 + hv * 0.32);
      asm.wireMat.opacity = op * (0.14 + hv * 0.20);
      asm.wireGrp.rotation.y = t * (isGroom ? 0.12 : -0.11) + s.cx.x * 0.22;
      asm.wireGrp.rotation.x = t * 0.06 + s.cy.x * 0.15;

      asm.causticMat.uniforms.uTime.value = t;
      asm.causticMat.uniforms.uOpacity.value = op * 0.85;

      asm.rayMat.uniforms.uTime.value = t;
      asm.rayMat.uniforms.uOpacity.value = op * 0.28;

      asm.cDustMat.uniforms.uTime.value = t;
      asm.cDustMat.uniforms.uIntro.value = op;
      asm.cDustMat.uniforms.uScale.value = pxScale;
    };

    gl.domElement.style.cursor = "default";
    const bf = expState.brideFirst;
    updateCrystal(bf ? brideCrystal : groomCrystal, wGroom, 1, p - 1, !bf);
    updateCrystal(bf ? groomCrystal : brideCrystal, wBride, 1, p - 2, bf);

    // Section 3 now uses the user's clean Ar Rum full-screen composition directly (old 3D ring portal removed)
    gateway.group.visible = false;
    if (wGate > 0.005) {
      expState.gatewayTravel = clamp((p - 3 + 0.8) / 1.6, 0, 1);
    }

    // =======================================================================
    // UPDATE SECTION 4: INTERACTIVE 3D PARTICLE CAROUSEL
    // =======================================================================
    carousel.group.visible = wCarousel > 0.005;
    if (carousel.group.visible) {
      // Always enforce exact carousel index synchronization on arrival
      const wantFrom = expState.carouselFrom;
      const wantTo = expState.carouselTo;
      if (carousel.appliedTo !== wantTo || carousel.appliedFrom !== wantFrom) {
        const sFrom = carousel.shapes[wantFrom];
        const sTo = carousel.shapes[wantTo];
        (carousel.fromAttr.array as Float32Array).set(sFrom.pos);
        (carousel.toAttr.array as Float32Array).set(sTo.pos);
        (carousel.toneFromAttr.array as Float32Array).set(sFrom.tone);
        (carousel.toneToAttr.array as Float32Array).set(sTo.tone);
        carousel.fromAttr.needsUpdate = true;
        carousel.toAttr.needsUpdate = true;
        carousel.toneFromAttr.needsUpdate = true;
        carousel.toneToAttr.needsUpdate = true;
        carousel.appliedFrom = wantFrom;
        carousel.appliedTo = wantTo;
      }

      // Smooth damped drag spin + gentle continuous rotation
      expState.carouselSpin += expState.carouselSpinVel * dt;
      expState.carouselSpinVel *= Math.exp(-dt * 4.5);

      const mobileC = L.mode === "portrait" ? 0.50 : 0.55;
      carousel.group.position.set(0, L.mode === "portrait" ? -0.18 : -0.38, 0);
      carousel.group.scale.setScalar(mobileC);
      carousel.spinGroup.rotation.y = t * 0.16 + expState.carouselSpin + s.cx.x * 0.25;
      carousel.spinGroup.rotation.x = -s.cy.x * 0.12 + 0.08;

      // All 3 carousel chapters now render on the unified custom animated golden filigree stage
      const targetPartVis = 0;
      akadFade.current += (targetPartVis - akadFade.current) * (1 - Math.exp(-dt * 4.2));
      const wPart = wCarousel * akadFade.current;

      const cm = carousel.mat.uniforms;
      cm.uTime.value = t;
      cm.uMorph.value = expState.carouselMorph;
      cm.uAssemble.value = wPart;
      cm.uScale.value = pxScale;
      cm.uOpacity.value = wPart;

      carousel.platMat.opacity = wPart * 0.92;
      carousel.rimRingMat.opacity = wPart * 0.78;
      carousel.rimOuterMat.opacity = wPart * 0.45;
      carousel.topRingMat.opacity = wPart * 0.36;
      carousel.glowMat.uniforms.uTime.value = t;
      carousel.glowMat.uniforms.uOpacity.value = wPart * 0.72;
      carousel.group.visible = wPart > 0.008;
    }

    // =======================================================================
    // UPDATE GPU PING-PONG FBO SAND-REVEAL (Crystal 01 & 02 backgrounds!)
    // =======================================================================
    const sandWeight = Math.max(wGroom, wBride);
    sandReveal.dispMesh.visible = sandWeight > 0.01;
    if (sandReveal.dispMesh.visible) {
      const targetMode = (expState.brideFirst ? wGroom >= wBride : wBride >= wGroom) ? "bride" : "groom";
      if (sandReveal.mode !== targetMode) {
        sandReveal.mode = targetMode;
        const set = targetMode === "bride" ? sandReveal.bImgs : sandReveal.gImgs;
        sandReveal.dispMat.uniforms.uImg0.value = set[0].tex;
        sandReveal.dispMat.uniforms.uImg1.value = set[1].tex;
        sandReveal.dispMat.uniforms.uImg2.value = set[2].tex;
        sandReveal.dispMat.uniforms.uImg3.value = set[3].tex;
        sandReveal.dispMat.uniforms.uRect0.value.copy(set[0].rect);
        sandReveal.dispMat.uniforms.uRect1.value.copy(set[1].rect);
        sandReveal.dispMat.uniforms.uRect2.value.copy(set[2].rect);
        sandReveal.dispMat.uniforms.uRect3.value.copy(set[3].rect);
        sandReveal.dispMat.uniforms.uSandBase.value.set(targetMode === "bride" ? "#2a2319" : "#2d1f12");
        sandReveal.dispMat.uniforms.uSandRidge.value.set(targetMode === "bride" ? "#dfd0a6" : "#dfb668");
      }

      // Compute UV pointer coordinates (0..1)
      const puvX = input.tx * 0.5 + 0.5;
      const puvY = input.ty * 0.5 + 0.5;
      if (!sandReveal.havePrev) {
        sandReveal.prevUv.set(puvX, puvY);
        sandReveal.havePrev = true;
      }
      const pSpeed = Math.hypot(puvX - sandReveal.prevUv.x, puvY - sandReveal.prevUv.y) / Math.max(dt, 1e-3);
      const isBrushing = input.active && !expState.modalOpen && now - input.lastMove < 1200;

      // Step Ping-Pong FBO trail mask
      sandReveal.trailMat.uniforms.uPrev.value = sandReveal.rtA.texture;
      sandReveal.trailMat.uniforms.uPointer.value.set(puvX, puvY);
      sandReveal.trailMat.uniforms.uPrevPointer.value.copy(sandReveal.prevUv);
      sandReveal.trailMat.uniforms.uSpeed.value = isBrushing ? pSpeed : 0;
      sandReveal.trailMat.uniforms.uActive.value = isBrushing ? 1 : 0;
      sandReveal.trailMat.uniforms.uDt.value = dt;
      sandReveal.trailMat.uniforms.uTime.value = t;

      const prevTarget = state.gl.getRenderTarget();
      state.gl.setRenderTarget(sandReveal.rtB);
      state.gl.render(sandReveal.fboScene, sandReveal.fboCam);
      state.gl.setRenderTarget(prevTarget);
      sandReveal.swap();

      sandReveal.prevUv.set(puvX, puvY);

      // Fit sand reveal plane smoothly across full camera frustum at z = -4.2
      const zSand = -4.2;
      const sandH = 2 * (camera.position.z - zSand) * TAN * 1.04;
      const sandW = sandH * aspect;
      sandReveal.dispMesh.position.set(camera.position.x, camera.position.y, zSand);
      sandReveal.dispMesh.scale.set(sandW, sandH, 1);
      sandReveal.dispMat.uniforms.uTrail.value = sandReveal.rtA.texture;
      sandReveal.dispMat.uniforms.uTime.value = t;
      sandReveal.dispMat.uniforms.uAspect.value = aspect;
      sandReveal.dispMat.uniforms.uOpacity.value = smooth01(sandWeight * 1.25);

      // Drive subtle granular sand-brushing SFX scaled smoothly to cursor velocity!
      ambientMusic.updateSandBrush(isBrushing ? pSpeed * 2.2 : 0);
    } else {
      ambientMusic.updateSandBrush(0);
    }

    // =======================================================================
    // RENDER SCENE -> POST-PROCESS
    // =======================================================================
    const gl2 = state.gl;
    const v = tmp.v2;
    gl2.getDrawingBufferSize(v);
    if (v.x > 0 && v.y > 0 && (post.rt.width !== v.x || post.rt.height !== v.y)) post.rt.setSize(v.x, v.y);
    if (v.x <= 0 || v.y <= 0) return;
    const pu = post.mat.uniforms;
    pu.uRes.value.set(v.x, v.y);
    pu.uTime.value = t;
    pu.uHaze.value = anim.haze * wHero;
    pu.uBlur.value = anim.blur * wHero;
    pu.uPush.value = 0;
    pu.uFade.value = 0;
    // Signature refe4.webm optical chromatic prism wave synced to scroll velocity!
    const dispTarget = Math.min(1, Math.abs(expState.progressVel) * 0.55);
    pu.uDispersion.value += (dispTarget - pu.uDispersion.value) * (1 - Math.exp(-dt * 9.0));

    gl2.setRenderTarget(post.rt);
    gl2.clear();
    gl2.render(scene, camera);
    gl2.setRenderTarget(null);
    gl2.render(post.scene, post.cam);

    if (!s.ready && ++s.frame > 3) {
      s.ready = true;
      onReady();
    }
  }, 1);

  return (
    <>
      <primitive object={mistBg.mesh} />
      <primitive object={sandReveal.dispMesh} />
      <group ref={undefined}>
        <primitive object={heroGroup}>
          <primitive object={wall} />
          <primitive object={shaft} />
          {Object.values(rigs).map((r) => (
            <primitive key={r.item} object={r.g} />
          ))}
        </primitive>
      </group>
      <primitive object={dust.back} />
      <primitive object={groomCrystal.group} />
      <primitive object={brideCrystal.group} />
      <primitive object={gateway.group} />
      <primitive object={carousel.group} />
      <primitive object={dust.front} />
    </>
  );
}
