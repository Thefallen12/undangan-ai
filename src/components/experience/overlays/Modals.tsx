"use client";

import { useEffect, useState } from "react";
import { ambientMusic } from "@/lib/audio";
import {
  WEDDING,
  buildGoogleCalendarUrl,
  downloadIcsFile,
  type EventDetail,
  type GalleryPhoto,
  type GiftAccount,
  type PersonProfile,
  type WishEntry,
} from "@/data/wedding";

export type ModalState =
  | null
  | { type: "profile"; person: PersonProfile }
  | { type: "event"; event: EventDetail }
  | { type: "gallery" }
  | { type: "rsvp" }
  | { type: "gift" };

type Props = {
  modal: ModalState;
  invitationCode?: "201" | "202";
  guestName?: string | null;
  initialWishes?: WishEntry[];
  gifts?: GiftAccount[];
  gallery?: GalleryPhoto[];
  onClose: () => void;
};

function formatWishTime(val: string): string {
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const MiniSwirl = () => (
  <svg viewBox="0 0 46 14" className="inline-block h-3 w-10 text-[#d8b46b]" fill="none" aria-hidden>
    <path
      d="M2 7 C9 7 12 2 18 4 C23 6 21 11 16 10 C13 9 14 6 17 6 C23 6 27 11 33 9 C38 8 40 4 44 4"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.82"
    />
  </svg>
);

const ProfileDivider = () => (
  <svg viewBox="0 0 180 20" className="h-4 w-36 sm:w-44" fill="none" aria-hidden>
    <path d="M2 10 H62" stroke="#d8b268" strokeWidth="1" opacity="0.7" />
    <path d="M118 10 H178" stroke="#d8b268" strokeWidth="1" opacity="0.7" />
    <path
      d="M64 10 C70 10 73 4 79 6 C83 7 82 12 78 11 C76 10 77 8 79 8 C83 8 86 12 90 12 C94 12 97 8 101 8 C103 8 104 10 102 11 C98 12 97 7 101 6 C107 4 110 10 116 10"
      stroke="#e6c47a"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path d="M90 2 L93 10 L90 18 L87 10 Z" fill="#ebd08c" />
    <circle cx="90" cy="10" r="1.5" fill="#fff2cc" />
  </svg>
);

const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const ModalHeaderDivider = () => (
  <svg viewBox="0 0 280 14" className="mx-auto block h-3 w-52 sm:w-64 opacity-85" fill="none" aria-hidden>
    <defs>
      <linearGradient id="mhdGold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#d8b068" stopOpacity="0" />
        <stop offset="50%" stopColor="#f2d592" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#d8b068" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path d="M4 7 H126" stroke="url(#mhdGold)" strokeWidth="1.1" />
    <path d="M154 7 H276" stroke="url(#mhdGold)" strokeWidth="1.1" />
    <path d="M140 1 L145.5 7 L140 13 L134.5 7 Z" fill="#f3d896" />
    <circle cx="128" cy="7" r="1.3" fill="#e6c478" />
    <circle cx="152" cy="7" r="1.3" fill="#e6c478" />
  </svg>
);

const ModalTitleFlourish = () => (
  <svg viewBox="0 0 220 20" className="mx-auto mt-1.5 block h-4 w-44 sm:w-52 opacity-90" fill="none" aria-hidden>
    <path d="M4 10 H68" stroke="#e4c278" strokeWidth="1" opacity="0.68" />
    <path d="M152 10 H216" stroke="#e4c278" strokeWidth="1" opacity="0.68" />
    <path
      d="M70 10 C78 10 81 3 89 5 C94 7 93 13 87 12 C84 11 85 8 88 8 C93 8 98 13 103 13 C106 13 108 10 110 7 C112 10 114 13 117 13 C122 13 127 8 132 8 C135 8 136 11 133 12 C127 13 126 7 131 5 C139 3 142 10 150 10"
      stroke="#edd08e"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path d="M110 2 L113.5 10 L110 18 L106.5 10 Z" fill="#f2d692" />
  </svg>
);

export default function Modals({
  modal,
  invitationCode = "201",
  guestName,
  initialWishes,
  gifts,
  gallery,
  onClose,
}: Props) {
  const [lightbox, setLightbox] = useState<GalleryPhoto | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [wishes, setWishes] = useState<WishEntry[]>(initialWishes ?? []);
  const [name, setName] = useState(guestName ?? "");
  const [attendance, setAttendance] = useState<"hadir" | "berhalangan" | "ragu">("hadir");
  const [guests, setGuests] = useState(1);
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  // Auto-fill guest name from the personalized invitation link (DB or URL ?to=)
  useEffect(() => {
    if (guestName) setName((prev) => (prev.trim() ? prev : guestName));
  }, [guestName]);

  // Keep wishes synced with the sender-scoped PostgreSQL database
  useEffect(() => {
    let alive = true;
    fetch(`/api/wishes?sender=${invitationCode}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((items: WishEntry[] | null) => {
        if (alive && Array.isArray(items)) setWishes(items);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [invitationCode]);

  // ESC closes lightbox or modal
  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightbox) setLightbox(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, lightbox, onClose]);

  if (!modal) return null;

  const copyText = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val.replace(/[\s-]+/g, ""));
    } catch {
      /* fallback ignored */
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !message.trim()) return;
    const guestSlug = new URLSearchParams(window.location.search).get("to") ?? "";
    const response = await fetch("/api/wishes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        attendance,
        guests,
        message: message.trim(),
        guestSlug,
        sender: invitationCode,
      }),
    });
    if (!response.ok) return;
    const next = (await response.json()) as WishEntry;
    setWishes((current) => [next, ...current]);
    setName(guestName ?? "");
    setMessage("");
    setSubmitted(true);
    window.setTimeout(() => setSubmitted(false), 3200);
  };

  // Dedicated full-bleed royal ornate Profile Card matching user's exact reference
  if (modal.type === "profile") {
    const p = modal.person;
    const isGroom = p.id === "groom";
    const crystalSrc = isGroom ? "/assets/crystal_groom_solo.webp" : "/assets/crystal_bride_solo.webp";
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-6 bg-[#0d0603]/92 animate-[fadeIn_.32s_ease]"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="relative flex max-h-[94dvh] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-[#d8b068]/28 shadow-[0_32px_100px_rgba(0,0,0,0.88)]"
          style={{
            background:
              "radial-gradient(ellipse 68% 60% at 62% 16%, rgba(128,84,38,0.45) 0%, rgba(48,30,15,0.92) 48%, rgba(20,11,5,0.98) 100%)",
          }}
        >
          {/* Warm volumetric top-right light beam (from user's Ar Rum bg / subtle atmospheric rays) */}
          <img
            src="/assets/arrum/bg.jpg"
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 mix-blend-screen"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 62% 55% at 68% 8%, rgba(255,222,148,0.20) 0%, rgba(214,162,78,0.08) 42%, rgba(20,11,5,0) 78%)",
            }}
          />

          {/* Outer ornamental corner frames & borders (exact user-supplied PNG via 9-slice) */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-2 sm:inset-4"
            style={{
              borderStyle: "solid",
              borderWidth: "clamp(48px, 7.6vw, 96px)",
              borderColor: "transparent",
              borderImageSource: "url('/assets/profile_frame.webp')",
              borderImageSlice: 190,
              borderImageRepeat: "stretch",
              filter: "brightness(1.14) drop-shadow(0 0 8px rgba(232,188,104,0.22))",
            }}
          />

          {/* Header row inside ornate frame */}
          <div className="relative z-10 flex items-center justify-between px-9 pt-8 pb-1 sm:px-14 sm:pt-12 sm:pb-2">
            <div className="flex items-center gap-2.5 font-serif-display text-[10px] sm:text-[12px] tracking-[0.26em] text-[#e6c784]/85 uppercase">
              <span>{p.indexLabel} / {p.roleLabel}</span>
              <span className="hidden sm:inline-flex"><MiniSwirl /></span>
            </div>
            <button
              type="button"
              onMouseEnter={() => ambientMusic.playHover()}
              onClick={onClose}
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-full border border-[#e3c076]/55 bg-gradient-to-b from-[#3f2c1a]/75 via-[#26180d]/85 to-[#3d2917]/75 px-5 py-2 font-serif-display text-[10px] sm:text-[11px] tracking-[0.22em] text-[#f4dfb0] uppercase shadow-[0_0_16px_rgba(240,200,115,0.18),inset_0_1px_0_rgba(255,236,184,0.38),inset_0_-1px_0_rgba(255,236,184,0.22)] transition hover:brightness-115 cursor-pointer"
            >
              <span>←</span>
              <span>Kembali</span>
            </button>
          </div>

          {/* Scrollable Body */}
          <div
            className="relative z-10 overflow-y-auto overscroll-contain px-8 pb-8 pt-0 sm:px-14 sm:pb-12 sm:pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{ WebkitOverflowScrolling: "touch" }}
          >
            <div className="grid items-center gap-2 md:grid-cols-[360px_1fr] lg:grid-cols-[400px_1fr] md:gap-10">
              {/* Left: Floating photorealistic transparent solo crystal (zero box!) */}
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-8 bottom-3 h-10 rounded-full blur-2xl"
                  style={{ background: "radial-gradient(ellipse, rgba(242,190,104,0.35) 0%, transparent 72%)" }}
                />
                <img
                  src={crystalSrc}
                  alt={p.fullName}
                  className="relative w-[166px] sm:w-[250px] md:w-[340px] lg:w-[375px] object-contain"
                  style={{
                    filter: "drop-shadow(0 18px 36px rgba(0,0,0,0.65)) drop-shadow(0 0 22px rgba(240,186,98,0.18))",
                    animation: "floatSlow 6.5s ease-in-out infinite",
                  }}
                />
              </div>

              {/* Right: Royal editorial typography */}
              <div className="flex flex-col items-center text-center md:items-start md:text-left">
                <div className="flex items-center gap-2.5 font-serif-display text-[10px] sm:text-[12px] tracking-[0.28em] text-[#e5c47c]/85 uppercase">
                  <span>{p.roleLabel}</span>
                  <MiniSwirl />
                </div>

                <h3
                  className="mt-1.5 sm:mt-2 font-serif-display text-[23px] sm:text-[36px] lg:text-[42px] font-medium tracking-[0.06em] uppercase leading-tight gold-text"
                  style={{ filter: "drop-shadow(0 2px 10px rgba(0,0,0,0.75))" }}
                >
                  {p.fullName}
                </h3>

                <div className="my-2.5 sm:my-4">
                  <ProfileDivider />
                </div>

                <p className="font-serif-text text-[15px] sm:text-[19px] text-[#edd8aa]/90">
                  {p.childOrder}
                </p>
                <p className="mt-0.5 sm:mt-1 font-serif-text text-[16px] sm:text-[21px] font-medium text-[#f6e4bc]">
                  {p.fatherName} &amp; {p.motherName}
                </p>

                <blockquote className="mt-3 sm:mt-5 max-w-[540px] border-l border-[#e6c478]/75 pl-3.5 sm:pl-4 text-left font-serif-text italic text-[15px] sm:text-[19px] leading-snug sm:leading-relaxed text-[#ecd8ae]/92">
                  &ldquo;{p.quote}&rdquo;
                </blockquote>

                <a
                  href={p.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={() => ambientMusic.playHover()}
                  className="mt-4 sm:mt-7 inline-flex min-h-[40px] sm:min-h-[44px] max-w-full whitespace-nowrap items-center gap-2 sm:gap-2.5 rounded-full border border-[#e3c076]/55 bg-gradient-to-b from-[#3d2b19]/75 via-[#24170c]/88 to-[#3a2616]/75 px-4 sm:px-6 py-2 sm:py-2.5 font-serif-display text-[9px] sm:text-[11px] tracking-[0.14em] sm:tracking-[0.2em] text-[#f5e1b4] uppercase shadow-[0_0_18px_rgba(240,200,115,0.16),inset_0_1px_0_rgba(255,236,184,0.42),inset_0_-1px_0_rgba(255,236,184,0.22)] transition hover:brightness-115"
                >
                  <InstagramIcon />
                  <span>Instagram &middot; {p.instagramHandle}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-6 bg-[#0b0603]/90 animate-[fadeIn_.32s_ease]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-[820px] flex-col overflow-hidden rounded-2xl border border-[#d8b068]/30 shadow-[0_32px_100px_rgba(0,0,0,0.88)]"
        style={{
          background:
            "radial-gradient(ellipse 75% 60% at 50% 8%, rgba(110,76,36,0.48) 0%, rgba(42,27,13,0.96) 52%, rgba(20,12,6,0.99) 100%)",
        }}
      >
        {/* Warm volumetric rays background (exact match to uploaded template) */}
        <img
          src="/assets/akad/bg.jpg"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-72"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 84% 72% at 50% 42%, rgba(28,18,8,0.18) 28%, rgba(12,7,3,0.72) 100%)",
          }}
        />
        {/* Delicate outer ornate corner-scroll border frame (9-slice sharp on desktop & mobile) */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-2 sm:inset-3"
          style={{
            borderStyle: "solid",
            borderWidth: "clamp(34px, 4.2vw, 54px)",
            borderColor: "transparent",
            borderImageSource: "url('/assets/akad/frame.webp')",
            borderImageSlice: 168,
            borderImageRepeat: "stretch",
            opacity: 0.92,
            filter: "brightness(1.12) drop-shadow(0 0 6px rgba(235,192,108,0.22))",
          }}
        />

        {/* Top bar with KEMBALI luminous smoked-bronze pill */}
        <div className="relative z-10 flex items-center justify-between gap-3 px-8 pt-7 pb-2 sm:px-12 sm:pt-9">
          <span
            className="font-serif-display text-[10px] sm:text-[11px] tracking-[0.26em] text-[#ecd296]/90 uppercase leading-relaxed"
            style={{ textShadow: "0 1px 8px rgba(0,0,0,0.85)" }}
          >
            {modal.type === "event" && `${modal.event.indexLabel} / Rangkaian Acara`}
            {modal.type === "gallery" && "Galeri Foto"}
            {modal.type === "rsvp" && "RSVP & Doa Restu"}
            {modal.type === "gift" && "Tanda Kasih"}
          </span>
          <button
            type="button"
            onMouseEnter={() => ambientMusic.playHover()}
            onClick={onClose}
            className="inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-full border border-[#e3c076]/55 bg-gradient-to-b from-[#4a3723]/82 via-[#2b1d10]/90 to-[#3f2c19]/82 px-5 py-2 font-serif-display text-[10px] sm:text-[11px] tracking-[0.22em] text-[#f6e3b5] uppercase shadow-[0_0_16px_rgba(240,200,115,0.18),inset_0_1px_0_rgba(255,236,184,0.4)] transition hover:brightness-115 cursor-pointer"
          >
            ← Kembali
          </button>
        </div>

        <div className="relative z-10 px-8">
          <ModalHeaderDivider />
        </div>

        {/* Scrollable Content — clipped cleanly INSIDE the ornate gold border frame */}
        <div
          className="relative z-10 mt-1 mb-6 mx-4 sm:mb-8 sm:mx-6 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 sm:py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {/* ---------------- EVENT MODAL ---------------- */}
          {modal.type === "event" && (
            <div className="text-center">
              <div
                className="font-serif-display text-[10px] sm:text-[12px] tracking-[0.28em] text-[#ebd092]/88 uppercase"
                style={{ textShadow: "0 1px 8px rgba(0,0,0,0.8)" }}
              >
                {modal.event.subtitle}
              </div>
              <h3
                className="mt-1.5 font-serif-display text-[26px] sm:text-[34px] font-semibold tracking-[0.06em] gold-text"
                style={{ filter: "drop-shadow(0 2px 10px rgba(0,0,0,0.85))" }}
              >
                {modal.event.title}
              </h3>
              <ModalTitleFlourish />
              <p
                className="mt-2.5 font-serif-text italic text-[19px] sm:text-[21px] text-[#f4e2b8]"
                style={{ textShadow: "0 2px 10px rgba(0,0,0,0.85)" }}
              >
                {modal.event.dateDisplay}
              </p>

              <div
                className={`mx-auto mt-5 grid gap-3 ${
                  modal.event.sessions.length > 1 ? "max-w-[600px] sm:grid-cols-2" : "max-w-[520px] grid-cols-1"
                }`}
              >
                {modal.event.sessions.map((s) => (
                  <div
                    key={s.label}
                    className="relative flex min-h-[108px] sm:min-h-[120px] flex-col items-center justify-center overflow-hidden rounded-xl px-8 py-5"
                  >
                    <img
                      src="/assets/akad/card_time.webp"
                      alt=""
                      aria-hidden
                      className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                      style={{ filter: "brightness(0.66) contrast(1.12) saturate(1.15)" }}
                    />
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "radial-gradient(ellipse 82% 72% at 50% 50%, rgba(20,11,5,0.46) 0%, rgba(20,11,5,0.12) 100%)",
                      }}
                    />
                    <div
                      className="relative z-10 font-serif-display text-[10px] sm:text-[11px] tracking-[0.22em] text-[#ecd090] uppercase"
                      style={{ textShadow: "0 1px 8px rgba(0,0,0,0.88)" }}
                    >
                      {s.label}
                    </div>
                    <div
                      className="relative z-10 mt-1.5 font-serif-text text-[18px] sm:text-[20px] text-[#fff1cf]"
                      style={{ textShadow: "0 2px 10px rgba(0,0,0,0.9)" }}
                    >
                      {s.time}
                    </div>
                  </div>
                ))}
              </div>

              <div className="relative mx-auto mt-4 flex min-h-[144px] sm:min-h-[164px] max-w-[520px] flex-col items-center justify-center overflow-hidden rounded-xl px-8 py-6">
                <img
                  src="/assets/akad/card_venue.webp"
                  alt=""
                  aria-hidden
                  className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                  style={{ filter: "brightness(0.66) contrast(1.12) saturate(1.15)" }}
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse 84% 76% at 50% 50%, rgba(20,11,5,0.48) 0%, rgba(20,11,5,0.14) 100%)",
                  }}
                />
                <div
                  className="relative z-10 font-serif-display text-[10px] sm:text-[11px] tracking-[0.24em] text-[#ecd090]/92 uppercase"
                  style={{ textShadow: "0 1px 8px rgba(0,0,0,0.88)" }}
                >
                  Lokasi Acara
                </div>
                <div
                  className="relative z-10 mt-2 font-serif-text text-[19px] sm:text-[21px] font-semibold text-[#fff1cf]"
                  style={{ textShadow: "0 2px 10px rgba(0,0,0,0.9)" }}
                >
                  {modal.event.venueName}
                </div>
                <div
                  className="relative z-10 mt-1 max-w-[360px] font-serif-text text-[15px] sm:text-[16px] leading-snug text-[#f2dfb6]/92"
                  style={{ textShadow: "0 1px 8px rgba(0,0,0,0.9)" }}
                >
                  {modal.event.address}, {modal.event.city}
                </div>
              </div>

              <div className="mt-6 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                <a
                  href={modal.event.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={() => ambientMusic.playHover()}
                  className="tpl-btn-primary"
                >
                  <span className="tpl-btn-primary__inner">Buka Google Maps</span>
                </a>
                <a
                  href={buildGoogleCalendarUrl(modal.event)}
                  target="_blank"
                  rel="noreferrer"
                  onMouseEnter={() => ambientMusic.playHover()}
                  className="tpl-btn-secondary"
                >
                  Google Calendar
                </a>
                <button
                  type="button"
                  onMouseEnter={() => ambientMusic.playHover()}
                  onClick={() => downloadIcsFile(modal.event)}
                  className="tpl-btn-secondary cursor-pointer"
                >
                  Simpan (.ics)
                </button>
              </div>
            </div>
          )}

          {/* ---------------- GALLERY MODAL ---------------- */}
          {modal.type === "gallery" && (
            <div>
              <h3 className="text-center font-serif-display text-[25px] sm:text-[30px] font-semibold gold-text">
                Kenangan Angga &amp; Isra
              </h3>
              <ModalTitleFlourish />
              <p className="mt-2 text-center font-serif-text italic text-[16px] text-[#edd8aa]/85">
                Klik foto untuk melihat lebih dekat
              </p>
              {(() => {
                const renderCard = (ph: GalleryPhoto, extraClass = "", imgClass = "") => (
                  <button
                    key={ph.id}
                    type="button"
                    onClick={() => setLightbox(ph)}
                    className={`group relative block w-full overflow-hidden rounded-xl border border-[#e0be76]/45 bg-[#120905] shadow-[0_8px_24px_rgba(0,0,0,0.5)] cursor-pointer ${extraClass}`}
                  >
                    <img
                      src={ph.src}
                      alt={ph.caption}
                      loading="lazy"
                      className={`block w-full object-cover transition duration-700 group-hover:scale-105 ${imgClass}`}
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/82 via-black/32 to-transparent p-2.5 text-left opacity-0 transition group-hover:opacity-100">
                      <span className="font-serif-text italic text-[13px] text-[#f5e3ba]">
                        {ph.caption}
                      </span>
                    </div>
                  </button>
                );

                const galleryPhotos = gallery && gallery.length > 0 ? gallery : WEDDING.gallery;
                const [featured, ...rest] = galleryPhotos;
                const coupleTrio = rest.slice(0, 3);
                const soloPair = rest.slice(3, 5);

                if (
                  galleryPhotos.length === 6 &&
                  featured &&
                  featured.aspect === "landscape" &&
                  coupleTrio.length === 3 &&
                  soloPair.length === 2
                ) {
                  return (
                    <div className="mt-6 space-y-3 sm:space-y-4">
                      {/* Row 1: Featured landscape banner */}
                      {renderCard(featured, "mx-auto max-w-[720px]", "aspect-[3/2] max-h-[400px] object-[50%_20%]")}
                      {/* Row 2: Three couple portraits */}
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                        {coupleTrio.map((ph, idx) =>
                          renderCard(
                            ph,
                            idx === 2 ? "col-span-2 mx-auto w-[62%] sm:col-span-1 sm:w-full" : "",
                            "aspect-[2/3] object-top",
                          ),
                        )}
                      </div>
                      {/* Row 3: Balanced solo pair (Angga & Isra) */}
                      <div className="mx-auto grid grid-cols-2 gap-3 sm:w-[68%] sm:gap-4">
                        {soloPair.map((ph) => renderCard(ph, "", "aspect-[2/3] object-top"))}
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="mt-6 columns-2 gap-3 sm:columns-3 sm:gap-4 [column-fill:_balance]">
                    {galleryPhotos.map((ph) => renderCard(ph, "mb-3 sm:mb-4 break-inside-avoid", "h-auto"))}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ---------------- RSVP & WISHES MODAL ---------------- */}
          {modal.type === "rsvp" && (
            <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
              <form onSubmit={handleRsvp} className="space-y-4">
                <div className="text-center md:text-left">
                  <h3 className="font-serif-display text-[22px] sm:text-[24px] font-semibold gold-text">
                    Konfirmasi Kehadiran
                  </h3>
                </div>
                <div>
                  <label className="block font-serif-display text-[10px] tracking-[0.2em] text-[#e8c67a] uppercase mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Masukkan nama Anda"
                    required
                    className="w-full resize-none rounded-xl border border-[#d8b068]/40 bg-[#1a0f07]/75 px-4 py-2.5 font-serif-text text-[16px] text-[#f5e3ba] placeholder-[#c9ae78]/45 focus:border-[#f0d084] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-serif-display text-[10px] tracking-[0.2em] text-[#e8c67a] uppercase mb-1.5">
                      Kehadiran
                    </label>
                    <select
                      value={attendance}
                      onChange={(e) => setAttendance(e.target.value as "hadir" | "berhalangan" | "ragu")}
                      className="w-full rounded-xl border border-[#d8b068]/40 bg-[#1a0f07]/85 px-3 py-2.5 font-serif-text text-[16px] text-[#f5e3ba] focus:border-[#f0d084] focus:outline-none"
                    >
                      <option value="hadir">Hadir</option>
                      <option value="ragu">Masih Ragu</option>
                      <option value="berhalangan">Berhalangan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-serif-display text-[10px] tracking-[0.2em] text-[#e8c67a] uppercase mb-1.5">
                      Jumlah Tamu
                    </label>
                    <select
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#d8b068]/40 bg-[#1a0f07]/85 px-3 py-2.5 font-serif-text text-[16px] text-[#f5e3ba] focus:border-[#f0d084] focus:outline-none"
                    >
                      {[1, 2, 3, 4].map((n) => (
                        <option key={n} value={n}>{n} Orang</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-serif-display text-[10px] tracking-[0.2em] text-[#e8c67a] uppercase mb-1.5">
                    Ucapan &amp; Doa
                  </label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tuliskan doa terbaik untuk Angga & Isra..."
                    required
                    className="w-full resize-none rounded-xl border border-[#d8b068]/40 bg-[#1a0f07]/75 px-4 py-2.5 font-serif-text text-[16px] text-[#f5e3ba] placeholder-[#c9ae78]/45 focus:border-[#f0d084] focus:outline-none"
                  />
                </div>
                <button type="submit" className="tpl-btn-primary w-full cursor-pointer">
                  <span className="tpl-btn-primary__inner w-full">
                    {submitted ? "Terima Kasih — Terkirim ✓" : "Kirim Konfirmasi & Doa"}
                  </span>
                </button>
              </form>

              <div className="flex flex-col">
                <h3 className="font-serif-display text-[22px] sm:text-[24px] font-semibold gold-text mb-4 text-center md:text-left">
                  Doa &amp; Ucapan ({wishes.length})
                </h3>
                <div className="max-h-[340px] space-y-3 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {wishes.length === 0 ? (
                    <div className="relative overflow-hidden rounded-xl px-8 py-8 text-center">
                      <img
                        src="/assets/akad/card_venue.webp"
                        alt=""
                        aria-hidden
                        className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                        style={{ filter: "brightness(0.62) contrast(1.12) saturate(1.12)" }}
                      />
                      <p className="relative z-10 font-serif-text italic text-[15px] text-[#f2dfba]/82">
                        Belum ada ucapan. Jadilah yang pertama mengirimkan doa restu.
                      </p>
                    </div>
                  ) : (
                    wishes.map((w) => (
                      <div
                        key={w.id}
                        className="relative overflow-hidden rounded-xl px-8 py-6"
                      >
                        <img
                          src="/assets/akad/card_venue.webp"
                          alt=""
                          aria-hidden
                          className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                          style={{ filter: "brightness(0.62) contrast(1.12) saturate(1.12)" }}
                        />
                        <div className="relative z-10">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-serif-display text-[12px] tracking-[0.08em] text-[#fff0ca]">
                              {w.name}
                            </span>
                            <span className="rounded-full border border-[#e6c478]/45 bg-[#1b0f07]/55 px-2.5 py-0.5 font-serif-display text-[8px] tracking-[0.16em] text-[#f0d592] uppercase">
                              {w.attendance === "hadir" ? "Hadir" : w.attendance === "ragu" ? "Ragu" : "Absen"}
                            </span>
                          </div>
                          <p className="mt-2 font-serif-text text-[15px] leading-relaxed text-[#f2dfba]/92">
                            {w.message}
                          </p>
                          <div className="mt-1.5 font-serif-text italic text-[12px] text-[#e0c48a]/72">
                            {formatWishTime(w.createdAt)}
                          </div>
                          <div className="mt-1 text-[10px] tracking-[0.12em] text-[#d8b46b]/70 uppercase">
                            {invitationCode === "202" ? "Kediaman Mempelai Wanita" : "Kediaman Mempelai Pria"}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ---------------- GIFT / TANDA KASIH MODAL ---------------- */}
          {modal.type === "gift" && (
            <div className="text-center">
              <h3 className="font-serif-display text-[26px] sm:text-[32px] font-semibold gold-text">
                Tanda Kasih
              </h3>
              <ModalTitleFlourish />
              <p className="mx-auto mt-2.5 max-w-[460px] font-serif-text italic text-[16px] text-[#eddab2]/88">
                Doa restu Anda merupakan karunia terbesar bagi kami. Apabila berkenan memberikan tanda kasih, dapat disampaikan melalui:
              </p>
              <div className="mx-auto mt-4 grid max-w-[540px] gap-3">
                {(gifts && gifts.length > 0
                  ? gifts
                  : invitationCode === "202"
                    ? [WEDDING.gifts.find((g) => g.id === "seabank")!, WEDDING.gifts.find((g) => g.id === "ewallet")!]
                    : [WEDDING.gifts.find((g) => g.id === "mandiri")!, WEDDING.gifts.find((g) => g.id === "ewallet")!]
                ).map((g) => (
                  <div
                    key={g.id}
                    className="relative flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 overflow-hidden rounded-xl px-7 py-3.5 sm:px-8 sm:py-5 text-center sm:text-left"
                  >
                    <img
                      src="/assets/akad/card_time.webp"
                      alt=""
                      aria-hidden
                      className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                      style={{ filter: "brightness(0.66) contrast(1.12) saturate(1.15)" }}
                    />
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "radial-gradient(ellipse 84% 76% at 50% 50%, rgba(20,11,5,0.44) 0%, rgba(20,11,5,0.12) 100%)",
                      }}
                    />
                    <div className="relative z-10 px-4 sm:px-0">
                      <div
                        className="mx-auto max-w-[230px] sm:max-w-[300px] font-serif-display text-[9.5px] sm:text-[10.5px] leading-snug tracking-[0.16em] text-[#ecd090] uppercase"
                        style={{ textShadow: "0 1px 8px rgba(0,0,0,0.88)" }}
                      >
                        {g.bankName}
                      </div>
                      <div
                        className="mt-1 font-serif-display text-[19px] sm:text-[22px] tracking-[0.09em] text-[#fff1cf] tabular-nums"
                        style={{ textShadow: "0 2px 10px rgba(0,0,0,0.9)" }}
                      >
                        {g.accountNumber}
                      </div>
                      <div
                        className="mt-0.5 font-serif-text text-[15px] text-[#f0dcb4]/88"
                        style={{ textShadow: "0 1px 8px rgba(0,0,0,0.88)" }}
                      >
                        a.n. {g.accountHolder}
                      </div>
                    </div>
                    <button
                      type="button"
                      onMouseEnter={() => ambientMusic.playHover()}
                      onClick={() => copyText(g.id, g.accountNumber)}
                      className="tpl-btn-secondary relative z-10 cursor-pointer shrink-0 !min-w-0 !px-5 !py-2"
                    >
                      {copiedId === g.id ? "Tersalin ✓" : "Salin Nomor"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Shared Luxury Modal Button Styles matching user template */}
      <style>{`
        .tpl-btn-primary {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 4px;
          border-radius: 9999px;
          overflow: hidden;
          background: linear-gradient(180deg, rgba(246,216,144,0.9) 0%, rgba(196,152,74,0.75) 50%, rgba(238,202,124,0.88) 100%);
          box-shadow: 0 10px 28px rgba(0,0,0,0.52), 0 0 22px rgba(242,198,108,0.28);
          transition: transform 0.35s cubic-bezier(0.2,0.8,0.2,1), filter 0.35s;
        }
        .tpl-btn-primary:hover { transform: translateY(-2px) scale(1.025); filter: brightness(1.08); }
        .tpl-btn-primary__inner {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 40px;
          min-width: 210px;
          padding: 0 28px;
          border-radius: 9999px;
          border: 1px solid rgba(82,52,16,0.52);
          background: linear-gradient(180deg, #f3dc9e 0%, #dfc078 46%, #c69a4a 100%);
          font-family: var(--font-cinzel), serif;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #2c1a08;
          white-space: nowrap;
        }
        .tpl-btn-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 40px;
          min-width: 170px;
          padding: 0 24px;
          border-radius: 9999px;
          border: 1px solid rgba(227,192,118,0.52);
          background: linear-gradient(180deg, rgba(66,48,30,0.82) 0%, rgba(36,24,13,0.9) 52%, rgba(56,39,23,0.82) 100%);
          box-shadow: 0 6px 18px rgba(0,0,0,0.45), 0 0 14px rgba(240,198,112,0.14), inset 0 1px 0 rgba(255,236,184,0.34);
          font-family: var(--font-cinzel), serif;
          font-size: 10.5px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #f5e2b5;
          white-space: nowrap;
          transition: transform 0.3s, filter 0.3s, border-color 0.3s;
        }
        .tpl-btn-secondary:hover {
          transform: translateY(-1.5px);
          filter: brightness(1.12);
          border-color: rgba(248,224,164,0.8);
        }
      `}</style>

      {/* Lightbox for Gallery */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/92 p-4"
          onClick={() => setLightbox(null)}
        >
          <img
            src={lightbox.src}
            alt={lightbox.caption}
            className="max-h-[80dvh] max-w-[92vw] rounded-2xl border border-[#d8b068]/35 object-contain shadow-2xl"
          />
          <p className="mt-4 font-serif-text italic text-[17px] text-[#f2dba6]">
            {lightbox.caption}
          </p>
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="mt-3 rounded-full border border-[#d8b068]/45 px-5 py-1.5 font-serif-display text-[10px] tracking-[0.22em] text-[#f0d89d] uppercase cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}
    </div>
  );
}
