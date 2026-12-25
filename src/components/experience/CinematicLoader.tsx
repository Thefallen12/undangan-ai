"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  progress: number; // 0..1 actual asset loading progress
  ready: boolean; // WebGL hero rendered first frame
  dateShort?: string;
  invitationCode?: "201" | "202";
  onComplete: () => void;
};

type Ember = {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  a: number;
};

export default function CinematicLoader({ progress, ready, dateShort = "30 · 01 · 2027", invitationCode = "201", onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(false);
  const progRef = useRef(0);
  const readyRef = useRef(false);
  const exitAtRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [displayPct, setDisplayPct] = useState(0);
  const [exiting, setExiting] = useState(false);

  progRef.current = progress;
  readyRef.current = ready;

  // Lightweight 60 FPS Canvas2D rising golden embers + synchronized progress/exit gate
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const mobile = window.innerWidth < 768;
    const count = mobile ? 45 : 85;
    const embers: Ember[] = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.9 + Math.random() * 2.4,
      vy: 14 + Math.random() * 34,
      vx: (Math.random() - 0.5) * 14,
      phase: Math.random() * Math.PI * 2,
      a: 0.25 + Math.random() * 0.65,
    }));

    const t0 = performance.now();
    let cur = 0;
    let lastShown = -1;

    const tick = (now: number) => {
      const elapsed = (now - t0) / 1000;
      const W = window.innerWidth;
      const H = window.innerHeight;

      // Sync smoothly with real asset progress (minimum ~2.1s showcase so the celestial loader feels intentional)
      const timeGate = Math.min(1, elapsed / 2.1);
      const target = readyRef.current ? timeGate : Math.min(0.95, progRef.current * 0.95) * timeGate;
      cur += (target - cur) * 0.085;
      if (readyRef.current && elapsed >= 2.1 && cur > 0.985) cur = 1;

      const pct = Math.round(cur * 100);
      if (pct !== lastShown) {
        lastShown = pct;
        setDisplayPct(pct);
      }

      if (cur >= 1 && exitAtRef.current === null) {
        exitAtRef.current = elapsed;
      }
      // Pause ~0.48s at LOADING 100% with glowing pulse, then gold flare + smooth fade-out
      if (exitAtRef.current !== null && !doneRef.current) {
        const sinceDone = elapsed - exitAtRef.current;
        if (sinceDone > 0.45 && !exiting) setExiting(true);
        if (sinceDone > 1.45) {
          doneRef.current = true;
          onCompleteRef.current();
          return;
        }
      }

      // Draw soft rising golden embers & sparkles
      ctx.clearRect(0, 0, W, H);
      for (const e of embers) {
        e.y -= e.vy * 0.016;
        e.x += (e.vx + Math.sin(elapsed * 0.9 + e.phase) * 12) * 0.016;
        if (e.y < -12) {
          e.y = H + 12;
          e.x = Math.random() * W;
        }
        if (e.x < -12) e.x = W + 12;
        if (e.x > W + 12) e.x = -12;

        const tw = 0.55 + 0.45 * Math.sin(elapsed * 2.4 + e.phase);
        const alpha = e.a * tw;
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 2.2);
        g.addColorStop(0, `rgba(255, 236, 178, ${alpha.toFixed(3)})`);
        g.addColorStop(0.5, `rgba(232, 184, 96, ${(alpha * 0.45).toFixed(3)})`);
        g.addColorStop(1, "rgba(232, 184, 96, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ringCirc = 2 * Math.PI * 46; // SVG progress ring circumference
  const ringOffset = ringCirc * (1 - displayPct / 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#120904] select-none transition-opacity duration-[950ms] ease-out"
      style={{
        opacity: exiting ? 0 : 1,
        pointerEvents: exiting ? "none" : "auto",
      }}
      aria-label="Memuat undangan Angga dan Isra"
    >
      {/* Background: dark warm amber-bronze with volumetric top light rays */}
      <img
        src="/assets/loader/bg.jpg"
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      {/* Gentle breathing volumetric light-ray shimmer from top (wiggle glow) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 55% 42% at 50% 0%, rgba(255,216,136,0.22) 0%, rgba(196,136,56,0.08) 46%, rgba(0,0,0,0) 78%)",
          animation: "rayPulse 4.6s ease-in-out infinite",
        }}
      />

      {/* Rising golden embers & sparkles canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" />

      {/* Centered Celestial Astrolabe Assembly (locked orthographic square) */}
      <div
        className="relative flex items-center justify-center transition-transform duration-1000 ease-out"
        style={{
          width: "min(88vw, 76vh, 660px)",
          height: "min(88vw, 76vh, 660px)",
          transform: exiting ? "scale(1.08)" : "scale(1)",
        }}
      >
        {/* Layer 1: Outermost Celestial Star Mandala — slow steady clockwise (24s = 2.5 RPM) */}
        <img
          src="/assets/loader/outer_star.webp"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          style={{
            animation: "spinCW 24s linear infinite",
            filter: "drop-shadow(0 0 12px rgba(242,196,108,0.28))",
          }}
        />

        {/* Layer 2: Inner Concentric Orbit Rings — subtle counter-clockwise (18s) */}
        <img
          src="/assets/loader/inner_orbit.webp"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          style={{
            animation: "spinCCW 18s linear infinite",
          }}
        />

        {/* Layer 3: Dynamic SVG golden progress fill ring (0% → 100%) */}
        <svg
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-[21.5%] h-[57%] w-[57%] -rotate-90"
          aria-hidden
        >
          <defs>
            <linearGradient id="goldArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff0bd" />
              <stop offset="50%" stopColor="#e6ba63" />
              <stop offset="100%" stopColor="#b98735" />
            </linearGradient>
          </defs>
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="rgba(220,176,96,0.16)"
            strokeWidth="0.6"
          />
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="url(#goldArcGrad)"
            strokeWidth="1.05"
            strokeLinecap="round"
            strokeDasharray={ringCirc}
            strokeDashoffset={ringOffset}
            style={{
              filter: "drop-shadow(0 0 3px rgba(255,220,130,0.85))",
              transition: "stroke-dashoffset 0.12s linear",
            }}
          />
        </svg>

        {/* Layer 4: Luminous Glowing Loading Arc — fluid clockwise spin (3.4s) + additive glow */}
        <img
          src="/assets/loader/loading_arc.webp"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-contain mix-blend-screen"
          style={{
            animation: "spinCW 3.4s linear infinite, arcPulse 2.8s ease-in-out infinite",
          }}
        />

        {/* Layer 5: Sharp Centered Monogram (THE WEDDING OF / A & I / 30 · 01 · 2027 / divider) */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ animation: "monoBreath 4.2s ease-in-out infinite" }}
        >
          <img
            src={invitationCode === "202" ? "/assets/loader/monogram_202.webp" : "/assets/loader/monogram.webp"}
            alt={`The Wedding of Angga & Isra — ${dateShort}`}
            className="h-full w-full object-contain"
            style={{
              objectPosition: "center",
              filter: "drop-shadow(0 2px 14px rgba(10,5,2,0.85)) drop-shadow(0 0 12px rgba(246,208,124,0.25))",
            }}
          />
          {/* Periodic subtle diagonal optical glint sweeping over A & I */}
          <div
            aria-hidden
            className="absolute inset-[28%] overflow-hidden rounded-full"
          >
            <div
              className="absolute -inset-y-8 w-16 bg-gradient-to-r from-transparent via-[#fff2c6]/30 to-transparent"
              style={{
                transform: "skewX(-22deg)",
                animation: "glintSweep 4.8s ease-in-out infinite",
              }}
            />
          </div>
        </div>

        {/* Dynamic Live Percentage Readout (positioned cleanly inside dark center circle above arc!) */}
        <div
          className="pointer-events-none absolute left-1/2 top-[63.2%] -translate-x-1/2 text-center"
          style={{ animation: "pctPulse 2.4s ease-in-out infinite" }}
        >
          <div
            className="font-serif-display text-[9px] sm:text-[10px] tracking-[0.28em] text-[#ecd296]/92 uppercase"
            style={{ textShadow: "0 1px 8px rgba(10,5,2,0.95), 0 0 10px rgba(248,212,126,0.45)" }}
          >
            Loading
          </div>
          <div
            className="font-serif-display text-[14px] sm:text-[16px] font-medium tracking-[0.14em] gold-text tabular-nums leading-tight"
            style={{ filter: "drop-shadow(0 2px 6px rgba(10,5,2,0.95)) drop-shadow(0 0 8px rgba(248,212,126,0.55))" }}
          >
            {displayPct}%
          </div>
        </div>
      </div>

      {/* Transition Gold Flare Flash on completion (100% -> Hero!) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-700 ease-out"
        style={{
          opacity: exiting ? 0.55 : 0,
          background:
            "radial-gradient(circle at 50% 50%, rgba(255,236,184,0.92) 0%, rgba(218,170,84,0.45) 38%, rgba(20,10,4,0) 75%)",
        }}
      />

      <style>{`
        @keyframes spinCW { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes spinCCW { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
        @keyframes rayPulse { 0%, 100% { opacity: 0.72; } 50% { opacity: 1; } }
        @keyframes arcPulse { 0%, 100% { opacity: 0.88; filter: brightness(1); } 50% { opacity: 1; filter: brightness(1.18); } }
        @keyframes monoBreath { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.018); } }
        @keyframes pctPulse { 0%, 100% { opacity: 0.84; } 50% { opacity: 1; } }
        @keyframes glintSweep {
          0%, 62% { left: -40%; opacity: 0; }
          68% { opacity: 1; }
          84% { left: 130%; opacity: 0; }
          100% { left: 130%; opacity: 0; }
        }
      `}</style>
    </div>
  );
}
