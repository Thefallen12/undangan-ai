"use client";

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

      {/* Subtle borderless feathered top vignette so the centered greeting reads cleanly with zero box edges */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[18%] hidden md:block"
        style={{
          background:
            "linear-gradient(180deg, rgba(16,8,3,0.72) 0%, rgba(16,8,3,0.42) 52%, rgba(16,8,3,0) 100%)",
        }}
      />

      {/* Centered Islamic Wedding Greeting — sits cleanly above both Crystal 01 & Crystal 02 */}
      <div
        className="pointer-events-none absolute inset-x-0 top-[9.8%] md:top-[2.8%] lg:top-[3.0%] flex justify-center px-6 md:px-0 transition-all duration-700 ease-out"
        style={{
          transform: show ? "translateY(0)" : "translateY(10px)",
          opacity: show ? 1 : 0,
        }}
      >
        <div className="w-full max-w-[540px] lg:max-w-[620px] text-center">
          <div
            className="font-serif-text italic font-medium leading-[1.16] tracking-[0.02em] gold-text"
            style={{
              fontSize: "clamp(15px, 1.48vw, 22px)",
              filter: "drop-shadow(0 2px 10px rgba(8,2,2,0.96))",
            }}
          >
            {WEDDING.greeting.heading}
          </div>
          <p
            className="mt-1 md:mt-0.5 font-serif-text text-[#f4e5c4]/92 leading-[1.35] md:leading-[1.34]"
            style={{
              fontSize: "clamp(10.5px, 0.85vw, 12.5px)",
              textShadow: "0 2px 12px rgba(6,2,2,0.98), 0 1px 4px rgba(0,0,0,0.98)",
            }}
          >
            {WEDDING.greeting.body}
          </p>
          {/* Minimal antique-gold hairline & diamond divider */}
          <div className="mt-2 md:mt-1.5 flex items-center justify-center gap-2.5" aria-hidden>
            <span className="h-px w-12 sm:w-20 bg-gradient-to-r from-transparent to-[#e8c77f]/65" />
            <span className="h-1.5 w-1.5 rotate-45 border border-[#f2d68f]/75 bg-[#e8c77f]/25" />
            <span className="h-px w-12 sm:w-20 bg-gradient-to-l from-transparent to-[#e8c77f]/65" />
          </div>
        </div>
      </div>

      {/* Animated Leader Line + Label — Top Left (reaches the crystal edge cleanly without touching text) */}
      <div
        className="absolute left-[6%] top-[22.2%] md:left-[4.8%] md:top-[20.5%] lg:left-[6.2%] md:max-w-[28%] transition-all duration-700 ease-out"
        style={{
          transform: show ? "translateY(0)" : "translateY(14px)",
          opacity: show ? 1 : 0,
        }}
      >
        <div className="font-serif-display text-[10.5px] md:text-[12px] tracking-[0.26em] md:tracking-[0.28em] text-[#e6c37d]/85 uppercase">
          {person.indexLabel} / {person.roleLabel}
        </div>
        <div className="mt-1 font-serif-display text-[20px] sm:text-[26px] md:text-[28px] lg:text-[32px] leading-[1.12] font-medium tracking-[0.05em] md:tracking-[0.06em] gold-text">
          {person.fullName}
        </div>
        <div className="mt-1 font-serif-text italic text-[13px] md:text-[15.5px] text-[#ecd8b0]/82">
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
