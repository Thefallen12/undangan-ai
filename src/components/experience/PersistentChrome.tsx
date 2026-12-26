"use client";

import type { SectionId } from "./state";
import { ambientMusic } from "@/lib/audio";

const LABELS_201 = ["Sampul", "Pembuka", "Mempelai Pria", "Mempelai Wanita", "Gerbang", "Acara"];
const LABELS_202 = ["Sampul", "Pembuka", "Mempelai Wanita", "Mempelai Pria", "Gerbang", "Acara"];

type Props = {
  section: SectionId;
  frameOpen: boolean;
  musicPlaying: boolean;
  showMusic: boolean;
  brideFirst?: boolean;
  onJump: (s: SectionId) => void;
  onToggleMusic: () => void;
};

export default function PersistentChrome({
  section,
  frameOpen,
  musicPlaying,
  showMusic,
  brideFirst = false,
  onJump,
  onToggleMusic,
}: Props) {
  const SECTION_LABELS = brideFirst ? LABELS_202 : LABELS_201;
  return (
    <>
      {/* Subtle vertical section progress indicator (right edge — desktop/tablet only to keep mobile clean!) */}
      <nav
        aria-label="Navigasi bagian"
        className="pointer-events-none fixed right-3 sm:right-5 md:right-7 top-1/2 -translate-y-1/2 z-30 hidden sm:flex flex-col items-center gap-3.5 transition-opacity duration-700"
        style={{ opacity: frameOpen ? 1 : 0 }}
      >
        {SECTION_LABELS.map((label, idx) => {
          const active = section === idx;
          return (
            <button
              key={label}
              type="button"
              onMouseEnter={() => ambientMusic.playHover()}
              onClick={() => onJump(idx as SectionId)}
              title={label}
              aria-label={label}
              className="group pointer-events-auto relative flex items-center justify-center p-1 cursor-pointer"
            >
              <span
                className="pointer-events-none absolute right-6 hidden whitespace-nowrap font-serif-display text-[9px] tracking-[0.22em] text-[#ecd49a]/80 uppercase opacity-0 transition group-hover:opacity-100 md:block"
              >
                {label}
              </span>
              <span
                className={`block rounded-full transition-all duration-500 ${
                  active
                    ? "h-5 w-1.5 bg-[#f2d68f] shadow-[0_0_10px_rgba(242,214,143,0.65)]"
                    : "h-1.5 w-1.5 bg-[#d6b06a]/38 group-hover:bg-[#ebd08e]/80"
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* Bottom-Left refe4.webm-style minimal circular chapter dock (safe-area lifted & clears corner filigree!) */}
      <div
        aria-label="Indikator bab"
        className="fixed left-1/2 -translate-x-1/2 sm:left-[7.2%] sm:translate-x-0 z-30 flex items-center gap-2.5 sm:gap-2 transition-opacity duration-700"
        style={{
          bottom: "max(38px, calc(env(safe-area-inset-bottom, 0px) + 32px))",
          opacity: frameOpen ? 1 : 0,
          pointerEvents: frameOpen ? "auto" : "none",
        }}
      >
        {SECTION_LABELS.map((label, idx) => {
          const active = section === idx;
          return (
            <button
              key={`bl-${label}`}
              type="button"
              onMouseEnter={() => ambientMusic.playHover()}
              onClick={() => onJump(idx as SectionId)}
              title={label}
              aria-label={label}
              className={`flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-full border text-[10px] sm:text-[9px] font-mono transition-all duration-400 cursor-pointer ${
                active
                  ? "border-[#f4da96] bg-[#d8b068]/28 text-[#fff0bd] shadow-[0_0_12px_rgba(242,214,143,0.48)]"
                  : "border-[#d8b068]/38 bg-[#1a0d07]/62 text-[#e0be78]/72 hover:border-[#ebd08e]/85 hover:text-[#f4da96]"
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Top-Right Refined Antique-Gold Equalizer + "Sound" Toggle (clears ornate corner swirls!) */}
      <button
        type="button"
        onMouseEnter={() => ambientMusic.playHover()}
        onClick={onToggleMusic}
        aria-label={musicPlaying ? "Matikan musik & efek suara" : "Aktifkan musik & efek suara"}
        className="fixed top-[5.8%] right-[9.5%] sm:top-[6.2%] sm:right-[6.8%] z-30 inline-flex items-center gap-2 font-serif-text italic text-[16px] sm:text-[18px] tracking-[0.04em] whitespace-nowrap transition-all duration-500 cursor-pointer"
        style={{
          color: musicPlaying ? "rgba(244, 222, 168, 0.92)" : "rgba(218, 186, 122, 0.62)",
          textShadow: "0 2px 12px rgba(0,0,0,0.65)",
          opacity: frameOpen ? 1 : 0,
          pointerEvents: frameOpen ? "auto" : "none",
        }}
      >
        <span className="flex items-end gap-[2px] h-3" aria-hidden>
          <span
            className={`w-[1.5px] rounded-full bg-current transition-all ${
              musicPlaying ? "h-2 animate-[eq_.9s_ease-in-out_infinite]" : "h-1 opacity-55"
            }`}
          />
          <span
            className={`w-[1.5px] rounded-full bg-current transition-all ${
              musicPlaying ? "h-3 animate-[eq_1.15s_ease-in-out_.2s_infinite]" : "h-1.5 opacity-55"
            }`}
          />
          <span
            className={`w-[1.5px] rounded-full bg-current transition-all ${
              musicPlaying ? "h-2 animate-[eq_.8s_ease-in-out_.4s_infinite]" : "h-1 opacity-55"
            }`}
          />
        </span>
        <span>{musicPlaying ? "Sound" : "Muted"}</span>
      </button>
    </>
  );
}
