"use client";

import { useEffect, useRef, useState } from "react";
import { WEDDING, type EventDetail } from "@/data/wedding";
import { ambientMusic } from "@/lib/audio";
import { expState } from "../state";
import AkadStage from "./AkadStage";

export type SlideAction =
  | { type: "event"; event: EventDetail }
  | { type: "gallery" }
  | { type: "rsvp" }
  | { type: "gift" };

type Props = {
  visible: boolean;
  index: number; // 0, 1, 2
  invitationCode?: "201" | "202";
  invitationDate?: { display: string; short: string };
  dbEvents?: EventDetail[];
  onSelect: (idx: number) => void;
  onAction: (action: SlideAction) => void;
  onReturnTop?: () => void;
};

const CHAPTERS = [
  {
    num: "01 / 03",
    title: WEDDING.events.akadResepsi.title,
    subtitle: WEDDING.events.akadResepsi.subtitle,
    date: WEDDING.events.akadResepsi.dateDisplay,
  },
  {
    num: "02 / 03",
    title: WEDDING.events.ngunduhMantu.title,
    subtitle: WEDDING.events.ngunduhMantu.subtitle,
    date: WEDDING.events.ngunduhMantu.dateDisplay,
  },
  {
    num: "03 / 03",
    title: "GALERI, RSVP & DOA",
    subtitle: "Kenangan & Konfirmasi Kehadiran",
    date: WEDDING.dateShort,
  },
];

const AkadDivider = () => (
  <svg viewBox="0 0 220 20" className="mx-auto mt-1 h-4 w-44 sm:w-52 opacity-90" fill="none" aria-hidden>
    <path d="M4 10 H70" stroke="#e4c278" strokeWidth="1" opacity="0.72" />
    <path d="M150 10 H216" stroke="#e4c278" strokeWidth="1" opacity="0.72" />
    <path
      d="M72 10 C80 10 83 3 91 5 C96 7 95 13 89 12 C86 11 87 8 90 8 C95 8 100 13 105 13 C107 13 109 10 110 8 C111 10 113 13 115 13 C120 13 125 8 130 8 C133 8 134 11 131 12 C125 13 124 7 129 5 C137 3 140 10 148 10"
      stroke="#edd08e"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path d="M110 2 L113.5 10 L110 18 L106.5 10 Z" fill="#f2d692" />
  </svg>
);

