"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { WEDDING } from "@/data/wedding";
import { ambientMusic } from "@/lib/audio";

type Props = {
  visible: boolean;
  targetDateIso?: string;
  onScrollNext: () => void;
};

function calcRemaining(targetIso: string) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return { d, h, m, s };
}

export default function GatewayHUD({ visible, targetDateIso, onScrollNext }: Props) {
  const [time, setTime] = useState({ d: 0, h: 0, m: 0, s: 0 });
  const target = targetDateIso ?? WEDDING.targetDateIso;

  const rootRef = useRef<HTMLDivElement>(null);
  const mandalaDesktopRef = useRef<HTMLImageElement>(null);
  const mandalaMobileRef = useRef<HTMLImageElement>(null);
  const arabicRef = useRef<HTMLDivElement>(null);
  const translationRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null]);
  const nextBtnRef = useRef<HTMLButtonElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    setTime(calcRemaining(target));
    const id = window.setInterval(() => setTime(calcRemaining(target)), 1000);
    return () => window.clearInterval(id);
  }, [target]);

  // Graceful staggered one-by-one entrance: Mandala -> Arabic -> Translation -> 4 Countdown Cards -> Next Button
  useEffect(() => {
    tlRef.current?.kill();

    const cards = cardRefs.current.filter((el): el is HTMLDivElement => Boolean(el));
    if (!visible) {
      gsap.set([arabicRef.current, translationRef.current, nextBtnRef.current, ...cards], {
        opacity: 0,
      });
      if (mandalaDesktopRef.current) gsap.set(mandalaDesktopRef.current, { opacity: 0, scale: 0.92 });
      if (mandalaMobileRef.current) gsap.set(mandalaMobileRef.current, { opacity: 0, scale: 0.92 });
      return;
    }

    const tl = gsap.timeline();
    tlRef.current = tl;

    // 1. Subtle breathing mandala backdrop enters first
    if (mandalaDesktopRef.current) {
      tl.fromTo(
        mandalaDesktopRef.current,
        { opacity: 0, scale: 0.92 },
        { opacity: 0.42, scale: 1, duration: 1.5, ease: "power2.out" },
        0.05,
      );
    }
    if (mandalaMobileRef.current) {
      tl.fromTo(
        mandalaMobileRef.current,
        { opacity: 0, scale: 0.92 },
        { opacity: 0.5, scale: 1, duration: 1.5, ease: "power2.out" },
        0.05,
      );
    }

    // 2. Arabic calligraphy + top crest
    tl.fromTo(
      arabicRef.current,
      { opacity: 0, y: -18, scale: 0.98, filter: "blur(10px)" },
      { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 1.25, ease: "power2.out" },
      0.28,
    )
      // 3. Indonesian translation + (QS. AR-RUM: 21)
      .fromTo(
        translationRef.current,
        { opacity: 0, y: 18, scale: 0.985, filter: "blur(8px)" },
        { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 1.2, ease: "power2.out" },
        0.72,
      );

    // 4. Countdown plaques glide in sequentially ONE BY ONE (Hari -> Jam -> Menit -> Detik)
    cards.forEach((card, idx) => {
      tl.fromTo(
        card,
        { opacity: 0, y: 26, scale: 0.92, filter: "blur(6px)" },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: "blur(0px)",
          duration: 0.95,
          ease: "power3.out",
        },
        1.14 + idx * 0.18,
      );
    });

    // 5. Next chapter cue arrives gently last
    tl.fromTo(
      nextBtnRef.current,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.85, ease: "sine.out" },
      1.95,
    );

    return () => {
      tl.kill();
    };
  }, [visible]);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden px-4 text-center transition-opacity duration-700"
      style={{
        opacity: visible ? 1 : 0,
        visibility: visible ? "visible" : "hidden",
      }}
    >
      {/* Pure full-screen Ar Rum golden mist background (dedicated 9:16 mobile + 16:9 desktop!) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/arrum/bg.jpg"
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden h-full w-full object-cover sm:block"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/arrum/bg_mobile.jpg"
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full object-cover sm:hidden"
      />

      {/* Full-height golden Mandala astrolabe */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={mandalaDesktopRef}
        src="/assets/arrum/mandala.webp"
        alt=""
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 hidden h-[108%] w-auto max-w-none opacity-0 sm:block"
        style={{
          transform: "translate(-50%, -50%)",
          animation: "mandalaDrift 110s linear infinite",
          filter: "drop-shadow(0 0 18px rgba(242,202,118,0.22))",
        }}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={mandalaMobileRef}
        src="/assets/arrum/mandala_mobile.webp"
        alt=""
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[43%] w-[94%] max-w-[440px] h-auto opacity-0 sm:hidden"
        style={{
          transform: "translate(-50%, -50%)",
          animation: "mandalaDrift 110s linear infinite",
          filter: "drop-shadow(0 0 18px rgba(242,202,118,0.28))",
        }}
      />

      {/* Seamless feathered dark radial shadow cushion behind text */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 36% at 50% 41%, rgba(12,7,3,0.74) 0%, rgba(14,8,3,0.46) 50%, rgba(14,8,3,0) 84%)",
        }}
      />

      {/* Foreground QS. Ar-Rum: 21 layout */}
      <div className="relative z-10 flex h-full w-full max-w-[980px] flex-col items-center justify-between pt-[11vh] pb-[13vh] sm:pt-[12vh] sm:pb-[10.5vh]">
        <div className="relative flex w-full flex-col items-center">
          {/* Localized soft shadow behind Arabic + translation lines */}
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[135%] w-[96%] max-w-[880px] -translate-x-1/2 -translate-y-1/2"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(10,6,2,0.72) 0%, rgba(10,6,2,0.40) 52%, rgba(10,6,2,0) 78%)",
            }}
          />

          {/* Step 2: Ornate floral crest + Arabic calligraphy */}
          <div ref={arabicRef} className="flex w-full justify-center opacity-0 will-change-transform">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/arrum/arabic.webp"
              alt={WEDDING.verse.arabic}
              className="hidden w-[92%] max-w-[820px] object-contain sm:block"
              style={{
                filter:
                  "drop-shadow(0 2px 6px rgba(6,3,1,0.98)) drop-shadow(0 4px 18px rgba(6,3,1,0.92)) drop-shadow(0 0 28px rgba(6,3,1,0.78))",
              }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/arrum/arabic_mobile.webp"
              alt={WEDDING.verse.arabic}
              className="w-[88%] max-w-[390px] object-contain sm:hidden"
              style={{
                filter:
                  "drop-shadow(0 2px 6px rgba(6,3,1,0.98)) drop-shadow(0 4px 18px rgba(6,3,1,0.92)) drop-shadow(0 0 28px rgba(6,3,1,0.78))",
              }}
            />
          </div>

          {/* Step 3: Indonesian translation + (QS. AR-RUM: 21) + flourishes */}
          <div ref={translationRef} className="flex w-full justify-center opacity-0 will-change-transform">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/arrum/translation.webp"
              alt={`${WEDDING.verse.translation} (${WEDDING.verse.source})`}
              className="mt-3 hidden w-[84%] max-w-[660px] object-contain sm:block"
              style={{
                filter:
                  "drop-shadow(0 2px 6px rgba(6,3,1,0.98)) drop-shadow(0 4px 16px rgba(6,3,1,0.92)) drop-shadow(0 0 24px rgba(6,3,1,0.75))",
              }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/arrum/translation_mobile.webp"
              alt={`${WEDDING.verse.translation} (${WEDDING.verse.source})`}
              className="mt-4 w-[86%] max-w-[370px] object-contain sm:hidden"
              style={{
                filter:
                  "drop-shadow(0 2px 6px rgba(6,3,1,0.98)) drop-shadow(0 4px 16px rgba(6,3,1,0.92)) drop-shadow(0 0 24px rgba(6,3,1,0.75))",
              }}
            />
          </div>
        </div>

        <div className="flex w-full flex-col items-center">
          {/* Step 4: Live Countdown Timer — 4 plaques arrive sequentially one by one */}
          <div className="grid w-full max-w-[740px] grid-cols-4 gap-2.5 sm:gap-5 px-2">
            {[
              { v: pad(time.d), l: "Hari" },
              { v: pad(time.h), l: "Jam" },
              { v: pad(time.m), l: "Menit" },
              { v: pad(time.s), l: "Detik" },
            ].map((u, idx) => (
              <div
                key={u.l}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                className="relative flex aspect-[385/302] flex-col items-center justify-center rounded-xl bg-gradient-to-b from-[#493725]/72 via-[#332416]/76 to-[#21160d]/82 shadow-[0_14px_32px_rgba(0,0,0,0.52)] opacity-0 will-change-transform"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/arrum/card_blank.webp"
                  alt=""
                  aria-hidden
                  className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                />
                <div
                  className="relative z-10 font-serif-display text-[24px] sm:text-[36px] md:text-[42px] font-medium text-[#f2dfb0] tabular-nums leading-none"
                  style={{ textShadow: "0 2px 10px rgba(0,0,0,0.65)" }}
                >
                  {u.v}
                </div>
                <div
                  className="relative z-10 mt-1.5 sm:mt-2 font-serif-display text-[8px] sm:text-[10px] tracking-[0.24em] text-[#e7cf98]/85 uppercase"
                  style={{ textShadow: "0 1px 6px rgba(0,0,0,0.85)" }}
                >
                  {u.l}
                </div>
              </div>
            ))}
          </div>

          <button
            ref={nextBtnRef}
            type="button"
            onMouseEnter={() => ambientMusic.playHover()}
            onClick={onScrollNext}
            className={`${visible ? "pointer-events-auto" : "pointer-events-none"} mt-4 sm:mt-5 inline-flex items-center gap-2 px-4 py-2 font-serif-text italic text-[15px] sm:text-[16px] text-[#f2dca6]/92 opacity-0 transition hover:text-[#fff6dc] cursor-pointer`}
            style={{ textShadow: "0 2px 12px rgba(8,4,2,0.9)" }}
          >
            <span>Melangkah ke Rangkaian Acara</span>
            <span className="animate-pulse">↓</span>
          </button>
        </div>
      </div>

      <style>{`
        @keyframes mandalaDrift {
          from { transform: translate(-50%, -50%) rotate(0deg); }
          to { transform: translate(-50%, -50%) rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
