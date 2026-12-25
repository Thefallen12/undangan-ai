"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { anim, clamp, flags, input } from "./engine";
import { getLayout } from "./layout";
import { loadAssets, type Assets } from "./assets";
import Overlay, { type OverlayHandle } from "./Overlay";

const HeroCanvas = dynamic(() => import("./Scene"), { ssr: false });

type Props = { onOpen?: () => void; guestName?: string | null };

function useViewport() {
  const [vp, setVp] = useState({ w: 1600, h: 900 });
  useEffect(() => {
    const f = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return vp;
}

export default function WeddingHero({ onOpen, guestName }: Props) {
  const vp = useViewport();
  const [assets, setAssets] = useState<Assets | null>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [opening, setOpening] = useState(false);
  const [gone, setGone] = useState(false);
  const [guest, setGuest] = useState<string | null>(guestName ?? null);
  const overlay = useRef<OverlayHandle>(null);
  const rootEl = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const mobile = useMemo(
    () => (typeof window !== "undefined" ? window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768 : false),
    [],
  );
  const aspect = vp.w / vp.h;
  const layout = useMemo(() => getLayout(aspect), [aspect]);

  // guest name from ?to=Nama+Tamu
  useEffect(() => {
    if (guestName) return;
    const to = new URLSearchParams(window.location.search).get("to");
    if (to && to.trim()) setGuest(to.trim().replace(/\s+/g, " ").slice(0, 60));
  }, [guestName]);

  // preload assets
  useEffect(() => {
    flags.mobile = mobile;
    flags.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alive = true;
    loadAssets((p) => alive && setProgress(p)).then((a) => alive && setAssets(a));
    return () => { alive = false; };
  }, [mobile]);

  // pointer + gyro input
  useEffect(() => {
    const move = (e: PointerEvent) => {
      input.tx = (e.clientX / window.innerWidth) * 2 - 1;
      input.ty = -((e.clientY / window.innerHeight) * 2 - 1);
      input.active = true;
      input.touchLike = e.pointerType !== "mouse";
      input.lastMove = performance.now();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") setTimeout(() => { if (performance.now() - input.lastMove > 500) input.active = false; }, 700);
    };
    const leave = () => { input.active = false; };
    let asked = false;
    const ask = async () => {
      if (asked) return;
      asked = true;
      const DO = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
      try { if (DO?.requestPermission) await DO.requestPermission(); } catch { /* denied */ }
    };
    const orient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      input.gx = clamp(e.gamma / 32, -1, 1) * 0.55;
      input.gy = clamp((e.beta - 55) / 32, -1, 1) * -0.4;
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("pointerdown", ask, { once: true });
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

  // choreographed entrance
  const onReady = useCallback(() => setReady(true), []);
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    const items = getLayout(1.78).items;
    const R = anim.reveal;
    for (const k of [...items.map((i) => i.id)]) R[k] = 0;
    if (flags.reduced) {
      Object.assign(anim, { haze: 0, blur: 0, zoom: 1, couple: 1, particles: 1 });
      items.forEach((i) => (R[i.id] = 1));
      overlay.current?.reveal();
      return;
    }
    const tl = gsap.timeline();
    tl.to(anim, { haze: 0, duration: 3.6, ease: "power2.out" }, 0)
      .to(anim, { blur: 0, duration: 3.1, ease: "power2.out" }, 0.1)
      .to(anim, { zoom: 1, duration: 4.2, ease: "expo.out" }, 0);
    for (const it of items) {
      if (it.kind === "couple") continue;
      tl.to(R, { [it.id]: 1, duration: 2.5, ease: "power3.out" }, it.delay);
    }
    tl.to(R, { couple: 1, duration: 1.2, ease: "power1.out" }, 1.0)
      .to(anim, { couple: 1, duration: 3.4, ease: "power2.inOut" }, 1.05)
      .to(anim, { particles: 1, duration: 3.8, ease: "power1.inOut" }, 1.0)
      .add(() => overlay.current?.reveal(), 1.5);
  }, [ready]);

  const open = useCallback(() => {
    if (opening) return;
    setOpening(true);
    overlay.current?.hide(0.9);
    const tl = gsap.timeline();
    tl.to(anim, { push: 1, duration: flags.reduced ? 0.6 : 2.7, ease: "power3.inOut" }, 0)
      .to(anim, { fade: 1, duration: 0.7, ease: "power2.in" }, flags.reduced ? 0.2 : 2.0)
      .add(() => {
        onOpen?.();
        setGone(true);
      });
  }, [opening, onOpen]);

  if (gone) return null;

  const L = layout.mode === "landscape";
  const stageW = L ? Math.min(vp.w, (vp.h * 16) / 9) : vp.w;
  const stageH = L ? stageW * (9 / 16) : vp.h;

  return (
    <div ref={rootEl} className="fixed inset-0 overflow-hidden bg-[#1a0708]" style={{ touchAction: "none" }}>
      {assets && <HeroCanvas assets={assets} mobile={mobile} onReady={onReady} />}
      {assets && (
        <Overlay
          ref={overlay}
          mode={layout.mode}
          sw={stageW}
          sh={stageH}
          titleY={layout.titleY}
          guest={guest}
          disabled={opening || !ready}
          onOpen={open}
        />
      )}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#1a0708] transition-opacity duration-1000"
        style={{ opacity: ready ? 0 : 1 }}
      >
        <div className="flex flex-col items-center gap-5">
          <div className="gold-text font-script text-5xl">A &amp; I</div>
          <div className="h-px w-40 overflow-hidden bg-[#d6b06a]/20">
            <div className="h-full bg-[#d6b06a]" style={{ width: `${Math.round(progress * 100)}%`, transition: "width .3s" }} />
          </div>
        </div>
      </div>
    </div>
  );
}