export default function CarouselHUD({
  visible,
  index,
  invitationCode = "201",
  invitationDate,
  dbEvents,
  onSelect,
  onAction,
  onReturnTop,
}: Props) {
  const dragRef = useRef<{ x: number; lastX: number; moved: boolean } | null>(null);
  const [revealed, setRevealed] = useState(false);

  // Order events per sender:
  // 201 (default / Angga): Slide 01 = Ngunduh Mantu / Resepsi (Burni Bius), Slide 02 = Akad & Resepsi (Lhokseumawe)
  // 202 (Isra):            Slide 01 = Akad & Resepsi (Lhokseumawe), Slide 02 = Ngunduh Mantu / Resepsi (Burni Bius)
  const rawPrimary: EventDetail =
    dbEvents?.[0] ??
    (invitationCode === "202" ? WEDDING.events.akadResepsi : WEDDING.events.ngunduhMantu);
  const rawSecondary: EventDetail =
    dbEvents?.[1] ??
    (invitationCode === "202" ? WEDDING.events.ngunduhMantu : WEDDING.events.akadResepsi);
  const primaryEvent: EventDetail = { ...rawPrimary, indexLabel: "01 / 03" };
  const secondaryEvent: EventDetail = { ...rawSecondary, indexLabel: "02 / 03" };

  const cur = (() => {
    if (index === 0) {
      return {
        num: "01 / 03",
        title: primaryEvent.title,
        subtitle: primaryEvent.subtitle,
        date: primaryEvent.dateDisplay,
        address: `${primaryEvent.address}, ${primaryEvent.city}`,
      };
    }
    if (index === 1) {
      return {
        num: "02 / 03",
        title: secondaryEvent.title,
        subtitle: secondaryEvent.subtitle,
        date: secondaryEvent.dateDisplay,
        address: `${secondaryEvent.address}, ${secondaryEvent.city}`,
      };
    }
    return {
      num: "03 / 03",
      title: "GALERI, RSVP & DOA",
      subtitle: "Kenangan & Konfirmasi Kehadiran",
      date: invitationDate?.short ?? WEDDING.dateShort,
      address: null,
    };
  })();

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

  const onPointerDown = (e: React.PointerEvent) => {
    dragRef.current = { x: e.clientX, lastX: e.clientX, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    if (Math.abs(e.clientX - dragRef.current.x) > 12) dragRef.current.moved = true;
    // Spin the 3D particle sculpture smoothly with drag inertia
    expState.carouselSpinVel += dx * 0.015;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const totalDx = e.clientX - dragRef.current.x;
    dragRef.current = null;
    if (Math.abs(totalDx) > 85) {
      onSelect((index + (totalDx < 0 ? 1 : 2)) % 3);
    }
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between overflow-hidden transition-all duration-1000"
      style={{
        opacity: visible && revealed ? 1 : 0,
        visibility: visible ? "visible" : "hidden",
        transform: visible && revealed ? "scale(1)" : "scale(0.985)",
      }}
    >
      {/* Unified animated golden filigree stage across ALL 3 chapters (matches sender 201/202 event order) */}
      <AkadStage index={index} invitationCode={invitationCode} visible={visible} />

      {/* Interactive swipe / spin capture surface covering the middle sculpture zone */}
      {visible && (
        <div
          className="pointer-events-auto absolute inset-x-[12%] top-[20%] bottom-[28%] cursor-grab active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-label="Geser untuk memutar atau berpindah bab"
        />
      )}

      {/* Top Chapter Tabs */}
      <div
        className="relative z-10 flex flex-col items-center pt-9 sm:pt-8 md:pt-9 px-6 transition-all duration-700 delay-150"
        style={{
          opacity: revealed ? 1 : 0,
          transform: revealed ? "translateY(0)" : "translateY(-14px)",
        }}
      >
        <div className="flex items-center gap-5 md:gap-7">
          {CHAPTERS.map((ch, i) => (
            <button
              key={ch.num}
              type="button"
              onMouseEnter={() => ambientMusic.playHover()}
              onClick={() => onSelect(i)}
              className={`${visible ? "pointer-events-auto" : "pointer-events-none"} group flex flex-col items-center gap-1.5 font-serif-display text-[11px] sm:text-[12px] tracking-[0.22em] uppercase transition cursor-pointer ${
                i === index ? "text-[#f7e2a8]" : "text-[#d9b66e]/52 hover:text-[#efd18f]/85"
              }`}
            >
              <span>{ch.num.slice(0, 2)}</span>
              <span
                className={`h-[1.5px] transition-all duration-500 ${
                  i === index ? "w-10 bg-[#f6dc96] shadow-[0_0_8px_rgba(246,220,150,0.65)]" : "w-3 bg-[#d4b06a]/35 group-hover:w-6"
                }`}
              />
            </button>
          ))}
        </div>

        <div className="mt-3 text-center">
          <div className="font-serif-display text-[11px] tracking-[0.34em] text-[#ebd090]/88 uppercase">
            {cur.num}
          </div>
          <h2
            className="mt-1 font-serif-display text-[24px] sm:text-[32px] md:text-[38px] font-semibold tracking-[0.09em] gold-text leading-tight"
            style={{ filter: "drop-shadow(0 2px 12px rgba(10,5,2,0.85))" }}
          >
            {cur.title}
          </h2>
          <AkadDivider />
          <p
            className="mt-1 font-serif-text italic text-[14.5px] sm:text-[18px] text-[#f0ddb6]/92"
            style={{ textShadow: "0 2px 10px rgba(8,4,2,0.9)" }}
          >
            {cur.subtitle} &middot; {cur.date}
          </p>
          {cur.address && (
            <p
              className="mt-0.5 font-serif-text text-[12px] sm:text-[14px] text-[#e8d1a0]/82"
              style={{ textShadow: "0 2px 10px rgba(8,4,2,0.92)" }}
            >
              {cur.address}
            </p>
          )}
        </div>
      </div>

      {/* Floating hairline bracket markers flanking the sculpture */}
      <button
        type="button"
        onMouseEnter={() => ambientMusic.playHover()}
        onClick={() => onSelect((index + 2) % 3)}
        aria-label="Bab sebelumnya"
        className={`${visible ? "pointer-events-auto" : "pointer-events-none"} group absolute left-4 sm:left-8 md:left-[15%] top-[52%] sm:top-1/2 -translate-y-1/2 z-20 flex items-center gap-2 text-[#efd392]/85 transition hover:text-[#fff3cc] cursor-pointer`}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e3c17a]/55 bg-[#22150a]/72 transition group-hover:border-[#f8e1a6] group-hover:bg-[#352010]/88 shadow-[0_0_12px_rgba(235,192,108,0.18)]">←</span>
        <span className="hidden lg:block h-px w-10 bg-gradient-to-r from-[#e3c17a]/65 to-transparent transition-all group-hover:w-14" />
      </button>
      <button
        type="button"
        onMouseEnter={() => ambientMusic.playHover()}
        onClick={() => onSelect((index + 1) % 3)}
        aria-label="Bab berikutnya"
        className={`${visible ? "pointer-events-auto" : "pointer-events-none"} group absolute right-4 sm:right-8 md:right-[15%] top-[52%] sm:top-1/2 -translate-y-1/2 z-20 flex items-center gap-2 text-[#efd392]/85 transition hover:text-[#fff3cc] cursor-pointer`}
      >
        <span className="hidden lg:block h-px w-10 bg-gradient-to-l from-[#e3c17a]/65 to-transparent transition-all group-hover:w-14" />
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e3c17a]/55 bg-[#22150a]/72 transition group-hover:border-[#f8e1a6] group-hover:bg-[#352010]/88 shadow-[0_0_12px_rgba(235,192,108,0.18)]">→</span>
      </button>

      {/* Bottom Action Buttons (consistent double-bordered gold luxury pill across ALL 3 chapters) */}
      <div
        className={`relative z-10 flex flex-col items-center gap-2 sm:gap-2.5 px-4 text-center transition-all duration-700 delay-300 ${
          index === 2 ? "pb-[12.5vh] sm:pb-[10vh]" : "pb-[14vh] sm:pb-[10vh]"
        }`}
        style={{
          opacity: revealed ? 1 : 0,
          transform: revealed ? "translateY(0)" : "translateY(18px)",
        }}
      >
        <div
          className={`flex items-center justify-center gap-2 sm:gap-3.5 max-w-[92vw] ${
            index === 2 ? "flex-col sm:flex-row" : "flex-wrap"
          }`}
        >
          {index === 0 && (
            <button
              type="button"
              onMouseEnter={() => ambientMusic.playHover()}
              onClick={() => onAction({ type: "event", event: primaryEvent })}
              className={`${visible ? "pointer-events-auto" : "pointer-events-none"} akad-pill cursor-pointer`}
            >
              <span className="akad-pill__inner">Lihat Lokasi &amp; Jadwal</span>
            </button>
          )}
          {index === 1 && (
            <button
              type="button"
              onMouseEnter={() => ambientMusic.playHover()}
              onClick={() => onAction({ type: "event", event: secondaryEvent })}
              className={`${visible ? "pointer-events-auto" : "pointer-events-none"} akad-pill cursor-pointer`}
            >
              <span className="akad-pill__inner">Lihat Lokasi &amp; Jadwal</span>
            </button>
          )}
          {index === 2 && (
            <>
              <button
                type="button"
                onMouseEnter={() => ambientMusic.playHover()}
                onClick={() => onAction({ type: "gallery" })}
                className={`${visible ? "pointer-events-auto" : "pointer-events-none"} akad-pill cursor-pointer`}
              >
                <span className="akad-pill__inner !min-w-[210px] sm:!min-w-0 !min-h-[36px] sm:!min-h-[42px] !px-6">
                  Galeri Foto
                </span>
              </button>
              <button
                type="button"
                onMouseEnter={() => ambientMusic.playHover()}
                onClick={() => onAction({ type: "rsvp" })}
                className={`${visible ? "pointer-events-auto" : "pointer-events-none"} akad-pill cursor-pointer`}
              >
                <span className="akad-pill__inner !min-w-[210px] sm:!min-w-0 !min-h-[36px] sm:!min-h-[42px] !px-6">
                  RSVP &amp; Ucapan
                </span>
              </button>
              <button
                type="button"
                onMouseEnter={() => ambientMusic.playHover()}
                onClick={() => onAction({ type: "gift" })}
                className={`${visible ? "pointer-events-auto" : "pointer-events-none"} akad-pill cursor-pointer`}
              >
                <span className="akad-pill__inner !min-w-[210px] sm:!min-w-0 !min-h-[36px] sm:!min-h-[42px] !px-6">
                  Tanda Kasih
                </span>
              </button>
            </>
          )}
        </div>

        <p
          className="max-w-[540px] font-serif-text italic text-[12.5px] sm:text-[15px] leading-snug text-[#f0dbb2]/88"
          style={{ textShadow: "0 2px 10px rgba(8,4,2,0.9)" }}
        >
          {index === 2
            ? `${WEDDING.closingQuote} — ${WEDDING.coupleShort}`
            : "Geser atau gunakan panah untuk menjelajahi rangkaian acara"}
        </p>
        {onReturnTop && index === 2 && (
          <button
            type="button"
            onMouseEnter={() => ambientMusic.playHover()}
            onClick={onReturnTop}
            className={`${visible ? "pointer-events-auto" : "pointer-events-none"} inline-flex items-center gap-1.5 px-4 py-1 font-serif-display text-[9.5px] tracking-[0.26em] text-[#e6c67f]/82 uppercase transition hover:text-[#fff0bd] cursor-pointer`}
          >
            <span>↑</span>
            <span>Kembali ke Sampul</span>
          </button>
        )}
      </div>

      <style>{`
        .akad-pill {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 4px;
          border-radius: 9999px;
          overflow: hidden;
          background: linear-gradient(180deg, rgba(246,216,144,0.88) 0%, rgba(196,152,74,0.72) 50%, rgba(238,202,124,0.86) 100%);
          box-shadow: 0 12px 32px rgba(0,0,0,0.58), 0 0 24px rgba(242,198,108,0.28);
          transition: transform 0.35s cubic-bezier(0.2,0.8,0.2,1), filter 0.35s;
        }
        .akad-pill::after {
          content: "";
          position: absolute;
          top: -20%;
          bottom: -20%;
          width: 34%;
          left: -45%;
          pointer-events: none;
          background: linear-gradient(105deg, transparent 0%, rgba(255,248,220,0.72) 50%, transparent 100%);
          transform: skewX(-18deg);
          animation: akadPillShine 4.2s ease-in-out infinite;
        }
        @keyframes akadPillShine {
          0% { left: -45%; }
          35%, 100% { left: 125%; }
        }
        .akad-pill:hover {
          transform: translateY(-2px) scale(1.03);
          filter: brightness(1.08);
        }
        .akad-pill__inner {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 40px;
          padding: 0 28px;
          border-radius: 9999px;
          border: 1px solid rgba(82,52,16,0.55);
          background: linear-gradient(180deg, #f3dc9e 0%, #dfc078 46%, #c69a4a 100%);
          font-family: var(--font-cinzel), serif;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #2c1a08;
          white-space: nowrap;
        }
        @media (min-width: 640px) {
          .akad-pill__inner {
            min-height: 44px;
            padding: 0 36px;
            font-size: 12px;
          }
        }
      `}</style>
    </div>
  );
}
