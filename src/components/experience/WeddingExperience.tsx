"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { anim, clamp, flags, input } from "@/components/hero/engine";
import { getLayout } from "@/components/hero/layout";
import { loadAssets, type Assets } from "@/components/hero/assets";
import Overlay, { type OverlayHandle } from "@/components/hero/Overlay";
import { ambientMusic } from "@/lib/audio";
import { WEDDING, type EventDetail, type GalleryPhoto, type GiftAccount, type OpeningPhotoConfig, type PersonProfile, type WishEntry } from "@/data/wedding";
import { expState, type SectionId } from "./state";
import CinematicLoader from "./CinematicLoader";
import PersistentChrome from "./PersistentChrome";
import OpeningSlide, { type OpeningSlideHandle } from "./overlays/OpeningSlide";
import CrystalHUD from "./overlays/CrystalHUD";
import GatewayHUD from "./overlays/GatewayHUD";
import CarouselHUD, { type SlideAction } from "./overlays/CarouselHUD";
import Modals, { type ModalState } from "./overlays/Modals";
import TunnelTransition from "./TunnelTransition";

const GalleryCanvas = dynamic(() => import("./GalleryCanvas"), { ssr: false });

function useViewport() {
  const [vp, setVp] = useState({ w: 1600, h: 900 });
  useEffect(() => {
    const f = () => {
      const vv = window.visualViewport;
      setVp({
        w: Math.round(vv?.width ?? window.innerWidth),
        h: Math.round(vv?.height ?? window.innerHeight),
      });
    };
    f();
    window.addEventListener("resize", f);
    window.addEventListener("orientationchange", f);
    window.visualViewport?.addEventListener("resize", f);
    return () => {
      window.removeEventListener("resize", f);
      window.removeEventListener("orientationchange", f);
      window.visualViewport?.removeEventListener("resize", f);
    };
  }, []);
  return vp;
}

// Smooth radial atmospheric background per section inside the 95vw x 95vh rounded frame
const SECTION_BG = [
  "radial-gradient(ellipse at 72% 18%, rgba(88,46,24,0.0) 0%, rgba(20,6,5,0.0) 100%)",
  "radial-gradient(ellipse at 50% 18%, rgba(112,76,34,0.42) 0%, rgba(36,22,10,0.92) 55%, rgba(16,9,4,0.98) 100%)",
  "radial-gradient(ellipse at 68% 24%, rgba(168,116,52,0.52) 0%, rgba(82,48,20,0.68) 46%, rgba(22,12,6,0.92) 100%)",
  "radial-gradient(ellipse at 70% 24%, rgba(138,126,88,0.50) 0%, rgba(76,62,48,0.68) 48%, rgba(22,16,12,0.92) 100%)",
  "radial-gradient(ellipse at 50% 48%, rgba(118,78,36,0.44) 0%, rgba(44,26,12,0.80) 55%, rgba(12,7,4,0.96) 100%)",
  "radial-gradient(ellipse at 50% 46%, rgba(102,70,32,0.42) 0%, rgba(34,21,10,0.82) 56%, rgba(10,6,3,0.96) 100%)",
];

