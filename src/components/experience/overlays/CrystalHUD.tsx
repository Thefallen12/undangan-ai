"use client";

import { WEDDING, type PersonProfile } from "@/data/wedding";
import { ambientMusic } from "@/lib/audio";

type Props = {
  active: "groom" | "bride" | null;
  dateDisplay?: string;
  dateShort?: string;
  onOpenProfile: (person: PersonProfile) => void;
};

export default function CrystalHUD({ active, dateDisplay, dateShort, onOpenProfile }: Props) {
  const show = active !== null;
  const person = active === "bride" ? WEDDING.bride : WEDDING.groom;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 select-none transition-opacity duration-700"
      style={{ opacity: show ? 1 : 0, visibility: show ? "visible" : "hidden" }}
    >
      {/* Top-Left & Bottom-Left atmospheric editorial chrome matching crystal reference */}
      <div className="hidden md:block">
        <div
          className="absolute left-[4.2%] top-[5.2%] font-serif-display text-[13px] tracking-[0.22em] text-[#e7ce96]/85 uppercase"
        >
          Undangan Pernikahan
        </div>
        <div
          className="absolute left-[4.2%] bottom-[5.8%] font-serif-text italic text-[17px] text-[#e6cfa2]/80"
        >
          {dateDisplay ?? WEDDING.dateDisplay}
        </div>
      </div>

      {/* Animated Leader Line + Label — Top Left (reaches the crystal edge cleanly without touching text) */}
      <div
        className="absolute left-[6%] top-[14%] md:left-[6%] md:top-[20%] lg:left-[7.5%] transition-all duration-700 ease-out"
        style={{
          transform: show ? "translateY(0)" : "translateY(14px)",
          opacity: show ? 1 : 0,
        }}
      >
        <div className="font-serif-display text-[11px] md:text-[12px] tracking-[0.28em] text-[#e6c37d]/85 uppercase">
          {person.indexLabel} / {person.roleLabel}
        </div>
        <div className="mt-1 font-serif-display text-[22px] sm:text-[26px] md:text-[34px] font-medium tracking-[0.06em] gold-text">
          {person.fullName}
        </div>
        <div className="mt-1 font-serif-text italic text-[14px] md:text-[16px] text-[#ecd8b0]/78">
          {person.childOrder} {person.fatherName}
        </div>
        <div className="mt-2 hidden md:flex items-center gap-3 font-mono text-[9px] tracking-[0.22em] text-[#e0bf7a]/48 uppercase">
          <span>DOC_{person.indexLabel}</span>
          <span className="h-px w-4 bg-[#e0bf7a]/35" />
          <span>{dateShort ?? WEDDING.dateShort}</span>
          <span className="h-px w-4 bg-[#e0bf7a]/35" />
          <span>{active === "bride" ? "ACEH" : "JAWA"}</span>
        </div>

        {/* Hairline SVG leader line extending cleanly from text area to the crystal bevel */}
        <svg
          viewBox="0 0 360 88"
          className="mt-2 hidden w-[260px] md:block lg:w-[360px]"
          fill="none"
          aria-hidden
        >
          <path
            d="M0 4 H250 L352 80"
            stroke="#e8c77f"
            strokeOpacity="0.68"
            strokeWidth="1.15"
            className="transition-all duration-1000 ease-out"
            style={{
              strokeDasharray: 440,
              strokeDashoffset: show ? 0 : 440,
            }}
          />
          <circle
            cx="352"
            cy="80"
            r="3.6"
            fill="#fff0bd"
            className="transition-opacity duration-700 delay-500"
            style={{ opacity: show ? 1 : 0 }}
          />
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

      {/* Interactive Prompt — Bottom Right (safe-area comfortable!) */}
      <div
        className="absolute right-[7%] bottom-[16.5%] md:right-[6.5%] md:bottom-[19%] lg:right-[8%] transition-all duration-700 ease-out delay-100"
        style={{
          transform: show ? "translateY(0)" : "translateY(14px)",
          opacity: show ? 1 : 0,
        }}
      >
        <div className="flex flex-col items-end">
          <svg
            viewBox="0 0 380 76"
            className="mb-1.5 hidden w-[260px] md:block lg:w-[375px]"
            fill="none"
            aria-hidden
          >
            <path
              d="M8 8 L128 68 H380"
              stroke="#e8c77f"
              strokeOpacity="0.68"
              strokeWidth="1.15"
              className="transition-all duration-1000 ease-out"
              style={{
                strokeDasharray: 440,
                strokeDashoffset: show ? 0 : 440,
              }}
            />
            <circle cx="8" cy="8" r="3.6" fill="#fff0bd" />
            <circle cx="8" cy="8" r="8" stroke="#f0cb7e" strokeOpacity="0.45" strokeWidth="0.9" />
          </svg>
          <button
            type="button"
            onMouseEnter={() => ambientMusic.playHover()}
            onClick={() => active && onOpenProfile(person)}
            className={`${show ? "pointer-events-auto" : "pointer-events-none"} group relative flex items-center gap-2.5 border-b border-[#e5c37a]/65 px-1 py-2 font-serif-text italic text-[19px] md:text-[24px] text-[#f5e1b8] transition-all hover:border-[#fff0bd] hover:text-[#fff6dc] cursor-pointer`}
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
    </div>
  );
}
