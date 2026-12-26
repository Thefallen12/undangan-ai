"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import gsap from "gsap";
import { WEDDING, type OpeningPhotoConfig } from "@/data/wedding";
import { ambientMusic } from "@/lib/audio";

export type OpeningSlideHandle = {
  playToGroom: (cbs: {
    onMorphPeak: () => void;
    onComplete: () => void;
  }) => void;
  restoreFromGroom: () => void;
};

type Props = {
  visible: boolean;
  photos?: OpeningPhotoConfig[];
  focusSlotKey?: "slot4" | "slot2";
  onScrollNext: () => void;
  onClickGroomFrame: () => void;
};

type DustMote = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  life: number;
  maxLife: number;
  burst: boolean;
  streak?: boolean;
};

const MASK_IMG: Record<OpeningPhotoConfig["shape"], string> = {
  arch: "/assets/opening/mask_arch.webp",
  crystal: "/assets/opening/mask_crystal.webp",
  rect: "/assets/opening/mask_rect.webp",
};

const FRAME_IMG: Record<OpeningPhotoConfig["shape"], string> = {
  arch: "/assets/opening/frame_arch.webp",
  crystal: "/assets/opening/frame_crystal.webp",
  rect: "/assets/opening/frame_rect.webp",
};

const OBJECT_POS_CLASS: Record<OpeningPhotoConfig["objectPosition"], string> = {
  top: "object-top",
  center: "object-center",
  bottom: "object-bottom",
};

/** Exact normalized anchor positions for each frame inside the 4-photo collage box (matches Simple Atau Contoh.jpeg). */
const SLOT_LAYOUT: Record<
  OpeningPhotoConfig["slotKey"],
  {
    style: React.CSSProperties;
    z: number;
    enterTilt: { x: number; y: number; z: number; dx: number; dy: number };
    driftOut: { x: number; y: number };
    par: number;
    burstOrigin: [number, number];
  }
> = {
  slot1: {
    // Largest ornate arched frame — top-center
    style: { left: "26.5%", top: "0%", width: "49%", aspectRatio: "790 / 1200" },
    z: 10,
    enterTilt: { x: 11, y: -3, z: -2.5, dx: 0, dy: -36 },
    driftOut: { x: 18, y: -42 },
    par: 6,
    burstOrigin: [0.5, 0.29],
  },
  slot2: {
    // Faceted octagonal crystal frame — mid-left
    style: { left: "2%", top: "24.5%", width: "33%", aspectRatio: "619 / 1000" },
    z: 20,
    enterTilt: { x: 12, y: 7, z: -5.5, dx: -26, dy: -24 },
    driftOut: { x: -46, y: -14 },
    par: 12,
    burstOrigin: [0.185, 0.45],
  },
  slot3: {
    // Ornate carved rectangular museum frame — bottom-right
    style: { left: "46%", top: "42%", width: "51.5%", aspectRatio: "900 / 1185" },
    z: 25,
    enterTilt: { x: 10, y: -6, z: 3.5, dx: 24, dy: -28 },
    driftOut: { x: 48, y: 24 },
    par: 10,
    burstOrigin: [0.715, 0.72],
  },
  slot4: {
    // Smaller faceted octagonal crystal frame — bottom-left (Groom interactive trigger!)
    style: { left: "16%", top: "62.5%", width: "26.5%", aspectRatio: "619 / 1000" },
    z: 30,
    enterTilt: { x: 13, y: 5, z: -4, dx: -18, dy: -26 },
    driftOut: { x: 0, y: 0 },
    par: 14,
    burstOrigin: [0.29, 0.80],
  },
};

