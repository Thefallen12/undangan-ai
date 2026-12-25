"use client";

import { useEffect, useRef, useState } from "react";
import { input } from "@/components/hero/engine";

type Props = {
  index: number; // 0 = Primary Event, 1 = Secondary Event, 2 = Wedding Rings
  invitationCode?: "201" | "202";
  visible: boolean;
};

type Ember = {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  ph: number;
  life: number;
  maxLife: number;
  twinkle: number;
};

export default function AkadStage({ index, invitationCode = "201", visible }: Props) {
  const showPavilion = invitationCode === "202" ? index === 0 : index === 1;
  const showGunungan = invitationCode === "202" ? index === 1 : index === 0;
  const [revealed, setRevealed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pavWrapRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLImageElement>(null);
  const pedRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!visible) {
      setRevealed(false);
      return;
    }

    setRevealed(false);
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => setRevealed(true));
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [visible]);

  // Smooth 3D cursor/touch parallax + breathing levitation (60fps RAF)
  useEffect(() => {
    if (!visible) return;
    let raf = 0;
    let px = 0;
    let py = 0;
    const t0 = performance.now();

    const tick = (now: number) => {
      const t = (now - t0) * 0.001;
      px += (input.x - px) * 0.06;
      py += (input.y - py) * 0.06;

      if (bgRef.current) {
        bgRef.current.style.transform = `scale(1.06) translate3d(${(-px * 10).toFixed(2)}px, ${(py * 8).toFixed(2)}px, 0)`;
      }
      if (stageRef.current) {
        const rx = py * 5.2 + Math.sin(t * 0.45) * 1.1;
        const ry = px * 7.5 + Math.cos(t * 0.38) * 1.4;
        const ty = Math.sin(t * 0.72) * 5;
        stageRef.current.style.transform = `perspective(1100px) translate3d(${(px * 8).toFixed(2)}px, ${(ty - py * 5).toFixed(2)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      }
      if (pedRef.current) {
        pedRef.current.style.transform = `translate3d(${(px * 4).toFixed(2)}px, ${(-py * 2).toFixed(2)}px, 0)`;
      }
      if (pavWrapRef.current) {
        const glow = 0.28 + 0.14 * Math.sin(t * 1.35);
        pavWrapRef.current.style.transform = `translate3d(${(px * 10).toFixed(2)}px, ${(-py * 5 + Math.sin(t * 0.9) * 3).toFixed(2)}px, 24px)`;
        pavWrapRef.current.style.filter = `drop-shadow(0 14px 28px rgba(0,0,0,0.48)) drop-shadow(0 0 ${Math.round(18 + glow * 34)}px rgba(248,208,118,${glow.toFixed(3)}))`;
      }
      if (haloRef.current) {
        const bob = Math.sin(t * 1.45) * 8;
        const wobble = Math.sin(t * 0.85) * 2.4;
        const hScale = 1 + Math.sin(t * 1.45 + 0.6) * 0.035;
        haloRef.current.style.transform = `translate3d(${(px * 16).toFixed(2)}px, ${(bob - py * 9).toFixed(2)}px, 48px) rotate(${wobble.toFixed(2)}deg) scale(${hScale.toFixed(3)})`;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  // Living golden-dust & rising ember Canvas2D particle field around pavilion & dais
  useEffect(() => {
    const c = canvasRef.current;
    const wrap = wrapRef.current;
    if (!c || !wrap || !visible) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let alive = true;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = wrap.clientWidth || window.innerWidth;
      h = wrap.clientHeight || window.innerHeight;
      c.width = Math.max(1, Math.floor(w * dpr));
      c.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const count = w < 640 ? 46 : 74;
    const spawn = (randomY = false): Ember => {
      // Concentrate embers near the center pavilion & rising from the dais
      const spread = (Math.random() - 0.5) * 0.68;
      return {
        x: w * (0.5 + spread),
        y: randomY ? Math.random() * h : h * (0.64 + Math.random() * 0.24),
        r: 0.9 + Math.random() * 2.4,
        vy: 14 + Math.random() * 34,
        vx: (Math.random() - 0.5) * 14,
        ph: Math.random() * Math.PI * 2,
        life: randomY ? Math.random() * 6 : 0,
        maxLife: 4.5 + Math.random() * 5.5,
        twinkle: 1.5 + Math.random() * 3.0,
      };
    };

    const embers: Ember[] = Array.from({ length: count }, () => spawn(true));
    let last = performance.now();

    const draw = (now: number) => {
      if (!alive) return;
      const dt = Math.min((now - last) * 0.001, 0.05);
      last = now;
      const t = now * 0.001;

      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.life += dt;
        e.y -= e.vy * dt;
        e.x += (e.vx + Math.sin(t * 1.1 + e.ph) * 18) * dt;
        // Subtle push away from active pointer
        const dx = e.x - (input.x * 0.5 + 0.5) * w;
        const dy = e.y - (-input.y * 0.5 + 0.5) * h;
        const dist = Math.hypot(dx, dy);
        if (input.active && dist < 110 && dist > 1) {
          const push = ((110 - dist) / 110) * 65 * dt;
          e.x += (dx / dist) * push;
          e.y += (dy / dist) * push;
        }

        if (e.life >= e.maxLife || e.y < -20) {
          embers[i] = spawn(false);
          continue;
        }

        const fadeIn = Math.min(1, e.life / 0.8);
        const fadeOut = Math.min(1, (e.maxLife - e.life) / 1.1);
        const pulse = 0.55 + 0.45 * Math.sin(t * e.twinkle + e.ph);
        const a = fadeIn * fadeOut * pulse * 0.85;

        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 3.8);
        g.addColorStop(0, `rgba(255, 244, 206, ${a.toFixed(3)})`);
        g.addColorStop(0.35, `rgba(244, 198, 106, ${(a * 0.58).toFixed(3)})`);
        g.addColorStop(1, "rgba(244, 198, 106, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [visible]);

  return (
    <div
      ref={wrapRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden transition-all duration-1000"
      style={{
        opacity: visible && revealed ? 1 : 0,
        transform: visible && revealed ? "scale(1)" : "scale(0.965)",
      }}
    >
      {/* Warm golden volumetric rays & floating amber embers background with subtle parallax */}
      <img
        ref={bgRef}
        src="/assets/akad/bg.jpg"
        alt=""
        className="absolute inset-0 h-full w-full object-cover will-change-transform"
        style={{ transform: "scale(1.06)" }}
      />

      {/* Animated volumetric light shafts swaying smoothly from top center */}
      <div
        className="absolute left-1/2 -top-[18%] h-[78%] w-[135%] -translate-x-1/2 mix-blend-screen opacity-55"
        style={{
          background:
            "conic-gradient(from 162deg at 50% 0%, transparent 0deg, rgba(255,224,148,0.22) 8deg, transparent 18deg, rgba(242,198,108,0.18) 28deg, transparent 40deg, rgba(255,232,168,0.24) 48deg, transparent 58deg)",
          filter: "blur(18px)",
          transformOrigin: "50% 0%",
          animation: "akadRays 11s ease-in-out infinite alternate",
        }}
      />

      {/* Subtle outer vignette for museum depth */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 72% at 50% 48%, rgba(28,18,8,0) 35%, rgba(12,7,3,0.68) 100%)",
        }}
      />

      {/* Living rising golden embers Canvas2D */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Delicate ornate corner-scroll border frame (9-slice keeps corners razor-sharp) */}
      <div
        className="absolute inset-2.5 sm:inset-4"
        style={{
          borderStyle: "solid",
          borderWidth: "clamp(36px, 4.4vw, 60px)",
          borderColor: "transparent",
          borderImageSource: "url('/assets/akad/frame.webp')",
          borderImageSlice: 168,
          borderImageRepeat: "stretch",
          opacity: 0.9,
          filter: "brightness(1.1) drop-shadow(0 0 6px rgba(235,192,108,0.22))",
        }}
      />

      {/* Centered locked-ratio 3D-tilting centerpiece + orbiting comets + floating halo */}
      <div
        className={`absolute inset-0 flex items-center justify-center transition-all duration-700 ${
          index === 2
            ? "pt-[6vh] pb-[32vh] sm:pt-[8vh] sm:pb-[19vh]"
            : "pt-[10vh] pb-[15vh] sm:pt-[9vh] sm:pb-[12vh]"
        }`}
      >
        <div
          ref={stageRef}
          className="relative aspect-[1383/1260] will-change-transform"
          style={{
            width: index === 2 ? "min(76vw, 340px, 42vh)" : "min(92vw, 400px, 50vh)",
            transformStyle: "preserve-3d",
          }}
        >
          {/* Breathing warm pedestal pool glow */}
          <div
            className="absolute left-1/2 bottom-[7%] h-[20%] w-[82%] -translate-x-1/2 rounded-full blur-2xl"
            style={{
              background:
                "radial-gradient(ellipse, rgba(250,212,126,0.52) 0%, rgba(212,158,68,0.16) 55%, transparent 80%)",
              animation: "akadPoolPulse 4.6s ease-in-out infinite",
            }}
          />

          {/* Subtle vertical golden sanctuary beam rising inside the dome arches */}
          <div
            className="absolute left-[31%] top-[24%] h-[58%] w-[38%] rounded-full blur-xl mix-blend-screen"
            style={{
              background:
                "linear-gradient(to top, rgba(255,222,138,0.42) 0%, rgba(242,192,98,0.18) 55%, rgba(242,192,98,0) 100%)",
              animation: "akadPoolPulse 5.2s ease-in-out 0.6s infinite",
            }}
          />

          {/* Stepped circular astrolabe dais */}
          <img
            ref={pedRef}
            src="/assets/akad/pedestal.webp"
            alt=""
            className="absolute left-0 top-[73.5%] w-full h-auto object-contain will-change-transform"
            style={{
              filter: "drop-shadow(0 8px 22px rgba(0,0,0,0.55)) drop-shadow(0 0 18px rgba(246,204,118,0.34))",
            }}
          />

          {/* Animated glowing elliptical comet trails orbiting the stepped dais */}
          <svg
            viewBox="0 0 600 180"
            className="pointer-events-none absolute -left-[4%] top-[71.5%] w-[108%] h-auto overflow-visible"
            style={{ filter: "drop-shadow(0 0 6px rgba(246,198,108,0.6))" }}
            fill="none"
            aria-hidden
          >
            <ellipse
              cx="300"
              cy="92"
              rx="258"
              ry="56"
              stroke="url(#akadOrbitA)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="190 900"
              style={{ animation: "akadOrbitSpin 7.5s linear infinite" }}
            />
            <ellipse
              cx="300"
              cy="92"
              rx="212"
              ry="42"
              stroke="url(#akadOrbitB)"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeDasharray="130 780"
              style={{ animation: "akadOrbitSpinRev 9.5s linear infinite" }}
            />
            <defs>
              <linearGradient id="akadOrbitA" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f5cf78" stopOpacity="0" />
                <stop offset="68%" stopColor="#f0bd60" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#ffeab0" stopOpacity="0.9" />
              </linearGradient>
              <linearGradient id="akadOrbitB" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ffe7aa" stopOpacity="0.82" />
                <stop offset="38%" stopColor="#dfa94f" stopOpacity="0.58" />
                <stop offset="100%" stopColor="#dfa94f" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>

          {/* Crossfading 3D-tilting golden filigree centerpiece sculptures */}
          <div ref={pavWrapRef} className="pointer-events-none absolute inset-0 will-change-transform">
            {/* Akad & Resepsi Dome Pavilion */}
            <div
              className="absolute inset-0 transition-all duration-700 ease-out"
              style={{
                opacity: showPavilion ? 1 : 0,
                transform: showPavilion ? "scale(1) translateY(0px)" : "scale(0.92) translateY(14px)",
              }}
            >
              <img
                src="/assets/akad/pavilion.webp"
                alt="Paviliun Akad & Resepsi"
                className="absolute left-[19.4%] top-[13%] w-[64.9%] h-auto object-contain"
              />
              <div
                className="pointer-events-none absolute left-[19.4%] top-[13%] w-[64.9%] h-[68%] overflow-hidden mix-blend-screen"
                style={{
                  WebkitMaskImage: "url('/assets/akad/pavilion.webp')",
                  maskImage: "url('/assets/akad/pavilion.webp')",
                  WebkitMaskSize: "contain",
                  maskSize: "contain",
                  WebkitMaskRepeat: "no-repeat",
                  maskRepeat: "no-repeat",
                  WebkitMaskPosition: "top center",
                  maskPosition: "top center",
                }}
              >
                <div
                  className="absolute -inset-y-6 w-[36%]"
                  style={{
                    background:
                      "linear-gradient(105deg, transparent 0%, rgba(255,244,200,0.05) 28%, rgba(255,244,204,0.75) 50%, rgba(255,244,200,0.05) 72%, transparent 100%)",
                    transform: "skewX(-18deg)",
                    animation: "akadDomeSheen 5.6s ease-in-out infinite",
                  }}
                />
              </div>
            </div>

            {/* Ngunduh Mantu / Resepsi Gunungan */}
            <div
              className="absolute inset-0 transition-all duration-700 ease-out"
              style={{
                opacity: showGunungan ? 1 : 0,
                transform: showGunungan ? "scale(1) translateY(0px)" : "scale(0.92) translateY(14px)",
              }}
            >
              <img
                src="/assets/akad/gunungan.webp"
                alt="Gunungan Ngunduh Mantu"
                className="absolute left-[21.5%] top-[11%] w-[57%] h-auto object-contain"
              />
              <div
                className="pointer-events-none absolute left-[21.5%] top-[11%] w-[57%] h-[74%] overflow-hidden mix-blend-screen"
                style={{
                  WebkitMaskImage: "url('/assets/akad/gunungan.webp')",
                  maskImage: "url('/assets/akad/gunungan.webp')",
                  WebkitMaskSize: "contain",
                  maskSize: "contain",
                  WebkitMaskRepeat: "no-repeat",
                  maskRepeat: "no-repeat",
                  WebkitMaskPosition: "top center",
                  maskPosition: "top center",
                }}
              >
                <div
                  className="absolute -inset-y-6 w-[36%]"
                  style={{
                    background:
                      "linear-gradient(105deg, transparent 0%, rgba(255,244,200,0.05) 28%, rgba(255,244,204,0.75) 50%, rgba(255,244,200,0.05) 72%, transparent 100%)",
                    transform: "skewX(-18deg)",
                    animation: "akadDomeSheen 5.6s ease-in-out infinite",
                  }}
                />
              </div>
            </div>

            {/* 03 / 03 — Intertwined Golden Wedding Rings */}
            <div
              className="absolute inset-0 transition-all duration-700 ease-out"
              style={{
                opacity: index === 2 ? 1 : 0,
                transform: index === 2 ? "scale(1) translateY(0px)" : "scale(0.92) translateY(14px)",
              }}
            >
              <img
                src="/assets/akad/rings.webp"
                alt="Cincin Pernikahan Angga & Isra"
                className="absolute left-[13%] top-[23%] w-[74%] h-auto object-contain"
              />
              <div
                className="pointer-events-none absolute left-[13%] top-[23%] w-[74%] h-[58%] overflow-hidden mix-blend-screen"
                style={{
                  WebkitMaskImage: "url('/assets/akad/rings.webp')",
                  maskImage: "url('/assets/akad/rings.webp')",
                  WebkitMaskSize: "contain",
                  maskSize: "contain",
                  WebkitMaskRepeat: "no-repeat",
                  maskRepeat: "no-repeat",
                  WebkitMaskPosition: "center",
                  maskPosition: "center",
                }}
              >
                <div
                  className="absolute -inset-y-6 w-[34%]"
                  style={{
                    background:
                      "linear-gradient(105deg, transparent 0%, rgba(255,246,214,0.06) 28%, rgba(255,250,224,0.82) 50%, rgba(255,246,214,0.06) 72%, transparent 100%)",
                    transform: "skewX(-18deg)",
                    animation: "akadDomeSheen 5.2s ease-in-out infinite",
                  }}
                />
              </div>
              {/* Sparkling diamond solitaire glint */}
              <div
                className="pointer-events-none absolute left-[28.5%] top-[29%] h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  background:
                    "radial-gradient(circle, rgba(255,255,245,0.98) 0%, rgba(255,228,156,0.68) 28%, transparent 72%)",
                  animation: "akadStarGlint 2.4s ease-in-out 0.4s infinite",
                }}
              />
            </div>
          </div>

          {/* Luminous halo ring floating independently above the dome spire */}
          <img
            ref={haloRef}
            src="/assets/akad/halo.webp"
            alt=""
            className="absolute left-[25.3%] top-[0.2%] w-[47.1%] h-auto object-contain will-change-transform"
            style={{
              filter: "drop-shadow(0 0 16px rgba(255,224,142,0.68))",
            }}
          />

          {/* Twinkling starlight glint on the upper-right rim of the floating halo */}
          <div
            className="pointer-events-none absolute left-[61.5%] top-[3.4%] h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(255,252,232,0.98) 0%, rgba(255,214,120,0.65) 32%, transparent 72%)",
              animation: "akadStarGlint 2.8s ease-in-out infinite",
            }}
          />
        </div>
      </div>

      <style>{`
        @keyframes akadRays {
          0% { transform: translateX(-50%) rotate(-5deg) scaleY(1); opacity: 0.42; }
          100% { transform: translateX(-50%) rotate(5deg) scaleY(1.08); opacity: 0.68; }
        }
        @keyframes akadPoolPulse {
          0%, 100% { transform: translateX(-50%) scale(0.95); opacity: 0.72; }
          50% { transform: translateX(-50%) scale(1.08); opacity: 1; }
        }
        @keyframes akadOrbitSpin {
          from { stroke-dashoffset: 1090; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes akadOrbitSpinRev {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: 910; }
        }
        @keyframes akadDomeSheen {
          0% { left: -55%; opacity: 0; }
          14% { opacity: 1; }
          48% { left: 125%; opacity: 1; }
          52%, 100% { left: 125%; opacity: 0; }
        }
        @keyframes akadStarGlint {
          0%, 100% { transform: translate(-50%, -50%) scale(0.65); opacity: 0.45; }
          50% { transform: translate(-50%, -50%) scale(1.55); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
