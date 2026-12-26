"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { WEDDING, type OpeningPhotoConfig } from "@/data/wedding";
import { ambientMusic } from "@/lib/audio";

type Props = {
  visible: boolean;
  photos?: OpeningPhotoConfig[];
  onScrollNext: () => void;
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
};

const CRYSTAL_CLIP = "polygon(50% 1.5%, 99% 21%, 99% 79%, 50% 98.5%, 1% 79%, 1% 21%)";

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
    par: number;
    burstOrigin: [number, number];
  }
> = {
  slot1: {
    // Largest ornate arched frame — top-center
    style: { left: "26.5%", top: "0%", width: "49%", aspectRatio: "790 / 1200" },
    z: 10,
    enterTilt: { x: 11, y: -3, z: -2.5, dx: 0, dy: -36 },
    par: 6,
    burstOrigin: [0.5, 0.29],
  },
  slot2: {
    // Faceted octagonal crystal frame — mid-left
    style: { left: "2%", top: "24.5%", width: "33%", aspectRatio: "619 / 1000" },
    z: 20,
    enterTilt: { x: 12, y: 7, z: -5.5, dx: -26, dy: -24 },
    par: 12,
    burstOrigin: [0.185, 0.45],
  },
  slot3: {
    // Ornate carved rectangular museum frame — bottom-right
    style: { left: "46%", top: "42%", width: "51.5%", aspectRatio: "900 / 1185" },
    z: 25,
    enterTilt: { x: 10, y: -6, z: 3.5, dx: 24, dy: -28 },
    par: 10,
    burstOrigin: [0.715, 0.72],
  },
  slot4: {
    // Smaller faceted octagonal crystal frame — bottom-left
    style: { left: "16%", top: "62.5%", width: "26.5%", aspectRatio: "619 / 1000" },
    z: 30,
    enterTilt: { x: 13, y: 5, z: -4, dx: -18, dy: -26 },
    par: 14,
    burstOrigin: [0.29, 0.80],
  },
};

function FramedSlot({
  photo,
  setRef,
  setShadowRef,
}: {
  photo: OpeningPhotoConfig;
  setRef: (el: HTMLDivElement | null) => void;
  setShadowRef: (el: HTMLDivElement | null) => void;
}) {
  const layout = SLOT_LAYOUT[photo.slotKey];
  const posClass = OBJECT_POS_CLASS[photo.objectPosition] ?? "object-top";

  return (
    <div
      ref={setRef}
      data-par={layout.par}
      className="opening-slot absolute will-change-transform"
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
        className="pointer-events-none absolute -z-10"
        style={{
          inset: photo.shape === "arch" ? "12% 8.5% 5% 8.5%" : "6% 8%",
          borderRadius: photo.shape === "arch" ? "50% 50% 0 0 / 40% 40% 0 0" : "4px",
          clipPath: photo.shape === "crystal" ? CRYSTAL_CLIP : undefined,
          boxShadow: "0 34px 58px rgba(0,0,0,0.82), 0 0 26px rgba(224,180,96,0.16)",
          background: "rgba(0,0,0,0.45)",
          filter: "blur(18px)",
          opacity: 0.72,
          transform: "translate3d(0, 22px, 0) scale(1.06)",
        }}
      />

      {/* Clipped photo window aligned pixel-perfectly behind the transparent frame */}
      <div
        className="absolute overflow-hidden bg-[#1a0f08]"
        style={
          photo.shape === "arch"
            ? {
                zIndex: 1,
                top: "12.0%",
                bottom: "5.0%",
                left: "8.4%",
                right: "8.4%",
                borderRadius: "50% 50% 0 0 / 40% 40% 0 0",
              }
            : photo.shape === "crystal"
              ? {
                  zIndex: 1,
                  top: "6%",
                  bottom: "6%",
                  left: "8.2%",
                  right: "8.2%",
                  clipPath: CRYSTAL_CLIP,
                }
              : {
                  zIndex: 1,
                  top: "6.4%",
                  bottom: "6.4%",
                  left: "8.2%",
                  right: "8.4%",
                }
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.imageUrl}
          alt={photo.label}
          className={`h-full w-full object-cover ${posClass} transition-transform duration-700`}
          draggable={false}
        />
        {/* Subtle warm antique gallery glaze & gentle light sheen */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(135deg, rgba(255,232,175,0.10) 0%, rgba(255,232,175,0) 42%, rgba(20,10,4,0.22) 100%)",
          }}
        />
      </div>

      {/* Independent transparent ornate frame overlay */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={
          photo.shape === "arch"
            ? "/assets/opening/frame_arch.webp"
            : photo.shape === "crystal"
              ? "/assets/opening/frame_crystal.webp"
              : "/assets/opening/frame_rect.webp"
        }
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute inset-0 block h-full w-full select-none object-contain"
        style={{
          zIndex: 10,
          filter:
            photo.shape === "crystal"
              ? "drop-shadow(0 0 12px rgba(244,200,110,0.28))"
              : "drop-shadow(0 4px 10px rgba(0,0,0,0.45))",
        }}
      />

      {/* Subtle sliding specular glint across frame edges */}
      <div
        aria-hidden
        className="opening-glint pointer-events-none absolute inset-0 z-20 overflow-hidden"
        style={{
          borderRadius: photo.shape === "arch" ? "50% 50% 0 0 / 38% 38% 0 0" : "4px",
          clipPath: photo.shape === "crystal" ? CRYSTAL_CLIP : undefined,
        }}
      />
    </div>
  );
}

