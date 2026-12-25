"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import gsap from "gsap";
import { input } from "./engine";
import { ambientMusic } from "@/lib/audio";

export type OverlayHandle = { reveal: () => void; hide: (d?: number) => void };
type Props = {
  mode: "landscape" | "portrait";
  sw: number; // stage width px (landscape) or viewport width px (portrait)
  sh: number;
  titleY: number; // normalised (portrait)
  guest: string | null;
  guestLocation?: string | null;
  invitationDate?: { display: string; short: string };
  invitationCode?: "201" | "202";
  disabled: boolean;
  onOpen: () => void;
};

const Envelope = () => (
  <svg viewBox="0 0 24 24" width="1.25em" height="1.25em" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="5.5" width="18" height="13" rx="1.6" />
    <path d="M3.6 6.6 12 13l8.4-6.4" />
  </svg>
);

const Flourish = () => (
  <svg viewBox="0 0 330 26" className="block w-full" fill="none" stroke="#d9b56f" strokeWidth="1.1" strokeLinecap="round" aria-hidden>
    <path d="M2 13h112" opacity=".8" />
    <path d="M216 13h112" opacity=".8" />
    <path d="M114 13c10 0 14-8 24-8 7 0 8 5 4 7-3 1-5-2-2-4M216 13c-10 0-14-8-24-8-7 0-8 5-4 7 3 1 5-2 2-4" />
    <path d="M114 13c10 0 14 8 24 8 7 0 8-5 4-7-3-1-5 2-2 4M216 13c-10 0-14 8-24 8-7 0-8-5-4-7 3-1 5 2 2 4" />
    <path d="M165 4l5 9-5 9-5-9z" fill="#d9b56f" />
    <circle cx="150" cy="13" r="1.6" fill="#d9b56f" />
    <circle cx="180" cy="13" r="1.6" fill="#d9b56f" />
  </svg>
);