export default function WeddingExperience({
  initialGuest,
  initialGuestLocation,
  invitationDate,
  invitationTargetIso,
  invitationCode = "201",
  initialWishes,
  initialGifts,
  initialGallery,
  openingPhotos,
  bgmUrl,
  dbEvents,
}: {
  initialGuest?: string | null;
  initialGuestLocation?: string | null;
  invitationDate?: { display: string; short: string };
  invitationTargetIso?: string;
  invitationCode?: "201" | "202";
  initialWishes?: WishEntry[];
  initialGifts?: GiftAccount[];
  initialGallery?: GalleryPhoto[];
  openingPhotos?: OpeningPhotoConfig[];
  bgmUrl?: string;
  dbEvents?: EventDetail[];
} = {}) {
  const vp = useViewport();
  const [assets, setAssets] = useState<Assets | null>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [loaderDone, setLoaderDone] = useState(false);
  const [section, setSection] = useState<SectionId>(0);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [modal, setModal] = useState<ModalState>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [showMusic, setShowMusic] = useState(false);
  const [guest, setGuest] = useState<string | null>(initialGuest ?? null);
  const [guestLocation, setGuestLocation] = useState<string | null>(initialGuestLocation ?? null);
  const [tunnel, setTunnel] = useState({ active: false, sequence: 0 });

  const heroOverlay = useRef<OverlayHandle>(null);
  const openingRef = useRef<OpeningSlideHandle>(null);
  const heroRevealed = useRef(false);
  const lastStepAt = useRef(0);
  const touchStartY = useRef<number | null>(null);
  const tunnelTimeout = useRef<number | null>(null);
  const sectionTimeout = useRef<number | null>(null);
  const transitionLock = useRef(false);
  const [pulseGroomProfile, setPulseGroomProfile] = useState(false);

  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const detect = () =>
      setMobile(window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768);
    detect();
    window.addEventListener("resize", detect);
    return () => window.removeEventListener("resize", detect);
  }, []);
  const layout = useMemo(() => getLayout(vp.w / vp.h), [vp.w, vp.h]);

  const brideFirst = invitationCode === "202";
  useEffect(() => {
    expState.brideFirst = brideFirst;
  }, [brideFirst]);

  // Apply dynamic per-sender BGM URL configured via Dashboard (/angga-isra/lagu)
  useEffect(() => {
    ambientMusic.setBgmUrl(bgmUrl);
  }, [bgmUrl]);

  // Sync verified guest name & location strictly from PostgreSQL (never show raw random token)
  useEffect(() => {
    setGuest(initialGuest ?? null);
    setGuestLocation(initialGuestLocation ?? null);
  }, [initialGuest, initialGuestLocation]);

  // Preload ALL WebGL assets exactly once on mount
  useEffect(() => {
    const isMob = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
    flags.mobile = isMob;
    flags.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alive = true;
    loadAssets((p) => alive && setProgress(p)).then((a) => alive && setAssets(a));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    return () => ambientMusic.dispose();
  }, []);

  useEffect(() => {
    return () => {
      if (tunnelTimeout.current !== null) window.clearTimeout(tunnelTimeout.current);
      if (sectionTimeout.current !== null) window.clearTimeout(sectionTimeout.current);
    };
  }, []);

  // Sync modal lock state & subtle audio ducking
  useEffect(() => {
    expState.modalOpen = modal !== null;
    ambientMusic.setDucked(modal !== null);
    if (!modal) {
      // Smoothly pull camera back out of crystal when closing modal
      gsap.to(expState, { groomZoom: 0, brideZoom: 0, duration: 0.9, ease: "power3.out" });
    }
  }, [modal]);

  // Pointer + device gyroscope tracking
  useEffect(() => {
    const move = (e: PointerEvent) => {
      input.tx = (e.clientX / window.innerWidth) * 2 - 1;
      input.ty = -((e.clientY / window.innerHeight) * 2 - 1);
      input.active = true;
      input.touchLike = e.pointerType !== "mouse";
      input.lastMove = performance.now();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        window.setTimeout(() => {
          if (performance.now() - input.lastMove > 500) input.active = false;
        }, 700);
      }
    };
    const leave = () => {
      input.active = false;
    };
    const orient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      input.gx = clamp(e.gamma / 32, -1, 1) * 0.55;
      input.gy = clamp((e.beta - 55) / 32, -1, 1) * -0.4;
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("pointerup", up);
    document.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    if (mobile) window.addEventListener("deviceorientation", orient);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("pointerup", up);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
      window.removeEventListener("deviceorientation", orient);
    };
  }, [mobile]);

  // Start hero entrance choreography right as the loading emblem disintegrates
  const triggerHeroEntrance = useCallback(() => {
    if (heroRevealed.current) return;
    heroRevealed.current = true;
    expState.heroStarted = true;
    const items = getLayout(1.78).items;
    const R = anim.reveal;
    for (const k of items.map((i) => i.id)) R[k] = 0;

    if (flags.reduced) {
      Object.assign(anim, { haze: 0, blur: 0, zoom: 1, couple: 1, particles: 1 });
      items.forEach((i) => (R[i.id] = 1));
      heroOverlay.current?.reveal();
      return;
    }

    const tl = gsap.timeline();
    tl.to(anim, { haze: 0, duration: 2.8, ease: "power2.out" }, 0)
      .to(anim, { blur: 0, duration: 2.5, ease: "power2.out" }, 0.05)
      .to(anim, { zoom: 1, duration: 3.4, ease: "expo.out" }, 0);
    for (const it of items) {
      if (it.kind === "couple") continue;
      tl.to(R, { [it.id]: 1, duration: 2.1, ease: "power3.out" }, it.delay * 0.72);
    }
    tl.to(R, { couple: 1, duration: 1.0, ease: "power1.out" }, 0.6)
      .to(anim, { couple: 1, duration: 2.6, ease: "power2.inOut" }, 0.65)
      .to(anim, { particles: 1, duration: 3.0, ease: "power1.inOut" }, 0.55)
      .add(() => heroOverlay.current?.reveal(), 1.05);
  }, []);

  const handleLoaderComplete = useCallback(() => {
    setLoaderDone(true);
    triggerHeroEntrance();
  }, [triggerHeroEntrance]);

  // Discrete section transition (one deliberate scroll gesture = one step!)
  const goToSection = useCallback((next: SectionId, fromOpenButton = false) => {
    if (tunnelTimeout.current !== null || transitionLock.current) return;
    const clamped = clamp(next, 0, 5) as SectionId;
    const prev = expState.targetSection;

    // Continuous silky-smooth zoom-into-center-of-photo -> slow gentle reveal of Section 201
    // IDENTICAL for wheel scroll, touch swipe, dot click, hint button, and direct click on slot4!
    if (prev === 1 && clamped === 2) {
      transitionLock.current = true;
      lastStepAt.current = performance.now();
      if (ambientMusic.isPlaying()) ambientMusic.playTransition(1.35);
      // Pre-stage Section 201 3D spring smoothly behind the morph layer
      expState.targetSection = 2;

      openingRef.current?.playToGroom({
        onMorphPeak: () => {
          setSection(2);
        },
        onComplete: () => {
          transitionLock.current = false;
          setPulseGroomProfile(true);
          window.setTimeout(() => setPulseGroomProfile(false), 3000);
        },
      });
      return;
    }

    // Smooth reversible slow return: from ANY section >= 2 (201, 202, Gerbang, Acara) back to Slide 2
    // Guarantees ZERO missing components regardless of whether scrolled up or jumped via chapter dots!
    if (prev >= 2 && clamped === 1) {
      transitionLock.current = true;
      lastStepAt.current = performance.now();
      if (ambientMusic.isPlaying()) ambientMusic.playTransition(1.15);
      expState.targetSection = 1;
      setSection(1);
      openingRef.current?.restoreFromGroom();
      window.setTimeout(() => {
        transitionLock.current = false;
      }, 1250);
      return;
    }

    expState.targetSection = clamped;

    if (clamped > 0) {
      heroOverlay.current?.hide(0.65);
      setShowMusic(true);
      if (fromOpenButton) {
        ambientMusic.start();
        setMusicPlaying(true);
        ambientMusic.playModalOpen();
      }
    } else {
      window.setTimeout(() => heroOverlay.current?.reveal(), 380);
    }

    if (clamped !== prev && ambientMusic.isPlaying()) {
      const enteringGateway = clamped === 4 || prev === 4;
      ambientMusic.playTransition(enteringGateway ? 1.25 : 0.85);
    }

    setTunnel((current) => ({ active: true, sequence: current.sequence + 1 }));
    sectionTimeout.current = window.setTimeout(() => setSection(clamped), 520);
    tunnelTimeout.current = window.setTimeout(() => {
      setTunnel((current) => ({ ...current, active: false }));
      tunnelTimeout.current = null;
      sectionTimeout.current = null;
    }, 1080);
  }, []);

  // Controlled wheel, touch swipe, and arrow key section navigation
  useEffect(() => {
    const COOLDOWN = 950;
    const step = (dir: 1 | -1) => {
      if (!loaderDone || expState.modalOpen || transitionLock.current) return;
      const now = performance.now();
      if (now - lastStepAt.current < COOLDOWN) return;
      const next = clamp(expState.targetSection + dir, 0, 5) as SectionId;
      if (next === expState.targetSection) return;
      lastStepAt.current = now;
      goToSection(next);
    };

    const onWheel = (e: WheelEvent) => {
      if (!loaderDone || expState.modalOpen) return;
      if (Math.abs(e.deltaY) < 28) return;
      step(e.deltaY > 0 ? 1 : -1);
    };
    const onTouchStart = (e: TouchEvent) => {
      if (!loaderDone || expState.modalOpen) return;
      touchStartY.current = e.touches[0].clientY;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (touchStartY.current === null || !loaderDone || expState.modalOpen) return;
      const dy = touchStartY.current - e.changedTouches[0].clientY;
      touchStartY.current = null;
      if (Math.abs(dy) > 55) step(dy > 0 ? 1 : -1);
    };
    const onKey = (e: KeyboardEvent) => {
      if (!loaderDone || expState.modalOpen) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") step(1);
      if (e.key === "ArrowUp" || e.key === "PageUp") step(-1);
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("keydown", onKey);
    };
  }, [loaderDone, goToSection]);

  // Smooth morph transition for the 3D Particle Carousel
  const selectCarouselSlide = useCallback((nextIdx: number) => {
    const clean = ((nextIdx % 3) + 3) % 3;
    if (clean === expState.carouselIndex) return;
    expState.carouselFrom = expState.carouselIndex;
    expState.carouselTo = clean;
    expState.carouselIndex = clean;
    setCarouselIdx(clean);
    gsap.fromTo(
      expState,
      { carouselMorph: 0 },
      { carouselMorph: 1, duration: 1.65, ease: "power2.inOut", overwrite: true },
    );
    ambientMusic.playCarouselMorph();
  }, []);

  // Crystal zoom + Profile modal
  const openCrystalProfile = useCallback((person: PersonProfile) => {
    ambientMusic.playModalOpen();
    const target = person.id === "groom" ? "groomZoom" : "brideZoom";
    gsap.to(expState, { [target]: 1, duration: 0.85, ease: "power3.inOut" });
    window.setTimeout(() => setModal({ type: "profile", person }), 280);
  }, []);

  const handleCrystalClick = useCallback(
    (who: "groom" | "bride") => {
      import("@/data/wedding").then(({ WEDDING }) => {
        openCrystalProfile(who === "groom" ? WEDDING.groom : WEDDING.bride);
      });
    },
    [openCrystalProfile],
  );

  const handleCarouselAction = useCallback((action: SlideAction) => {
    ambientMusic.playModalOpen();
    if (action.type === "event") setModal({ type: "event", event: action.event });
    else if (action.type === "gallery") setModal({ type: "gallery" });
    else if (action.type === "rsvp") setModal({ type: "rsvp" });
    else setModal({ type: "gift" });
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicPlaying(ambientMusic.toggle());
  }, []);

  const onReady = useCallback(() => setReady(true), []);

  const L = layout.mode === "landscape";
  const stageH = L ? Math.min(vp.h, (vp.w * 9) / 16) : vp.h;
  const stageW = L ? stageH * (16 / 9) : vp.w;
  const framed = section > 0;

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-[#0c0504]"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100dvh", touchAction: "none" }}
    >
      {/* Centered Viewport Container: 100% fullscreen in Hero -> 95% x 95dvh rounded hairline-gold frame */}
      <div
        className="absolute left-1/2 top-1/2 overflow-hidden transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          width: framed ? "min(95%, 95vw)" : "100%",
          height: framed ? "95dvh" : "100dvh",
          transform: "translate(-50%, -50%)",
          borderRadius: framed ? "clamp(18px, 2.2vw, 32px)" : "0px",
          border: framed ? "1px solid rgba(216,176,104,0.34)" : "1px solid rgba(216,176,104,0)",
          boxShadow: framed
            ? "0 30px 100px rgba(0,0,0,0.75), inset 0 0 80px rgba(0,0,0,0.45)"
            : "none",
          background: "#140605",
        }}
      >
        {/* Smoothly evolving atmospheric gradient behind the 3D scene */}
        <div
          className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-1000"
          style={{
            background: SECTION_BG[section],
            opacity: framed ? 1 : 0,
          }}
        />

        {/* Subtle Igloo-style atmospheric depth watermark typography floating far behind the 3D scene */}
        {section > 1 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center overflow-hidden select-none transition-opacity duration-1000"
            style={{ opacity: section === 4 ? 0.045 : 0.075 }}
          >
            <div
              className="whitespace-nowrap font-serif-display font-bold uppercase tracking-[0.22em] text-[#f0d8a2]"
              style={{
                fontSize: "clamp(72px, 14vw, 220px)",
                filter: "blur(5px)",
                transform: section === 3 ? "translateY(-10%)" : section === 5 ? "translateY(-16%)" : "translateY(-6%)",
              }}
            >
              {section === 2
                ? brideFirst
                  ? "ISRA"
                  : "ANGGA"
                : section === 3
                  ? brideFirst
                    ? "ANGGA"
                    : "ISRA"
                  : section === 4
                    ? invitationDate?.short ?? "30 · 01 · 2027"
                    : carouselIdx === 0
                      ? brideFirst
                        ? "AKAD & RESEPSI"
                        : "NGUNDUH MANTU"
                      : carouselIdx === 1
                        ? brideFirst
                          ? "NGUNDUH MANTU"
                          : "AKAD & RESEPSI"
                        : "ANGGA & ISRA"}
            </div>
          </div>
        )}

        {/* Unified single WebGL React Three Fiber Canvas */}
        {assets && (
          <GalleryCanvas
            assets={assets}
            mobile={mobile}
            onReady={onReady}
            onSelectCrystal={handleCrystalClick}
          />
        )}

        {/* Section 0: Preserved Hero Typography & BUKA UNDANGAN */}
        {assets && (
          <div
            className="absolute inset-0 z-10 transition-opacity duration-700"
            style={{
              opacity: section === 0 ? 1 : 0,
              visibility: section === 0 ? "visible" : "hidden",
              pointerEvents: section === 0 ? "auto" : "none",
            }}
          >
            <Overlay
              ref={heroOverlay}
              mode={layout.mode}
              sw={stageW}
              sh={stageH}
              titleY={layout.titleY}
              guest={guest}
              guestLocation={guestLocation}
              invitationDate={invitationDate}
              invitationCode={invitationCode}
              disabled={!loaderDone || section !== 0}
              onOpen={() => goToSection(1, true)}
            />
          </div>
        )}

        {/* Section 1: New Opening Slide — Bismillah & 4-Photo Layered Collage */}
        <OpeningSlide
          ref={openingRef}
          visible={section === 1}
          photos={openingPhotos}
          focusSlotKey={brideFirst ? "slot2" : "slot4"}
          onScrollNext={() => goToSection(2)}
          onClickGroomFrame={() => goToSection(2)}
        />

        {/* Sections 2 & 3: Crystal Editorial Leader Lines & Labels */}
        <CrystalHUD
          active={
            section === 2
              ? brideFirst
                ? "bride"
                : "groom"
              : section === 3
                ? brideFirst
                  ? "groom"
                  : "bride"
                : null
          }
          dateDisplay={invitationDate?.display}
          dateShort={invitationDate?.short}
          pulseProfile={pulseGroomProfile}
          onOpenProfile={openCrystalProfile}
        />

        {/* Section 4: Sacred Gateway Verse & Live Countdown */}
        <GatewayHUD
          visible={section === 4}
          targetDateIso={invitationTargetIso}
          onScrollNext={() => goToSection(5)}
        />

        {/* Section 5: Interactive 3D Particle Carousel Controls */}
        <CarouselHUD
          visible={section === 5}
          index={carouselIdx}
          invitationCode={invitationCode}
          invitationDate={invitationDate}
          dbEvents={dbEvents}
          onSelect={selectCarouselSlide}
          onAction={handleCarouselAction}
          onReturnTop={() => goToSection(0)}
        />

        {/* Persistent Subtle Scroll Hint on Hero */}
        {loaderDone && section === 0 && (
          <button
            type="button"
            onClick={() => goToSection(1, true)}
            aria-label="Gulir ke bawah"
            className="pointer-events-auto absolute bottom-2 left-1/2 -translate-x-1/2 z-20 hidden md:flex items-center gap-1.5 font-serif-display text-[10px] tracking-[0.28em] text-[#f0d89d]/78 uppercase transition hover:text-[#fff1c9] cursor-pointer"
            style={{ textShadow: "0 2px 10px rgba(0,0,0,0.9)" }}
          >
            <span>Scroll</span>
            <span className="animate-bounce">↓</span>
          </button>
        )}
        <TunnelTransition active={tunnel.active} sequence={tunnel.sequence} />
      </div>

      {/* Persistent Ambient Music Toggle & Section Progress Indicator */}
      <PersistentChrome
        section={section}
        frameOpen={framed}
        musicPlaying={musicPlaying}
        showMusic={showMusic}
        brideFirst={brideFirst}
        onJump={(s) => goToSection(s)}
        onToggleMusic={toggleMusic}
      />

      {/* Detail Modals / Drawers with Scroll Lock & KEMBALI */}
      <Modals
        modal={modal}
        invitationCode={invitationCode}
        guestName={guest}
        initialWishes={initialWishes}
        gifts={initialGifts}
        gallery={initialGallery}
        onClose={() => {
          ambientMusic.playModalClose();
          setModal(null);
        }}
      />

      {/* Cinematic Acehnese Pintu Aceh + Javanese Kawung Particle Loading Emblem */}
      {!loaderDone && (
        <CinematicLoader
          progress={progress}
          ready={ready}
          dateShort={invitationDate?.short}
          invitationCode={invitationCode}
          onComplete={handleLoaderComplete}
        />
      )}
    </div>
  );
}