function FramedSlot({
  photo,
  setRef,
  setShadowRef,
  onClick,
  hoverLabel,
}: {
  photo: OpeningPhotoConfig;
  setRef: (el: HTMLDivElement | null) => void;
  setShadowRef: (el: HTMLDivElement | null) => void;
  onClick?: () => void;
  hoverLabel?: string;
}) {
  const layout = SLOT_LAYOUT[photo.slotKey];
  const posClass = OBJECT_POS_CLASS[photo.objectPosition] ?? "object-top";
  const maskUrl = MASK_IMG[photo.shape];
  const frameUrl = FRAME_IMG[photo.shape];
  const interactive = Boolean(onClick);

  return (
    <div
      ref={setRef}
      data-par={layout.par}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Lihat profil ${hoverLabel ?? "mempelai"}` : undefined}
      onClick={onClick}
      onMouseEnter={interactive ? () => ambientMusic.playHover() : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={`opening-slot absolute will-change-transform ${
        interactive ? "group cursor-pointer focus:outline-none" : ""
      }`}
      style={{
        ...layout.style,
        zIndex: layout.z,
        isolation: "isolate",
        opacity: 0,
      }}
    >
      {/* Dynamic physical drop shadow that tightens & sharpens on wall contact */}
      <div
        ref={setShadowRef}
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          zIndex: 0,
          WebkitMaskImage: `url('${maskUrl}')`,
          maskImage: `url('${maskUrl}')`,
          WebkitMaskSize: "100% 100%",
          maskSize: "100% 100%",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
          background: "rgba(0,0,0,0.58)",
          filter: "blur(18px)",
          opacity: 0.72,
          transform: "translate3d(0, 22px, 0) scale(1.06)",
        }}
      />

      {/* Pixel-exact flood-filled mask guarantees ZERO pixels leak outside ANY frame edge or crystal bevel */}
      <div
        className="absolute inset-0 overflow-hidden bg-[#1a0f08]"
        style={{
          zIndex: 1,
          WebkitMaskImage: `url('${maskUrl}')`,
          maskImage: `url('${maskUrl}')`,
          WebkitMaskSize: "100% 100%",
          maskSize: "100% 100%",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.imageUrl}
          alt={photo.label}
          className={`h-full w-full object-cover ${posClass} transition-transform duration-700 ${
            interactive ? "group-hover:scale-105" : ""
          }`}
          draggable={false}
        />
        {/* Subtle warm antique gallery glaze */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(135deg, rgba(255,232,175,0.10) 0%, rgba(255,232,175,0) 42%, rgba(20,10,4,0.22) 100%)",
          }}
        />
        {/* Sliding specular sheen strictly masked inside frame */}
        <div aria-hidden className="opening-glint pointer-events-none absolute inset-0" />
      </div>

      {/* Independent transparent ornate frame overlay strictly on top (zIndex: 10) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={frameUrl}
        alt=""
        aria-hidden
        draggable={false}
        className={`pointer-events-none absolute inset-0 block h-full w-full select-none object-contain transition-all duration-500 ${
          interactive ? "group-hover:brightness-115" : ""
        }`}
        style={{
          zIndex: 10,
          filter:
            photo.shape === "crystal"
              ? interactive
                ? "drop-shadow(0 0 14px rgba(244,200,110,0.4))"
                : "drop-shadow(0 0 12px rgba(244,200,110,0.28))"
              : "drop-shadow(0 4px 10px rgba(0,0,0,0.45))",
        }}
      />

      {/* Subtle golden interactive cue on active featured crystal (slot4 for 201 / slot2 for 202) */}
      {interactive && (
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#f0cf84]/45 bg-[#1b1008]/78 px-2 py-0.5 font-serif-display text-[8px] tracking-[0.16em] text-[#f5dfb0]/90 uppercase opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ zIndex: 20 }}
        >
          {hoverLabel ?? "Angga"} ↗
        </div>
      )}
    </div>
  );
}

const OpeningSlide = forwardRef<OpeningSlideHandle, Props>(function OpeningSlide(
  { visible, photos, focusSlotKey = "slot4", onScrollNext, onClickGroomFrame },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const collageRef = useRef<HTMLDivElement>(null);
  const bismillahRef = useRef<HTMLDivElement>(null);
  const kataRef = useRef<HTMLDivElement>(null);
  const orbitalRef = useRef<HTMLImageElement>(null);
  const borderRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLButtonElement>(null);
  const morphRef = useRef<HTMLDivElement>(null);
  const morphSheenRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null]);
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null]);
  const hasPlayedRef = useRef(false);
  const isTransitioningRef = useRef(false);
  const dustRef = useRef<DustMote[]>([]);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [morphActive, setMorphActive] = useState(false);

  const slots = photos && photos.length === 4 ? photos : WEDDING.openingPhotos;
  const focusIdx = focusSlotKey === "slot2" ? 1 : 3;
  const focusSlot = slots[focusIdx] ?? WEDDING.openingPhotos[focusIdx];
  const isBrideFocus = focusSlotKey === "slot2";

  const emitBurstAtScreen = (screenX: number, screenY: number, count = 26, speedMult = 1) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cRect = canvas.getBoundingClientRect();
    const cx = screenX - cRect.left;
    const cy = screenY - cRect.top;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.6 + Math.random() * 2.2) * speedMult;
      dustRef.current.push({
        x: cx + (Math.random() - 0.5) * 44,
        y: cy + (Math.random() - 0.5) * 32,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.25,
        r: 1.1 + Math.random() * 2.2,
        alpha: 0.52 + Math.random() * 0.45,
        life: 0,
        maxLife: 44 + Math.floor(Math.random() * 34),
        burst: true,
      });
    }
  };

  const emitTunnelStreaks = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const cx = w / 2;
    const cy = h / 2;
    for (let i = 0; i < 44; i++) {
      const ang = (Math.PI * 2 * i) / 44 + (Math.random() - 0.5) * 0.14;
      const spd = 7.5 + Math.random() * 11.5;
      const dist = 28 + Math.random() * 68;
      dustRef.current.push({
        x: cx + Math.cos(ang) * dist,
        y: cy + Math.sin(ang) * dist,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 1.0 + Math.random() * 1.4,
        alpha: 0.45 + Math.random() * 0.45,
        life: 0,
        maxLife: 34 + Math.floor(Math.random() * 18),
        burst: true,
        streak: true,
      });
    }
  };

  useImperativeHandle(ref, () => ({
    playToGroom: ({ onMorphPeak, onComplete }) => {
      if (isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      tlRef.current?.kill();

      const focusEl = slotRefs.current[focusIdx];
      const cloneEl = morphRef.current;
      const sheenEl = morphSheenRef.current;
      const rootEl = rootRef.current;
      const rect = focusEl?.getBoundingClientRect();

      if (!rect || rect.width < 10 || !cloneEl) {
        onMorphPeak();
        window.setTimeout(() => {
          isTransitioningRef.current = false;
          onComplete();
        }, 900);
        return;
      }

      // Position the persistent morph layer EXACTLY over slot4 before frame 0 (ZERO React re-render hitch!)
      gsap.killTweensOf([cloneEl, sheenEl, rootEl, borderRef.current, orbitalRef.current, bismillahRef.current, kataRef.current, hintRef.current, ...slotRefs.current.filter(Boolean)]);
      gsap.set(cloneEl, {
        display: "block",
        visibility: "visible",
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        x: 0,
        y: 0,
        scale: 1,
        rotateY: 0,
        opacity: 1,
        filter: "blur(0px)",
        transformOrigin: "50% 42%",
        transformPerspective: 1100,
      });
      if (sheenEl) {
        gsap.set(sheenEl, { xPercent: -150, opacity: 0 });
      }
      setMorphActive(true);

      // Compute smooth zoom into exact center of viewport (focusing toward Angga's face/chest)
      const dx = window.innerWidth / 2 - (rect.left + rect.width / 2);
      const dy = window.innerHeight / 2 - (rect.top + rect.height / 2);
      const fitScale = Math.min(window.innerHeight * 0.72, window.innerWidth < 768 ? 420 : 580) / Math.max(rect.height, 1);
      const deepZoomScale = fitScale * 1.48;

      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(cloneEl, { display: "none", visibility: "hidden", opacity: 0 });
          setMorphActive(false);
          isTransitioningRef.current = false;
          onComplete();
        },
      });
      tlRef.current = tl;

      // Hide original featured slot seamlessly right as persistent morph clone takes over on frame 0
      if (focusEl) tl.set(focusEl, { opacity: 0 }, 0);

      // Phase A (0.00s - 1.00s): Surrounding elements gently soften, expand & fade out (unhurried & elegant)
      tl.to(
        [borderRef.current, hintRef.current],
        { opacity: 0, scale: 1.04, duration: 0.88, ease: "sine.inOut" },
        0,
      )
        .to(
          [bismillahRef.current, kataRef.current],
          {
            opacity: 0,
            y: -26,
            scale: 1.05,
            filter: "blur(8px)",
            duration: 0.95,
            ease: "sine.inOut",
          },
          0,
        )
        .to(
          orbitalRef.current,
          {
            scale: 2.35,
            rotation: "+=26",
            opacity: 0,
            filter: "blur(4px)",
            duration: 1.75,
            ease: "sine.inOut",
          },
          0,
        );

      [0, 1, 2, 3].forEach((idx) => {
        if (idx === focusIdx) return;
        const el = slotRefs.current[idx];
        if (!el) return;
        const d = SLOT_LAYOUT[slots[idx].slotKey].driftOut;
        const dxOut = d.x === 0 ? 18 : d.x * 1.85;
        const dyOut = d.y === 0 ? 44 : d.y * 1.85;
        tl.to(
          el,
          {
            opacity: 0,
            x: dxOut,
            y: dyOut,
            scale: 1.1,
            filter: "blur(8px)",
            duration: 0.96,
            ease: "sine.inOut",
          },
          0.03,
        );
      });

      // Phase B (0.00s - 1.85s): One single unhurried, silky zoom straight into center of Angga's photo
      tl.to(
        cloneEl,
        {
          x: dx,
          y: dy,
          scale: fitScale,
          duration: 1.0,
          ease: "power2.inOut",
        },
        0,
      )
        .to(
          cloneEl,
          {
            scale: deepZoomScale,
            duration: 1.05,
            ease: "sine.inOut",
          },
          0.88,
        )
        .add(() => {
          emitTunnelStreaks();
        }, 0.68);

      if (sheenEl) {
        tl.to(
          sheenEl,
          { xPercent: 165, opacity: 0.72, duration: 1.15, ease: "sine.inOut" },
          0.3,
        );
      }

      // Phase C (1.08s - 2.22s): Slowly and gracefully reveal Section 201 / 202 underneath
      tl.add(() => {
        emitBurstAtScreen(window.innerWidth / 2, window.innerHeight / 2, 26, 1.1);
        if (ambientMusic.isPlaying()) ambientMusic.playCrystalHover(isBrideFocus ? "bride" : "groom");
        onMorphPeak();
      }, 1.08);

      if (rootEl) {
        tl.to(
          rootEl,
          { opacity: 0, duration: 1.1, ease: "power1.inOut" },
          1.08,
        );
      }

      tl.to(
        cloneEl,
        {
          opacity: 0,
          filter: "blur(10px)",
          duration: 1.05,
          ease: "power1.inOut",
        },
        1.18,
      );
    },

    restoreFromGroom: () => {
      tlRef.current?.kill();
      isTransitioningRef.current = false;
      setMorphActive(false);

      const cloneEl = morphRef.current;
      const rootEl = rootRef.current;
      const allTargets = [
        rootEl,
        borderRef.current,
        orbitalRef.current,
        bismillahRef.current,
        kataRef.current,
        hintRef.current,
        ...slotRefs.current,
        ...shadowRefs.current,
      ].filter(Boolean);
      gsap.killTweensOf(allTargets);
      if (cloneEl) {
        gsap.killTweensOf(cloneEl);
        gsap.set(cloneEl, { display: "none", visibility: "hidden", opacity: 0 });
      }

      // Ensure EVERY single shadow is cleanly back in its settled wall state (never lost!)
      shadowRefs.current.forEach((sh) => {
        if (!sh) return;
        gsap.set(sh, { opacity: 0.88, filter: "blur(7px)", scale: 0.99, y: 6 });
      });

      const tl = gsap.timeline({
        onComplete: () => {
          hasPlayedRef.current = true;
        },
      });
      tlRef.current = tl;

      // Graceful, unhurried full restoration of Slide 2 — ZERO missing components!
      if (rootEl) {
        tl.to(rootEl, { opacity: 1, visibility: "visible", duration: 1.05, ease: "power1.inOut" }, 0);
      }
      tl.fromTo(
        borderRef.current,
        { opacity: 0, scale: 1.03 },
        { opacity: 1, scale: 1, duration: 0.95, ease: "power2.out" },
        0.1,
      )
        .fromTo(
          orbitalRef.current,
          { scale: 1.55, opacity: 0, filter: "blur(4px)" },
          { scale: 1, opacity: 0.88, filter: "blur(0px)", duration: 1.2, ease: "power2.out" },
          0.05,
        )
        .fromTo(
          bismillahRef.current,
          { opacity: 0, y: -16, scale: 1.02, filter: "blur(5px)" },
          { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 1.0, ease: "power2.out" },
          0.14,
        )
        .fromTo(
          kataRef.current,
          { opacity: 0, y: 18, scale: 1.01, filter: "blur(5px)" },
          { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 1.0, ease: "power2.out" },
          0.26,
        );

      // Restore all 4 framed photos smoothly with gentle staggered glide back onto the wall
      slotRefs.current.forEach((el, idx) => {
        if (!el) return;
        const d = SLOT_LAYOUT[slots[idx].slotKey].driftOut;
        const startAt = 0.16 + idx * 0.08;
        const isFocus = idx === focusIdx;
        tl.fromTo(
          el,
          {
            opacity: 0,
            x: isFocus ? 0 : d.x * 0.65,
            y: isFocus ? 18 : d.y * 0.65,
            scale: isFocus ? 1.16 : 1.05,
            rotateX: 0,
            rotateY: 0,
            rotateZ: 0,
            filter: "blur(6px)",
          },
          {
            opacity: 1,
            x: 0,
            y: 0,
            scale: 1,
            rotateX: 0,
            rotateY: 0,
            rotateZ: 0,
            filter: "blur(0px)",
            duration: 1.05,
            ease: "power2.out",
          },
          startAt,
        );
      });

      tl.fromTo(
        hintRef.current,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.8, ease: "sine.out" },
        0.58,
      );
    },
  }));

  // Ambient floating dust motes + burst puff emitter on Canvas2D (runs only when visible or morphing)
  useEffect(() => {
    if (!visible && !morphActive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const w0 = canvas.clientWidth || 390;
    const h0 = canvas.clientHeight || 844;
    if (dustRef.current.length < 24) {
      for (let i = 0; i < 34; i++) {
        dustRef.current.push({
          x: Math.random() * w0,
          y: Math.random() * h0,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.18 - Math.random() * 0.28,
          r: 0.7 + Math.random() * 1.9,
          alpha: 0.22 + Math.random() * 0.5,
          life: Math.random() * 100,
          maxLife: 999999,
          burst: false,
        });
      }
    }

    const tick = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const list = dustRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life += 1;

        if (p.burst) {
          if (p.streak) {
            const k = 1 - p.life / p.maxLife;
            if (k <= 0) {
              list.splice(i, 1);
              continue;
            }
            ctx.strokeStyle = `rgba(255, 232, 168, ${p.alpha * k})`;
            ctx.lineWidth = p.r;
            ctx.beginPath();
            ctx.moveTo(p.x - p.vx * 2.8, p.y - p.vy * 2.8);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            continue;
          }
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.vy -= 0.015;
          const k = 1 - p.life / p.maxLife;
          if (k <= 0) {
            list.splice(i, 1);
            continue;
          }
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.8);
          g.addColorStop(0, `rgba(255, 232, 168, ${p.alpha * k})`);
          g.addColorStop(0.5, `rgba(222, 174, 86, ${p.alpha * k * 0.45})`);
          g.addColorStop(1, "rgba(222, 174, 86, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          if (p.y < -12) {
            p.y = h + 10;
            p.x = Math.random() * w;
          }
          if (p.x < -12) p.x = w + 10;
          if (p.x > w + 12) p.x = -10;
          const twinkle = 0.65 + 0.35 * Math.sin(p.life * 0.045);
          ctx.fillStyle = `rgba(244, 212, 134, ${p.alpha * twinkle})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [visible, morphActive]);

  // Subtle cursor parallax (desktop) so the 4 layered frames shift with museum depth
  useEffect(() => {
    if (!visible || isTransitioningRef.current) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || isTransitioningRef.current) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      const els = rootRef.current?.querySelectorAll<HTMLElement>("[data-par]");
      els?.forEach((el) => {
        const amp = Number(el.dataset.par || 0);
        if (!amp) return;
        gsap.to(el, {
          marginLeft: nx * amp,
          marginTop: ny * amp * 0.65,
          duration: 1.1,
          ease: "power2.out",
          overwrite: "auto",
        });
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [visible]);

  // Choreographed 3-Phase Entrance: Phase 1 (Text & Border) -> Phase 2 (Hanging Photos 1 by 1) -> Phase 3 (Idle)
  useEffect(() => {
    if (!visible || isTransitioningRef.current) return;

    const emitBurst = (normX: number, normY: number) => {
      const box = collageRef.current;
      if (!box) return;
      const bRect = box.getBoundingClientRect();
      emitBurstAtScreen(bRect.left + bRect.width * normX, bRect.top + bRect.height * normY, 24, 1);
    };

    if (hasPlayedRef.current) {
      // Safety net: ensure NO component is ever left hidden when returning from any section!
      if (rootRef.current) gsap.set(rootRef.current, { opacity: 1, visibility: "visible" });
      return;
    }

    tlRef.current?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        hasPlayedRef.current = true;
      },
    });
    tlRef.current = tl;

    // Phase 1: Border, orbital rings, Bismillah calligraphy & invitation card
    tl.fromTo(
      borderRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.85, ease: "power2.out" },
      0,
    )
      .fromTo(
        orbitalRef.current,
        { opacity: 0, scale: 0.88 },
        { opacity: 0.88, scale: 1, duration: 1.15, ease: "power3.out" },
        0.1,
      )
      .fromTo(
        bismillahRef.current,
        { opacity: 0, y: -14, filter: "blur(6px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.95, ease: "power3.out" },
        0.12,
      )
      .fromTo(
        kataRef.current,
        { opacity: 0, y: 18, filter: "blur(5px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.95, ease: "power3.out" },
        0.34,
      );

    // Phase 2: Sequential "Hanging Photos on a Wall One by One"
    slots.forEach((slot, idx) => {
      const el = slotRefs.current[idx];
      const sh = shadowRefs.current[idx];
      if (!el) return;
      const meta = SLOT_LAYOUT[slot.slotKey];
      const startAt = 0.72 + idx * 0.56;

      gsap.set(el, {
        opacity: 0,
        scale: 1.21,
        rotateX: meta.enterTilt.x,
        rotateY: meta.enterTilt.y,
        rotateZ: meta.enterTilt.z,
        x: meta.enterTilt.dx,
        y: meta.enterTilt.dy,
        transformPerspective: 920,
      });
      if (sh) {
        gsap.set(sh, {
          opacity: 0.5,
          filter: "blur(24px)",
          scale: 1.14,
          y: 30,
        });
      }

      tl.to(
        el,
        { opacity: 1, duration: 0.32, ease: "power2.out" },
        startAt,
      )
        .to(
          el,
          {
            scale: 0.992,
            rotateX: 0,
            rotateY: 0,
            rotateZ: idx % 2 === 0 ? 0.35 : -0.35,
            x: 0,
            y: 0,
            duration: 0.76,
            ease: "power3.out",
            onComplete: () => {
              emitBurst(meta.burstOrigin[0], meta.burstOrigin[1]);
              if (ambientMusic.isPlaying()) ambientMusic.playFramePlace();
            },
          },
          startAt,
        )
        .to(
          el,
          { scale: 1, rotateZ: 0, duration: 0.36, ease: "sine.out" },
          startAt + 0.76,
        );

      if (sh) {
        tl.to(
          sh,
          {
            opacity: 0.88,
            filter: "blur(7px)",
            scale: 0.99,
            y: 6,
            duration: 0.42,
            ease: "power3.out",
          },
          startAt + 0.42,
        );
      }
    });

    tl.fromTo(
      hintRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.7, ease: "power2.out" },
      0.72 + slots.length * 0.56 + 0.3,
    );

    return () => {
      if (!isTransitioningRef.current) tlRef.current?.kill();
    };
  }, [visible, slots]);

  return (
    <>
      <div
        ref={rootRef}
        className="absolute inset-0 z-20 overflow-hidden select-none"
        style={{
          opacity: visible ? 1 : 0,
          visibility: visible || morphActive ? "visible" : "hidden",
          pointerEvents: visible ? "auto" : "none",
          transition: morphActive ? "none" : "opacity 0.65s ease-in-out",
        }}
      >
        {/* Warm espresso-bronze background with descending golden spotlight rays */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/opening/bg.jpg"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 75% 58% at 50% 6%, rgba(255,216,138,0.18) 0%, rgba(44,26,12,0.22) 52%, rgba(16,9,4,0.72) 100%)",
          }}
        />

        {/* Gently swaying volumetric top golden rays */}
        <div
          aria-hidden
          className="opening-rays pointer-events-none absolute inset-x-[-10%] top-[-10%] h-[58%]"
          style={{
            background:
              "conic-gradient(from 180deg at 50% 0%, transparent 0deg, rgba(255,214,132,0.14) 16deg, transparent 34deg, rgba(255,214,132,0.10) 48deg, transparent 66deg, transparent 360deg)",
            filter: "blur(10px)",
            mixBlendMode: "screen",
          }}
        />

        {/* Canvas2D ambient golden dust & frame-contact burst puffs */}
        <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 z-[5] h-full w-full" />

        {/* Outer double hairline antique-gold filigree border */}
        <div ref={borderRef} aria-hidden className="pointer-events-none absolute inset-0 z-[6]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/opening/border.webp"
            alt=""
            className="h-full w-full object-fill opacity-90 lg:hidden"
          />
          <div
            className="hidden lg:block absolute inset-3"
            style={{
              borderStyle: "solid",
              borderWidth: "clamp(48px, 5.2vw, 72px)",
              borderColor: "transparent",
              borderImageSource: "url('/assets/profile_frame.webp')",
              borderImageSlice: 190,
              borderImageRepeat: "stretch",
              opacity: 0.88,
              filter: "brightness(1.12)",
            }}
          />
        </div>

        {/* Main Responsive Content */}
        <div className="relative z-10 mx-auto flex h-full w-full max-w-[1320px] flex-col items-center justify-between px-5 pt-[clamp(40px,6.2dvh,60px)] pb-[max(106px,calc(env(safe-area-inset-bottom,0px)+98px))] lg:grid lg:grid-cols-[minmax(380px,46%)_1fr] lg:items-center lg:gap-10 lg:px-[6%] lg:py-10">
          {/* Left / Top: Bismillah Calligraphy + Invitation Text Card */}
          <div className="flex w-full max-w-[400px] flex-col items-center lg:max-w-[540px]">
            <div ref={bismillahRef} className="w-[70%] max-w-[270px] lg:w-[82%] lg:max-w-[390px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/opening/bismillah.webp"
                alt="Bismillahirrahmanirrahim"
                draggable={false}
                className="block w-full object-contain"
                style={{
                  filter: "drop-shadow(0 2px 16px rgba(244,200,108,0.34))",
                }}
              />
            </div>

            <div
              ref={kataRef}
              className="mt-1 sm:mt-2 lg:mt-4 w-full max-w-[340px] lg:max-w-[500px]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/opening/kata2.webp"
                alt="Dengan memohon rahmat dan ridho Allah SWT, tanpa mengurangi rasa hormat, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri dan memberikan doa restu pada acara pernikahan kami:"
                draggable={false}
                className="block w-full object-contain"
                style={{
                  filter: "drop-shadow(0 16px 34px rgba(0,0,0,0.58))",
                }}
              />
            </div>
          </div>

          {/* Right / Bottom: Celestial Orbital Backdrop + 4-Photo Layered Collage */}
          <div className="relative flex w-full flex-1 items-center justify-center lg:h-full lg:flex-none">
            <div
              ref={collageRef}
              className="relative aspect-[390/455] w-full max-w-[min(86vw,346px,45dvh)] lg:max-w-[min(46vw,540px,78dvh)]"
              style={{ perspective: "1000px" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={orbitalRef}
                src="/assets/opening/orbital.webp"
                alt=""
                aria-hidden
                draggable={false}
                className="opening-orbital pointer-events-none absolute left-1/2 top-[48%] z-0 w-[118%] max-w-none -translate-x-1/2 -translate-y-1/2 select-none object-contain"
                style={{
                  filter: "drop-shadow(0 0 18px rgba(242,198,108,0.28))",
                }}
              />

              {slots.map((photo, idx) => (
                <FramedSlot
                  key={photo.slotKey}
                  photo={photo}
                  setRef={(el) => {
                    slotRefs.current[idx] = el;
                  }}
                  setShadowRef={(el) => {
                    shadowRefs.current[idx] = el;
                  }}
                  hoverLabel={isBrideFocus ? "Isra" : "Angga"}
                  onClick={photo.slotKey === focusSlotKey ? onClickGroomFrame : undefined}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Subtle scroll/swipe prompt */}
        <button
          ref={hintRef}
          type="button"
          onClick={onScrollNext}
          aria-label="Geser untuk melihat mempelai"
          className="pointer-events-auto absolute bottom-[max(80px,calc(env(safe-area-inset-bottom,0px)+74px))] sm:bottom-[max(14px,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 whitespace-nowrap font-serif-text italic text-[12px] sm:text-[13px] tracking-[0.03em] text-[#ecd296]/86 transition hover:text-[#fff2c8] cursor-pointer"
          style={{
            opacity: 0,
            textShadow: "0 2px 10px rgba(0,0,0,0.96)",
          }}
        >
          <span>Geser untuk melihat mempelai</span>
          <span className="animate-bounce text-[12px]">↓</span>
        </button>
      </div>

      {/* Persistent fixed morph clone — mounted eagerly so scroll & click run 100% IDENTICALLY with zero rAF/React hitch */}
      <div
        ref={morphRef}
        aria-hidden
        className="pointer-events-none fixed z-[45] will-change-transform"
        style={{
          display: "none",
          visibility: "hidden",
          opacity: 0,
          isolation: "isolate",
          filter: "drop-shadow(0 0 38px rgba(244,200,110,0.52)) drop-shadow(0 28px 60px rgba(0,0,0,0.72))",
        }}
      >
        <div
          className="absolute inset-0 overflow-hidden bg-[#1a0f08]"
          style={{
            zIndex: 1,
            WebkitMaskImage: "url('/assets/opening/mask_crystal.webp')",
            maskImage: "url('/assets/opening/mask_crystal.webp')",
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={focusSlot.imageUrl}
            alt=""
            className={`h-full w-full object-cover ${OBJECT_POS_CLASS[focusSlot.objectPosition]}`}
          />
          <div
            ref={morphSheenRef}
            className="pointer-events-none absolute inset-[-20%]"
            style={{
              background:
                "linear-gradient(110deg, transparent 35%, rgba(255,244,206,0.55) 50%, transparent 65%)",
              transform: "skewX(-18deg)",
            }}
          />
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/opening/frame_crystal.webp"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          style={{ zIndex: 10 }}
        />
      </div>

      <style jsx>{`
        .opening-rays {
          transform-origin: 50% 0%;
          animation: openingRaySway 11s ease-in-out infinite;
        }
        .opening-orbital {
          animation: openingOrbitSpin 64s linear infinite;
        }
        .opening-glint::after {
          content: "";
          position: absolute;
          inset: -20%;
          background: linear-gradient(
            115deg,
            transparent 40%,
            rgba(255, 240, 198, 0.22) 50%,
            transparent 60%
          );
          transform: translateX(-120%) skewX(-16deg);
          animation: openingGlintSweep 9s ease-in-out infinite;
        }
        @keyframes openingRaySway {
          0%, 100% {
            transform: rotate(-3deg) scaleY(1);
            opacity: 0.72;
          }
          50% {
            transform: rotate(3deg) scaleY(1.06);
            opacity: 1;
          }
        }
        @keyframes openingOrbitSpin {
          from {
            transform: translate(-50%, -50%) rotate(0deg);
          }
          to {
            transform: translate(-50%, -50%) rotate(360deg);
          }
        }
        @keyframes openingGlintSweep {
          0%, 72% {
            transform: translateX(-120%) skewX(-16deg);
          }
          100% {
            transform: translateX(130%) skewX(-16deg);
          }
        }
      `}</style>
    </>
  );
});

export default OpeningSlide;