const Overlay = forwardRef<OverlayHandle, Props>(function Overlay({ mode, sw, sh, titleY, guest, guestLocation, invitationDate, invitationCode = "201", disabled, onOpen }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const portrait = mode === "portrait";
  const u = sw / 100; // 1% of stage width

  useImperativeHandle(ref, () => ({
    reveal() {
      const r = root.current;
      if (!r) return;
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      const masks = r.querySelectorAll("[data-mask]");
      const ls = r.querySelectorAll("[data-ls]");
      const fades = r.querySelectorAll("[data-fade]");
      const btnWrap = r.querySelector("[data-btn]");
      if (masks.length) tl.fromTo(masks, { yPercent: 115 }, { yPercent: 0, duration: 1.5, stagger: 0.14 }, 0);
      if (ls.length) tl.fromTo(ls, { letterSpacing: "0.34em", opacity: 0 }, { letterSpacing: (_i: number, el: HTMLElement) => el.dataset.ls as string, opacity: 1, duration: 2.2, stagger: 0.12 }, 0.05);
      if (fades.length) tl.fromTo(fades, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 1.5, stagger: 0.12 }, 0.45);
      if (btnWrap) tl.fromTo(btnWrap, { y: 26, opacity: 0, scale: 0.94 }, { y: 0, opacity: 1, scale: 1, duration: 1.5, ease: "expo.out" }, 1.0);
    },
    hide(d = 0.9) {
      gsap.to(root.current, { opacity: 0, duration: d, ease: "power2.in" });
    },
  }));

  // initial hidden state (before reveal)
  useEffect(() => {
    const r = root.current;
    if (!r) return;
    const masks = r.querySelectorAll("[data-mask]");
    const rest = r.querySelectorAll("[data-ls], [data-fade], [data-btn]");
    if (masks.length) gsap.set(masks, { yPercent: 115 });
    if (rest.length) gsap.set(rest, { opacity: 0 });
  }, []);

  // DOM parallax follows the same damped camera as the WebGL scene
  useEffect(() => {
    const els = Array.from(root.current!.querySelectorAll<HTMLElement>("[data-par]"));
    const tick = () => {
      for (const el of els) {
        const k = parseFloat(el.dataset.par || "0");
        el.style.transform = `translate3d(${(-input.x * k).toFixed(2)}px, ${(input.y * k * 0.6).toFixed(2)}px, 0)`;
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  // magnetic button
  useEffect(() => {
    const b = btn.current!;
    const qx = gsap.quickTo(b, "x", { duration: 0.7, ease: "power3.out" });
    const qy = gsap.quickTo(b, "y", { duration: 0.7, ease: "power3.out" });
    const move = (e: PointerEvent) => {
      const r = b.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = e.clientX - cx, dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const reach = Math.max(r.width * 0.9, 120);
      if (dist < reach) { qx(dx * 0.22); qy(dy * 0.3); } else { qx(0); qy(0); }
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const guestLine = guest ?? "Bapak/Ibu/Saudara/i";

  // sizes
  const L = !portrait;
  const fs = {
    header: L ? 2.25 * u : 3.5 * u,
    script: L ? 4.15 * u : 8.4 * u,
    title: L ? 5.1 * u : 8.5 * u,
    date: L ? 1.9 * u : 3.7 * u,
    foot: L ? 2.3 * u : 3.6 * u,
    btn: L ? 1.45 * u : 3.3 * u,
  };

  const lineMask = "relative overflow-hidden";
  const sty = (o: React.CSSProperties) => o;

  return (
    <div ref={root} className="pointer-events-none absolute inset-0 select-none" style={{ fontSize: 0 }}>
      <div
        className="absolute"
        style={
          L
            ? { width: sw, height: sh, left: "50%", top: "50%", transform: "translate(-50%,-50%)" }
            : { inset: 0 }
        }
      >
        {/* Mobile-only subtle top ornate corner accents framing the header (matches 9:16 reference) */}
        {portrait && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-1.5 top-1.5 h-[14vh]"
            style={{
              borderStyle: "solid",
              borderWidth: "38px 38px 0 38px",
              borderColor: "transparent",
              borderImageSource: "url('/assets/profile_frame.webp')",
              borderImageSlice: "190 190 0 190",
              borderImageRepeat: "stretch",
              opacity: 0.72,
              filter: "brightness(1.12)",
            }}
          />
        )}
        {/* header left */}
        <div data-par="9" className="absolute" style={sty(L ? { left: "3.3%", top: "5.4%" } : { left: "7.2%", top: "3.2%" })}>
          <div data-fade className="gold-text font-serif-display font-medium uppercase" style={{ fontSize: L ? fs.header : 3.9 * u, lineHeight: 1.12, letterSpacing: "0.02em" }}>
            Undangan<br />Pernikahan
          </div>
        </div>
        {/* header right */}
        <div data-par="9" className="absolute text-right" style={sty(L ? { right: "3.3%", top: "5.4%" } : { right: "7.2%", top: "3.2%" })}>
          <div data-fade className="gold-text font-serif-display font-medium uppercase" style={{ fontSize: L ? fs.header : 3.9 * u, lineHeight: 1.12, letterSpacing: "0.02em", filter: "drop-shadow(0 2px 12px rgba(0,0,0,0.95)) drop-shadow(0 0 6px rgba(24,10,4,0.85))" }}>
            Save the<br />Date
          </div>
        </div>

        {/* title: user's embossed gold calligraphy + dynamic location & date per sender (201 vs 202) */}
        <div
          className="absolute left-0 w-full flex justify-center"
          style={{ top: L ? "27.0%" : `${titleY * 100}%`, transform: "translateY(-50%)" }}
        >
          <div data-par="5" data-fade className="flex flex-col items-center justify-center w-full">
            <div
              className="flex flex-col items-center"
              style={{ width: L ? "36.5%" : "78%", maxWidth: L ? undefined : 460 }}
            >
              <img
                src="/assets/hero_title_base.webp"
                alt="The Wedding of Angga & Isra"
                className="w-full object-contain select-none"
                style={{ filter: "drop-shadow(0 4px 18px rgba(10,4,2,0.88))" }}
                draggable={false}
              />
              <div
                className="mt-1.5 sm:mt-2 font-serif-display font-medium uppercase tracking-[0.08em] whitespace-nowrap"
                style={{
                  fontSize: L ? 1.48 * u : 2.95 * u,
                  color: "#f4dba0",
                  textShadow:
                    "0 1px 3px rgba(6,2,1,0.98), 0 2px 10px rgba(6,2,1,0.96), 0 0 18px rgba(18,7,2,0.9)",
                }}
              >
                {`${invitationCode === "202" ? "Lhokseumawe" : "Burni Bius"}, ${
                  invitationDate?.display ??
                  (invitationCode === "202" ? "Sabtu, 23 Januari 2027" : "Sabtu, 30 Januari 2027")
                }`.toUpperCase()}
              </div>
            </div>
          </div>
        </div>
        {/* Subtle bottom readability shadow on mobile so centered editorial stack reads crisply over suit & gown */}
        {portrait && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%]"
            style={{
              background:
                "radial-gradient(ellipse 92% 72% at 50% 72%, rgba(16,7,3,0.68) 0%, rgba(16,7,3,0.42) 52%, rgba(16,7,3,0) 100%)",
            }}
          />
        )}
        {/* bottom left tagline + bottom right guest block */}
        {L ? (
          <>
            <div
              data-par="8"
              className="absolute"
              style={sty({ left: "4.8%", bottom: "6.4%" })}
            >
              <div
                data-fade
                className="cream-text font-serif-text italic"
                style={{
                  fontSize: fs.foot,
                  lineHeight: 1.24,
                }}
              >
                Meniti langkah bersama<br />dalam ikatan suci pernikahan.
              </div>
            </div>

            <div
              data-par="8"
              className="absolute text-right"
              style={sty({ right: "4.0%", bottom: "4.0%", width: "22%" })}
            >
              <div
                data-fade
                className="cream-text font-serif-text italic"
                style={{
                  fontSize: 2.05 * u,
                  lineHeight: 1.24,
                  textShadow: "0 2px 12px rgba(8,2,2,0.98), 0 0 20px rgba(14,4,3,0.94), 0 1px 3px rgba(0,0,0,0.98)",
                }}
              >
                Kepada Yth.<br />
                <span style={{ display: "inline-block", maxWidth: "100%", overflowWrap: "anywhere" }}>{guestLine}</span>
                {guestLocation && (
                  <>
                    <br />
                    <span
                      style={{
                        display: "inline-block",
                        maxWidth: "100%",
                        overflowWrap: "anywhere",
                        fontSize: "0.74em",
                        lineHeight: 1.15,
                        marginTop: "0.22em",
                      }}
                    >
                      {(() => {
                        const location = guestLocation.replace(/^(di|d\.i\.?)\s+/i, "").trim();
                        const formatted = location
                          ? location.charAt(0).toLocaleUpperCase("id-ID").concat(location.slice(1))
                          : location;
                        return `Di ${formatted}`;
                      })()}
                    </span>
                  </>
                )}
              </div>
              <div
                data-fade
                style={{
                  width: "88%",
                  marginLeft: "auto",
                  marginRight: 0,
                  marginTop: "0.35em",
                  filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.85))",
                }}
              >
                <img src="/assets/hero_flourish.webp" alt="" aria-hidden className="block w-full object-contain" draggable={false} />
              </div>
            </div>
          </>
        ) : (
          <div
            data-par="8"
            className="absolute left-0 right-0 flex flex-col items-center text-center"
            style={{
              bottom: "max(114px, calc(env(safe-area-inset-bottom, 0px) + 104px))",
              paddingLeft: "7%",
              paddingRight: "7%",
              gap: "10px",
              background:
                "radial-gradient(ellipse 95% 88% at 50% 56%, rgba(16,6,4,0.68) 0%, rgba(16,6,4,0.42) 52%, rgba(16,6,4,0) 100%)",
              paddingTop: "14px",
              paddingBottom: "6px",
            }}
          >
            <div
              data-fade
              className="cream-text font-serif-text italic"
              style={{
                fontSize: 4.15 * u,
                lineHeight: 1.24,
                textShadow: "0 2px 14px rgba(8,2,2,0.98), 0 0 22px rgba(14,4,3,0.96), 0 1px 4px rgba(0,0,0,0.98)",
              }}
            >
              Meniti langkah bersama<br />dalam ikatan suci pernikahan.
            </div>

            <div data-fade className="flex flex-col items-center w-full">
              <div
                className="cream-text font-serif-text italic"
                style={{
                  fontSize: 4.15 * u,
                  lineHeight: 1.24,
                  textShadow: "0 2px 14px rgba(8,2,2,0.98), 0 0 22px rgba(14,4,3,0.96), 0 1px 4px rgba(0,0,0,0.98)",
                }}
              >
                Kepada Yth.<br />
                <span style={{ display: "inline-block", maxWidth: "100%", overflowWrap: "anywhere" }}>{guestLine}</span>
                {guestLocation && (
                  <>
                    <br />
                    <span
                      style={{
                        display: "inline-block",
                        maxWidth: "100%",
                        overflowWrap: "anywhere",
                        fontSize: "0.74em",
                        lineHeight: 1.18,
                        marginTop: "0.18em",
                      }}
                    >
                      {(() => {
                        const location = guestLocation.replace(/^(di|d\.i\.?)\s+/i, "").trim();
                        const formatted = location
                          ? location.charAt(0).toLocaleUpperCase("id-ID").concat(location.slice(1))
                          : location;
                        return `Di ${formatted}`;
                      })()}
                    </span>
                  </>
                )}
              </div>
              <div
                style={{
                  width: "58%",
                  marginTop: "0.35em",
                  filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.9))",
                }}
              >
                <img src="/assets/hero_flourish.webp" alt="" aria-hidden className="block w-full object-contain" draggable={false} />
              </div>
            </div>
          </div>
        )}

        {/* button: user's exact engraved antique-gold notched BUKA UNDANGAN plaque */}
        <div
          data-btn
          className="absolute"
          style={sty(
            L
              ? { left: "50%", bottom: "4.4%", width: "20.5%", minWidth: 220, transform: "translateX(-50%)" }
              : { left: "50%", bottom: "max(44px, calc(env(safe-area-inset-bottom, 0px) + 34px))", width: "64%", maxWidth: 256, transform: "translateX(-50%)" },
          )}
        >
          <div style={{ filter: "drop-shadow(0 12px 18px rgba(0,0,0,.62))" }}>
            <button
              ref={btn}
              type="button"
              disabled={disabled}
              onMouseEnter={() => ambientMusic.playHover()}
              onClick={onOpen}
              className="open-btn-img pointer-events-auto relative block w-full cursor-pointer overflow-hidden"
              style={{ border: 0, background: "transparent", padding: 0 }}
              aria-label="Buka undangan"
            >
              <img
                src="/assets/hero_btn.webp"
                alt="Buka Undangan"
                className="block w-full h-auto object-contain"
                draggable={false}
              />
              <span className="open-btn__shine" aria-hidden />
            </button>
          </div>
        </div>
      </div>
      <style>{`
        .open-btn{ border:0; padding:0; background:linear-gradient(180deg,#f3dc9f 0%,#d7ac5e 38%,#b88b3c 62%,#e8c885 100%);
          clip-path:polygon(4% 0,96% 0,100% 18%,98% 50%,100% 82%,96% 100%,4% 100%,0 82%,2% 50%,0 18%);
          color:#33200a; transition:transform .5s cubic-bezier(.2,.8,.2,1), filter .5s; overflow:hidden; }
        .open-btn::before{ content:""; position:absolute; inset:6%; clip-path:polygon(3% 0,97% 0,100% 20%,98% 50%,100% 80%,97% 100%,3% 100%,0 80%,2% 50%,0 20%);
          border:1px solid rgba(70,40,8,.55); box-shadow:inset 0 0 0 1px rgba(255,236,180,.35); }
        .open-btn__inner{ position:relative; z-index:2; display:flex; align-items:center; justify-content:center; gap:.65em; height:100%; }
        .open-btn-img{ transition:transform .5s cubic-bezier(.2,.8,.2,1), filter .5s; }
        .open-btn-img:hover{ transform:translateY(-3px) scale(1.035); filter:brightness(1.09) saturate(1.06); }
        .open-btn-img:hover .open-btn__shine{ animation:shine 1.15s cubic-bezier(.3,.6,.2,1) forwards; }
        .open-btn-img:active{ transform:translateY(0) scale(.985); }
        .open-btn-img:disabled{ cursor:default; }
        .open-btn__shine{ position:absolute; top:0; bottom:0; width:38%; left:-50%; z-index:3; pointer-events:none;
          background:linear-gradient(100deg,transparent 0%,rgba(255,250,225,.0) 20%,rgba(255,250,225,.75) 50%,rgba(255,250,225,0) 80%,transparent 100%); transform:skewX(-18deg); }
        .open-btn:hover{ transform:translateY(-3px) scale(1.035); filter:brightness(1.07) saturate(1.05); }
        .open-btn:hover .open-btn__shine{ animation:shine 1.15s cubic-bezier(.3,.6,.2,1) forwards; }
        .open-btn:active{ transform:translateY(0) scale(.99); }
        .open-btn:disabled{ cursor:default; }
        @keyframes shine{ from{ left:-50%; } to{ left:130%; } }
      `}</style>
    </div>
  );
});

export default Overlay;