export default function OpeningSlide({ visible, photos, onScrollNext }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const collageRef = useRef<HTMLDivElement>(null);
  const bismillahRef = useRef<HTMLDivElement>(null);
  const kataRef = useRef<HTMLDivElement>(null);
  const orbitalRef = useRef<HTMLImageElement>(null);
  const borderRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLButtonElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null]);
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null]);
  const hasPlayedRef = useRef(false);
  const dustRef = useRef<DustMote[]>([]);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const slots = photos && photos.length === 4 ? photos : WEDDING.openingPhotos;

  // Ambient floating dust motes + burst puff emitter on Canvas2D (runs only when visible)
  useEffect(() => {
    if (!visible) return;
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

    // Seed gentle ambient floating golden dust motes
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
  }, [visible]);

  // Subtle cursor parallax (desktop) so the 4 layered frames shift with museum depth
  useEffect(() => {
    if (!visible) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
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
    if (!visible) return;
    const canvas = canvasRef.current;

    const emitBurst = (normX: number, normY: number) => {
      const box = collageRef.current;
      if (!box || !canvas) return;
      const cRect = canvas.getBoundingClientRect();
      const bRect = box.getBoundingClientRect();
      const cx = bRect.left - cRect.left + bRect.width * normX;
      const cy = bRect.top - cRect.top + bRect.height * normY;
      for (let i = 0; i < 24; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.6 + Math.random() * 2.1;
        dustRef.current.push({
          x: cx + (Math.random() - 0.5) * 44,
          y: cy + (Math.random() - 0.5) * 32,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.25,
          r: 1.1 + Math.random() * 2.1,
          alpha: 0.5 + Math.random() * 0.45,
          life: 0,
          maxLife: 42 + Math.floor(Math.random() * 34),
          burst: true,
        });
      }
    };

    tlRef.current?.kill();

    // Revisiting after initial placement: smooth quick settle without jarring reset
    if (hasPlayedRef.current) {
      gsap.set([borderRef.current, orbitalRef.current, bismillahRef.current, kataRef.current, hintRef.current], {
        opacity: 1,
        y: 0,
      });
      slotRefs.current.forEach((el) => {
        if (el) gsap.set(el, { opacity: 1, scale: 1, rotateX: 0, rotateY: 0, rotateZ: 0, y: 0, x: 0 });
      });
      return;
    }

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

      // Held lifted above the wall with 3D perspective tilt & distant soft shadow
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

      // Weighted deceleration landing onto the wall
      tl.to(
        el,
        {
          opacity: 1,
          duration: 0.32,
          ease: "power2.out",
        },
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
        // Micro pendulum rest as frame touches the wall
        .to(
          el,
          {
            scale: 1,
            rotateZ: 0,
            duration: 0.36,
            ease: "sine.out",
          },
          startAt + 0.76,
        );

      // Shadow tightens, darkens & sharpens precisely at wall contact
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
      tlRef.current?.kill();
    };
  }, [visible, slots]);

  return (
    <div
      ref={rootRef}
      className="absolute inset-0 z-20 overflow-hidden select-none transition-opacity duration-700"
      style={{
        opacity: visible ? 1 : 0,
        visibility: visible ? "visible" : "hidden",
        pointerEvents: visible ? "auto" : "none",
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

      {/* Outer double hairline antique-gold filigree border (full-bleed Garis Samping on mobile, crisp double frame + corners on desktop) */}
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

      {/* Main Responsive Content: vertical 9:16 stack on mobile matching reference, 2-column balanced gallery on desktop */}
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
            {/* Slow rotating golden celestial orbital rings & floating crystal shards BEHIND photos */}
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

            {/* 4 Independent Framed Photo Slots */}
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
              />
            ))}
          </div>
        </div>
      </div>

      {/* Subtle scroll/swipe prompt cleanly above mobile chapter dock, centered at bottom on desktop */}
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
    </div>
  );
}
