"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MOMENT_FILTERS,
  MOMENT_FILTER_MAP,
  type MomentFilterId,
  type MomentPhoto,
  type MomentSender,
} from "@/lib/moments-shared";

const MAX_ROLL = 24;

type Props = {
  sender: MomentSender;
  eventLabel: string;
  dateStamp: string;
  initialGuest?: string | null;
};

function drawFilmEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  filterId: MomentFilterId,
  dateStamp: string,
  showStamp: boolean,
) {
  const preset = MOMENT_FILTER_MAP.get(filterId);
  if (!preset) return;

  // Soft warm light leak on left edge for analog disposable feel
  if (preset.lightLeak) {
    const leak = ctx.createLinearGradient(0, 0, w * 0.34, h * 0.25);
    leak.addColorStop(0, "rgba(255, 164, 76, 0.22)");
    leak.addColorStop(0.55, "rgba(255, 128, 52, 0.06)");
    leak.addColorStop(1, "rgba(255, 128, 52, 0)");
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, w, h);
  }

  // Subtle vignette
  if (preset.vignette > 0) {
    const vg = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.32,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.72,
    );
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, `rgba(12,7,3,${preset.vignette})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  // Delicate film grain overlay
  if (preset.grain > 0) {
    const gSize = 160;
    const gCanvas = document.createElement("canvas");
    gCanvas.width = gSize;
    gCanvas.height = gSize;
    const gCtx = gCanvas.getContext("2d");
    if (gCtx) {
      const imgData = gCtx.createImageData(gSize, gSize);
      const data = imgData.data;
      const alpha = Math.round(preset.grain * 255);
      for (let i = 0; i < data.length; i += 4) {
        const v = Math.random() * 255;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = alpha;
      }
      gCtx.putImageData(imgData, 0, 0);
      const pat = ctx.createPattern(gCanvas, "repeat");
      if (pat) {
        ctx.save();
        ctx.globalCompositeOperation = "overlay";
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }
  }

  // Optional vintage quartz date stamp + monogram
  if (showStamp) {
    const pad = Math.round(Math.min(w, h) * 0.045);
    const fontSize = Math.max(14, Math.round(Math.min(w, h) * 0.028));
    ctx.save();
    ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.shadowColor = "rgba(255, 138, 42, 0.72)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "rgba(255, 212, 132, 0.92)";
    ctx.fillText(`A & I · ${dateStamp}`, w - pad, h - pad);
    ctx.restore();
  }
}

export default function DisposableCamera({
  sender,
  eventLabel,
  dateStamp,
  initialGuest,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const storageKey = `ai_roll_used_${sender}`;
  const [guestName, setGuestName] = useState(initialGuest ?? "");
  const [nameConfirmed, setNameConfirmed] = useState(Boolean(initialGuest));
  const [filter, setFilter] = useState<MomentFilterId>("vintage");
  const [showStamp, setShowStamp] = useState(true);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [zoom, setZoom] = useState<1 | 2>(1);
  const [usedCount, setUsedCount] = useState(0);
  const [camError, setCamError] = useState<string | null>(null);
  const [flashPulse, setFlashPulse] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [lastThumb, setLastThumb] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const remaining = Math.max(0, MAX_ROLL - usedCount);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedRoll = Number(window.localStorage.getItem(storageKey) ?? "0");
    if (Number.isFinite(savedRoll) && savedRoll >= 0) setUsedCount(savedRoll);
    if (!initialGuest) {
      const savedName = window.localStorage.getItem("ai_moment_guest");
      if (savedName) {
        setGuestName(savedName);
        setNameConfirmed(true);
      }
    }
  }, [initialGuest, storageKey]);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (nextFacing: "environment" | "user") => {
      stopStream();
      setCamError(null);
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCamError("Browser ini tidak mendukung akses kamera langsung. Silakan gunakan tombol Upload dari Galeri.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: nextFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setCamError("Izin kamera ditolak atau tidak tersedia. Ketuk 'Galeri' untuk memilih foto dari HP Anda.");
      }
    },
    [stopStream],
  );

  useEffect(() => {
    if (!nameConfirmed) return;
    startCamera(facing);
    return () => stopStream();
  }, [nameConfirmed, facing, startCamera, stopStream]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const uploadBlob = async (blob: Blob) => {
    setUploadingCount((c) => c + 1);
    const cleanName = guestName.trim() || "Tamu";
    try {
      const fd = new FormData();
      fd.set("file", blob, `cam-${Date.now()}.jpg`);
      fd.set("sender", sender);
      fd.set("guestName", cleanName);
      fd.set("filter", filter);

      const res = await fetch("/api/moments", { method: "POST", body: fd });
      const data = (await res.json()) as { ok?: boolean; error?: string; photo?: MomentPhoto };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Upload gagal");
      }
      const nextUsed = usedCount + 1;
      setUsedCount(nextUsed);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(storageKey, String(nextUsed));
      }
      if (data.photo?.src) setLastThumb(data.photo.src);
      showToast("Tersimpan di album bersama ✓");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal upload foto.");
    } finally {
      setUploadingCount((c) => Math.max(0, c - 1));
    }
  };

  const handleCapture = async () => {
    if (remaining <= 0) {
      showToast("Jatah 24 foto sudah habis! Lihat hasilnya di Album.");
      return;
    }
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      showToast("Kamera belum siap.");
      return;
    }

    setFlashPulse(true);
    window.setTimeout(() => setFlashPulse(false), 180);

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    // Apply digital zoom crop (1x or 2x) centered
    const cropW = vw / zoom;
    const cropH = vh / zoom;
    const sx = (vw - cropW) / 2;
    const sy = (vh - cropH) / 2;

    const MAX_DIM = 1280;
    const scale = Math.min(1, MAX_DIM / Math.max(cropW, cropH));
    const outW = Math.max(1, Math.round(cropW * scale));
    const outH = Math.max(1, Math.round(cropH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const preset = MOMENT_FILTER_MAP.get(filter);
    if (preset && preset.css !== "none") ctx.filter = preset.css;
    if (facing === "user") {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, outW, outH);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.filter = "none";

    drawFilmEffects(ctx, outW, outH, filter, dateStamp, showStamp);

    const previewUrl = canvas.toDataURL("image/jpeg", 0.5);
    setLastThumb(previewUrl);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (blob) void uploadBlob(blob);
  };

  const handleGalleryPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Gagal membaca foto."));
        el.src = objUrl;
      });
      const MAX_DIM = 1280;
      const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
      const outW = Math.max(1, Math.round(img.naturalWidth * scale));
      const outH = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const preset = MOMENT_FILTER_MAP.get(filter);
      if (preset && preset.css !== "none") ctx.filter = preset.css;
      ctx.drawImage(img, 0, 0, outW, outH);
      ctx.filter = "none";
      drawFilmEffects(ctx, outW, outH, filter, dateStamp, showStamp);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.85),
      );
      if (blob) await uploadBlob(blob);
    } finally {
      URL.revokeObjectURL(objUrl);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const preset = MOMENT_FILTER_MAP.get(filter) ?? MOMENT_FILTERS[0];
  const albumHref = `/momen?code=${sender}`;

  if (!nameConfirmed) {
    return (
      <main
        className="admin-shell flex min-h-dvh items-center justify-center px-5 py-10 text-[#f2dfb4]"
        style={{
          background:
            "radial-gradient(ellipse 80% 55% at 50% 10%, rgba(128,84,36,0.42) 0%, rgba(28,17,9,0.96) 55%, #0e0704 100%)",
        }}
      >
        <div className="w-full max-w-[400px] rounded-2xl border border-[#d8b068]/32 bg-[#1a0f08]/92 p-6 text-center shadow-[0_28px_80px_rgba(0,0,0,0.75)]">
          <div className="font-mono text-[10px] tracking-[0.22em] text-[#d8b068]/80 uppercase">
            Kamera QR · Kode {sender} ({eventLabel})
          </div>
          <h1 className="mt-2 font-serif-display text-[24px] font-semibold gold-text">
            Angga &amp; Isra
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[#e2cb98]/85">
            Anda mendapat <strong className="text-[#fae6b6]">24 jepretan film</strong>. Setiap foto otomatis masuk ke album bersama &amp; bisa diunduh semua tamu.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = guestName.trim() || "Tamu";
              setGuestName(clean);
              if (typeof window !== "undefined") {
                window.localStorage.setItem("ai_moment_guest", clean);
              }
              setNameConfirmed(true);
            }}
            className="mt-5 space-y-3"
          >
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Tulis nama Anda (mis. Dina / Fajar)"
              autoFocus
              className="w-full rounded-xl border border-[#d8b068]/35 bg-[#120905] px-4 py-3 text-center text-[14px] text-[#fae6b6] placeholder-[#c8ac74]/48 focus:border-[#f0cf84] focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer w-full rounded-full border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-6 py-3 font-serif-display text-[11.5px] font-semibold tracking-[0.18em] text-[#1c1006] uppercase shadow-[0_8px_22px_rgba(0,0,0,0.45)] transition hover:brightness-110"
            >
              Mulai Memotret
            </button>
          </form>

          <a
            href={albumHref}
            className="mt-4 inline-block text-[12px] text-[#e0c484]/82 underline underline-offset-4 hover:text-[#fff0c6]"
          >
            Langsung lihat album bersama →
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="fixed inset-0 flex flex-col bg-[#090503] text-[#f2dfb4] select-none overflow-hidden">
      {/* Top Camera Bar */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2.5 bg-gradient-to-b from-[#0c0603] to-transparent">
        <div className="min-w-0">
          <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#d8b068]/85 uppercase">
            {sender} · {eventLabel}
          </div>
          <button
            type="button"
            onClick={() => setNameConfirmed(false)}
            className="cursor-pointer truncate text-[12.5px] font-medium text-[#fae7b8]"
          >
            {guestName} ✎
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowStamp((v) => !v)}
            className={`cursor-pointer rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase transition ${
              showStamp
                ? "border-[#f0cf84]/70 bg-[#3c2612] text-[#fff0c6]"
                : "border-[#d8b068]/26 bg-[#160c06]/80 text-[#c9ae78]/70"
            }`}
          >
            Date {showStamp ? "ON" : "OFF"}
          </button>
          <a
            href={albumHref}
            className="inline-flex items-center whitespace-nowrap rounded-full border border-[#d8b068]/42 bg-[#23140a]/90 px-3.5 py-1 font-serif-display text-[10px] tracking-[0.12em] text-[#fae6b4] uppercase"
          >
            Album →
          </a>
        </div>
      </header>

      {/* Viewfinder */}
      <div className="relative flex-1 overflow-hidden bg-[#0e0704]">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-cover transition-transform duration-300"
          style={{
            filter: preset.css,
            transform: `${facing === "user" ? "scaleX(-1)" : "scaleX(1)"} scale(${zoom})`,
          }}
        />

        {/* Subtle analog viewfinder vignette & light leak preview */}
        {preset.lightLeak && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(125deg, rgba(255,164,76,0.22) 0%, rgba(255,128,52,0.05) 28%, transparent 55%)",
            }}
          />
        )}
        {preset.vignette > 0 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(ellipse at center, transparent 42%, rgba(12,7,3,${preset.vignette}) 100%)`,
            }}
          />
        )}

        {/* Quartz date stamp preview */}
        {showStamp && (
          <div className="pointer-events-none absolute bottom-14 right-4 font-mono text-[12px] font-semibold tracking-[0.06em] text-[#ffd484]/92 drop-shadow-[0_0_8px_rgba(255,138,42,0.75)]">
            A &amp; I · {dateStamp}
          </div>
        )}

        {/* Zoom pills */}
        {!camError && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full border border-[#d8b068]/30 bg-[#120905]/75 p-1 backdrop-blur-sm">
            {([1, 2] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                className={`cursor-pointer h-7 w-9 rounded-full font-mono text-[11px] transition ${
                  zoom === z
                    ? "bg-[#f0cf84] font-semibold text-[#1a0f08]"
                    : "text-[#f2dfb4]/85"
                }`}
              >
                {z}x
              </button>
            ))}
          </div>
        )}

        {/* Camera unavailable fallback */}
        {camError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#120905]/95 px-6 text-center">
            <p className="max-w-[340px] text-[13.5px] leading-relaxed text-[#ecd6a8]/90">
              {camError}
            </p>
            <label className="mt-4 cursor-pointer rounded-full border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-6 py-2.5 font-serif-display text-[11px] font-semibold tracking-[0.14em] text-[#1c1006] uppercase">
              Pilih dari Galeri
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleGalleryPick}
                className="sr-only"
              />
            </label>
          </div>
        )}

        {/* White flash feedback */}
        {flashPulse && (
          <div className="pointer-events-none absolute inset-0 bg-white/85 transition-opacity" />
        )}

        {/* Status Toast */}
        {(toast || uploadingCount > 0) && (
          <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#e6c478]/45 bg-[#160c06]/88 px-4 py-1.5 text-[11.5px] text-[#fae6b6] backdrop-blur-sm">
            {uploadingCount > 0 ? `Mengunggah (${uploadingCount})...` : toast}
          </div>
        )}
      </div>

      {/* Bottom Camera Deck */}
      <footer className="relative z-20 bg-[#0d0704] px-4 pt-3 pb-[max(18px,env(safe-area-inset-bottom))] border-t border-[#d8b068]/20">
        {/* Preset Selector */}
        <div className="flex gap-2 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {MOMENT_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`cursor-pointer shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-[11px] transition ${
                filter === f.id
                  ? "border-[#f0cf84]/80 bg-[#3e2814] font-medium text-[#fff0c6]"
                  : "border-[#d8b068]/24 bg-[#1a0f08] text-[#dfc692]/75"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Shutter Row */}
        <div className="flex items-center justify-between gap-3">
          {/* Film Counter (matches satualbum.id 24 -> 23 -> 22 -> 21) */}
          <div className="flex items-center gap-2.5 min-w-[92px]">
            <div className="flex h-12 w-11 flex-col items-center justify-center rounded-lg border border-[#d8b068]/45 bg-[#1a0f08] shadow-inner">
              <span className="font-mono text-[8px] leading-none text-[#d8bc82]/60">
                {Math.min(MAX_ROLL, remaining + 1)}
              </span>
              <span className="font-mono text-[17px] leading-tight font-bold text-[#fae6b6]">
                {remaining}
              </span>
              <span className="font-mono text-[8px] leading-none text-[#d8bc82]/60">
                {Math.max(0, remaining - 1)}
              </span>
            </div>
            <label className="cursor-pointer flex h-10 w-10 items-center justify-center rounded-full border border-[#d8b068]/35 bg-[#22140a] text-[15px] text-[#fae6b4]">
              <span title="Unggah dari Galeri">🖼</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleGalleryPick}
                className="sr-only"
              />
            </label>
          </div>

          {/* Shutter Button */}
          <button
            type="button"
            disabled={remaining <= 0}
            onClick={handleCapture}
            aria-label="Ambil Foto"
            className="cursor-pointer flex h-[72px] w-[72px] items-center justify-center rounded-full border-[3px] border-[#f0cf84] p-1 shadow-[0_0_24px_rgba(240,207,132,0.3)] transition active:scale-95 disabled:opacity-40"
          >
            <span className="h-full w-full rounded-full bg-gradient-to-b from-[#fff1cf] to-[#dfc078]" />
          </button>

          {/* Last Photo Thumb + Flip Camera */}
          <div className="flex items-center justify-end gap-2.5 min-w-[92px]">
            <button
              type="button"
              onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}
              aria-label="Putar kamera"
              className="cursor-pointer flex h-10 w-10 items-center justify-center rounded-full border border-[#d8b068]/35 bg-[#22140a] text-[16px] text-[#fae6b4]"
            >
              ↻
            </button>
            <a
              href={albumHref}
              className="block h-11 w-11 overflow-hidden rounded-lg border border-[#d8b068]/45 bg-[#1a0f08]"
              title="Buka Album"
            >
              {lastThumb ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={lastThumb} alt="Foto terakhir" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[11px] text-[#d8b068]/60">
                  ◎
                </div>
              )}
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
