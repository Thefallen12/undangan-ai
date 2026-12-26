"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { WEDDING, type PersonProfile } from "@/data/wedding";
import { ambientMusic } from "@/lib/audio";

type Props = {
  active: "groom" | "bride" | null;
  dateDisplay?: string;
  dateShort?: string;
  pulseProfile?: boolean;
  onOpenProfile: (person: PersonProfile) => void;
};

export default function CrystalHUD({
  active,
  dateDisplay,
  dateShort,
  pulseProfile = false,
  onOpenProfile,
}: Props) {
  const show = active !== null;
  const person = active === "bride" ? WEDDING.bride : WEDDING.groom;
  const isBride = active === "bride";
  const crystalEvent = isBride ? WEDDING.events.akadResepsi : WEDDING.events.ngunduhMantu;
  const crystalDateDisplay = crystalEvent.dateDisplay ?? dateDisplay ?? WEDDING.dateDisplay;
  const crystalDateShort = isBride ? "23 · 01 · 2027" : "30 · 01 · 2027";
  const crystalLocation = isBride ? "LHOKSEUMAWE" : "BURNI BIUS";

  const eyebrowRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLDivElement>(null);
  const parentRef = useRef<HTMLDivElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const lineTopRef = useRef<SVGPathElement>(null);
  const dotTopRef = useRef<SVGCircleElement>(null);
  const rightWrapRef = useRef<HTMLDivElement>(null);
  const lineBotRef = useRef<SVGPathElement>(null);
  const dotBotRef = useRef<SVGCircleElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  // Smooth staggered cinematic reveal whenever entering or switching between 201 (Angga) & 202 (Isra)
  useEffect(() => {
    tlRef.current?.kill();

    if (!active) {
      gsap.set([eyebrowRef.current, nameRef.current, parentRef.current, metaRef.current, rightWrapRef.current], {
        opacity: 0,
      });
      if (lineTopRef.current) gsap.set(lineTopRef.current, { strokeDashoffset: 440 });
      if (lineBotRef.current) gsap.set(lineBotRef.current, { strokeDashoffset: 440 });
      if (dotTopRef.current) gsap.set(dotTopRef.current, { opacity: 0, scale: 0.4 });
      if (dotBotRef.current) gsap.set(dotBotRef.current, { opacity: 0, scale: 0.4 });
      return;
    }

    const tl = gsap.timeline();
    tlRef.current = tl;

    // 1. Eyebrow (201 / MEMPELAI PRIA or 202 / MEMPELAI WANITA) — slow, airy, regal fade
    tl.fromTo(
      eyebrowRef.current,
      { opacity: 0, y: 14, letterSpacing: "0.42em", filter: "blur(5px)" },
      {
        opacity: 1,
        y: 0,
        letterSpacing: "0.28em",
        filter: "blur(0px)",
        duration: 1.05,
        ease: "power2.out",
      },
      0.32,
    )
      // 2. Main name (ANGGA OKTA PRATAMA / ISRA RAINI) — slow, silky blur-to-sharp museum reveal
      .fromTo(
        nameRef.current,
        { opacity: 0, y: 28, scale: 0.985, filter: "blur(12px)" },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: "blur(0px)",
          duration: 1.4,
          ease: "power2.out",
        },
        0.58,
      )
      // 3. Parents line
      .fromTo(
        parentRef.current,
        { opacity: 0, y: 16, filter: "blur(5px)" },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 1.05,
          ease: "power2.out",
        },
        1.04,
      )
      // 4. Meta line (DOC_201 — date — JAWA/ACEH)
      .fromTo(
        metaRef.current,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.9, ease: "sine.out" },
        1.32,
      );

    // 5. Hairline leader line drawing slowly & gracefully toward the 3D crystal
    if (lineTopRef.current) {
      tl.fromTo(
        lineTopRef.current,
        { strokeDashoffset: 440 },
        { strokeDashoffset: 0, duration: 1.45, ease: "power2.inOut" },
        0.86,
      );
    }
    if (dotTopRef.current) {
      tl.fromTo(
        dotTopRef.current,
        { opacity: 0, scale: 0.3, transformOrigin: "center" },
        { opacity: 1, scale: 1, duration: 0.65, ease: "sine.out" },
        2.05,
      );
    }

    // 6. Bottom-right Lihat Profil prompt + leader line — unhurried closing beat
    tl.fromTo(
      rightWrapRef.current,
      { opacity: 0, y: 20, filter: "blur(6px)" },
      { opacity: 1, y: 0, filter: "blur(0px)", duration: 1.15, ease: "power2.out" },
      1.18,
    );
    if (lineBotRef.current) {
      tl.fromTo(
        lineBotRef.current,
        { strokeDashoffset: 440 },
        { strokeDashoffset: 0, duration: 1.35, ease: "power2.inOut" },
        1.28,
      );
    }
    if (dotBotRef.current) {
      tl.fromTo(
        dotBotRef.current,
        { opacity: 0, scale: 0.3, transformOrigin: "center" },
        { opacity: 1, scale: 1, duration: 0.6, ease: "sine.out" },
        2.32,
      );
    }

    return () => {
      tl.kill();
    };
  }, [active]);

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 select-none transition-opacity duration-700"
      style={{ opacity: show ? 1 : 0, visibility: show ? "visible" : "hidden" }}
    >
      {/* Top-Left & Bottom-Left atmospheric editorial chrome */}
      <div className="hidden md:block">
        <div
          className="absolute left-[4.2%] top-[5.2%] font-serif-display text-[13px] tracking-[0.22em] text-[#e7ce96]/85 uppercase"
        >
          Undangan Pernikahan
        </div>
        <div
          className="absolute left-[4.2%] bottom-[5.8%] font-serif-text italic text-[17px] text-[#e6cfa2]/80"
        >
          {crystalDateDisplay}
        </div>
      </div>

      {/* Animated Leader Line + Label — Top Left */}
      <div className="absolute left-[6%] top-[14%] md:left-[4.8%] md:top-[20.5%] lg:left-[6.2%] md:max-w-[28%]">
        <div
          ref={eyebrowRef}
          className="font-serif-display text-[10.5px] md:text-[12px] tracking-[0.28em] text-[#e6c37d]/85 uppercase opacity-0 will-change-transform"
        >
          {person.indexLabel} / {person.roleLabel}
        </div>
        <div className="overflow-hidden py-0.5">
          <div
            ref={nameRef}
            className="mt-1 font-serif-display text-[22px] sm:text-[26px] md:text-[28px] lg:text-[32px] leading-[1.12] font-medium tracking-[0.05em] md:tracking-[0.06em] gold-text opacity-0 will-change-transform"
          >
            {person.fullName}
          </div>
        </div>
        <div
          ref={parentRef}
          className="mt-1 font-serif-text italic text-[13.5px] md:text-[15.5px] text-[#ecd8b0]/82 opacity-0 will-change-transform"
        >
          {person.childOrder} {person.fatherName}
        </div>
        <div
          ref={metaRef}
          className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[8.5px] md:text-[9px] tracking-[0.2em] md:tracking-[0.22em] text-[#e6c886]/62 uppercase opacity-0"
        >
          <span>DOC_{person.indexLabel}</span>
          <span className="h-px w-4 bg-[#e0bf7a]/35" />
          <span>{crystalDateShort}</span>
          <span className="h-px w-4 bg-[#e0bf7a]/35" />
          <span>{crystalLocation}</span>
        </div>

        {/* Hairline SVG leader line extending cleanly from text area to the crystal bevel */}
        <svg
          viewBox="0 0 360 88"
          className="mt-2 hidden w-[260px] md:block lg:w-[360px]"
          fill="none"
          aria-hidden
        >
          <path
            ref={lineTopRef}
            d="M0 4 H250 L352 80"
            stroke="#e8c77f"
            strokeOpacity="0.68"
            strokeWidth="1.15"
            style={{ strokeDasharray: 440, strokeDashoffset: 440 }}
          />
          <circle ref={dotTopRef} cx="352" cy="80" r="3.6" fill="#fff0bd" style={{ opacity: 0 }} />
          <circle
            cx="352"
            cy="80"
            r="8"
            stroke="#f0cb7e"
            strokeOpacity="0.45"
            strokeWidth="0.9"
          />
        </svg>
      </div>

      {/* Interactive Prompt — Bottom Right */}
      <div
        ref={rightWrapRef}
        className="absolute right-[7%] bottom-[16.5%] md:right-[6.5%] md:bottom-[19%] lg:right-[8%] opacity-0 will-change-transform"
      >
        <div className="flex flex-col items-end">
          <svg
            viewBox="0 0 380 76"
            className="mb-1.5 hidden w-[260px] md:block lg:w-[375px]"
            fill="none"
            aria-hidden
          >
            <path
              ref={lineBotRef}
              d="M8 8 L128 68 H380"
              stroke="#e8c77f"
              strokeOpacity="0.68"
              strokeWidth="1.15"
              style={{ strokeDasharray: 440, strokeDashoffset: 440 }}
            />
            <circle ref={dotBotRef} cx="8" cy="8" r="3.6" fill="#fff0bd" style={{ opacity: 0 }} />
            <circle cx="8" cy="8" r="8" stroke="#f0cb7e" strokeOpacity="0.45" strokeWidth="0.9" />
          </svg>
          <button
            type="button"
            onMouseEnter={() => ambientMusic.playHover()}
            onClick={() => active && onOpenProfile(person)}
            className={`${show ? "pointer-events-auto" : "pointer-events-none"} ${
              pulseProfile && active === "groom" ? "crystal-profile-pulse" : ""
            } group relative flex items-center gap-2.5 border-b border-[#e5c37a]/65 px-1 py-2 font-serif-text italic text-[19px] md:text-[24px] text-[#f5e1b8] transition-all hover:border-[#fff0bd] hover:text-[#fff6dc] cursor-pointer`}
          >
            <span>Lihat Profil</span>
            <span className="inline-block transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              ↗
            </span>
          </button>
          <div className="mt-1.5 text-[10px] md:text-[11px] font-serif-display tracking-[0.2em] text-[#e0bd74]/68 uppercase md:text-right">
            Ketuk kristal atau tombol
          </div>
        </div>
      </div>

      <style jsx>{`
        .crystal-profile-pulse {
          animation: crystalProfileShimmer 1.4s ease-in-out 2;
        }
        @keyframes crystalProfileShimmer {
          0%, 100% {
            text-shadow: 0 0 0 rgba(255, 224, 146, 0);
            border-bottom-color: rgba(229, 195, 122, 0.65);
          }
          50% {
            text-shadow: 0 0 18px rgba(255, 228, 152, 0.92), 0 0 32px rgba(235, 186, 92, 0.55);
            border-bottom-color: rgba(255, 240, 189, 1);
          }
        }
      `}</style>
    </div>
  );
}
