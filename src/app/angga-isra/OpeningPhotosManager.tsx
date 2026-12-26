"use client";

import { useRef, useState } from "react";
import type { OpeningPhotoConfig } from "@/data/wedding";
import { resetOpeningPhoto, saveOpeningPhoto } from "./actions";

const CRYSTAL_CLIP = "polygon(50% 1.5%, 99% 21%, 99% 79%, 50% 98.5%, 1% 79%, 1% 21%)";

const POS_CLASS: Record<OpeningPhotoConfig["objectPosition"], string> = {
  top: "object-top",
  center: "object-center",
  bottom: "object-bottom",
};

async function compressToWebp(file: File): Promise<string> {
  const objUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca gambar."));
      el.src = objUrl;
    });
    const MAX_DIM = 1100;
    const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia.");
    ctx.drawImage(img, 0, 0, w, h);
    let dataUrl = canvas.toDataURL("image/webp", 0.85);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    }
    if (dataUrl.length > 2_400_000) {
      throw new Error("Ukuran foto terlalu besar setelah dikompresi.");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

function SlotCard({
  initial,
  isCustomInitial,
  defaultPhoto,
}: {
  initial: OpeningPhotoConfig;
  isCustomInitial: boolean;
  defaultPhoto: OpeningPhotoConfig;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState(initial.imageUrl);
  const [objectPosition, setObjectPosition] = useState<OpeningPhotoConfig["objectPosition"]>(
    initial.objectPosition,
  );
  const [isCustom, setIsCustom] = useState(isCustomInitial);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const persist = async (nextUrl: string, nextPos: OpeningPhotoConfig["objectPosition"], note: string) => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const fd = new FormData();
      fd.set("slotKey", initial.slotKey);
      fd.set("imageUrl", nextUrl);
      fd.set("objectPosition", nextPos);
      await saveOpeningPhoto(fd);
      setImageUrl(nextUrl);
      setObjectPosition(nextPos);
      setIsCustom(true);
      setStatus(note);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("File harus berupa JPG, PNG, atau WebP.");
      return;
    }
    setBusy(true);
    setError(null);
    setStatus("Mengompresi & menyimpan...");
    try {
      const dataUrl = await compressToWebp(file);
      await persist(dataUrl, objectPosition, "Foto tersimpan ✓");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunggah foto.");
      setStatus(null);
      setBusy(false);
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handlePositionChange = async (pos: OpeningPhotoConfig["objectPosition"]) => {
    await persist(imageUrl, pos, "Posisi fokus disimpan ✓");
  };

  const handleReset = async () => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const fd = new FormData();
      fd.set("slotKey", initial.slotKey);
      await resetOpeningPhoto(fd);
      setImageUrl(defaultPhoto.imageUrl);
      setObjectPosition(defaultPhoto.objectPosition);
      setIsCustom(false);
      setStatus("Dikembalikan ke default");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mereset.");
    } finally {
      setBusy(false);
    }
  };

  const frameImg =
    initial.shape === "arch"
      ? "/assets/opening/frame_arch.webp"
      : initial.shape === "crystal"
        ? "/assets/opening/frame_crystal.webp"
        : "/assets/opening/frame_rect.webp";

  const previewWindowStyle: React.CSSProperties =
    initial.shape === "arch"
      ? {
          top: "11.2%",
          bottom: "4.3%",
          left: "7.2%",
          right: "7.2%",
          borderRadius: "50% 50% 0 0 / 40% 40% 0 0",
        }
      : initial.shape === "crystal"
        ? {
            top: "6%",
            bottom: "6%",
            left: "8.2%",
            right: "8.2%",
            clipPath: CRYSTAL_CLIP,
          }
        : {
            top: "6.4%",
            bottom: "6.4%",
            left: "8.2%",
            right: "8.4%",
          };

  return (
    <div className="flex flex-col rounded-2xl border border-[#d8b068]/26 bg-[#180e07]/75 p-4 shadow-[0_12px_30px_rgba(0,0,0,0.35)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-mono text-[10px] tracking-[0.16em] text-[#d8b068]/75 uppercase">
            {initial.slotKey}
          </div>
          <h3 className="mt-0.5 text-[13px] font-medium leading-snug text-[#f6e4ba]">
            {initial.label}
          </h3>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
            isCustom
              ? "border-emerald-400/35 bg-emerald-950/45 text-emerald-200"
              : "border-[#d8b068]/28 bg-[#24150a] text-[#d8bc82]/80"
          }`}
        >
          {isCustom ? "Kustom" : "Default"}
        </span>
      </div>

      {/* Live clipped preview inside the actual ornate frame */}
      <div className="my-4 flex items-center justify-center rounded-xl border border-[#d8b068]/14 bg-[#110804]/75 py-4">
        <div
          className="relative w-[132px]"
          style={{
            aspectRatio:
              initial.shape === "arch"
                ? "790 / 1200"
                : initial.shape === "crystal"
                  ? "619 / 1000"
                  : "900 / 1185",
          }}
        >
          <div className="absolute overflow-hidden bg-[#1a0f08]" style={previewWindowStyle}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={initial.label}
              className={`h-full w-full object-cover ${POS_CLASS[objectPosition]}`}
            />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={frameImg}
            alt=""
            aria-hidden
            className="pointer-events-none relative z-10 h-full w-full object-contain"
          />
        </div>
      </div>

      {/* Focus position selector */}
      <div className="mb-3">
        <div className="mb-1.5 text-[10.5px] font-medium tracking-[0.1em] text-[#dec287]/80 uppercase">
          Posisi Fokus
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ["top", "Atas"],
              ["center", "Tengah"],
              ["bottom", "Bawah"],
            ] as const
          ).map(([val, text]) => (
            <button
              key={val}
              type="button"
              disabled={busy}
              onClick={() => handlePositionChange(val)}
              className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] transition disabled:opacity-50 ${
                objectPosition === val
                  ? "border-[#f2d68f]/75 bg-[#462d16] font-medium text-[#fff0c2]"
                  : "border-[#d8b068]/24 bg-[#1c1008] text-[#d9be85]/80 hover:border-[#d8b068]/55"
              }`}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      {/* Action buttons */}
      <div className="mt-auto flex items-center gap-2">
        <label className="cursor-pointer inline-flex flex-1 items-center justify-center rounded-xl border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-3 py-2 font-serif-display text-[10.5px] font-semibold tracking-[0.12em] text-[#1c1006] uppercase transition hover:brightness-110">
          <span>{busy ? "Proses..." : "Ganti Foto"}</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={handleUpload}
            className="sr-only"
          />
        </label>
        <button
          type="button"
          disabled={busy || !isCustom}
          onClick={handleReset}
          className="cursor-pointer whitespace-nowrap rounded-xl border border-[#d8b068]/30 bg-[#22140a] px-3 py-2 text-[11px] text-[#e2c68a] transition hover:border-rose-400/50 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Reset
        </button>
      </div>

      {status && <div className="mt-2 text-[11px] text-emerald-300/90">{status}</div>}
      {error && <div className="mt-2 text-[11px] text-rose-300">{error}</div>}
    </div>
  );
}

export default function OpeningPhotosManager({
  slots,
  customKeys,
  defaults,
}: {
  slots: OpeningPhotoConfig[];
  customKeys: string[];
  defaults: OpeningPhotoConfig[];
}) {
  return (
    <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
      {slots.map((slot, idx) => (
        <SlotCard
          key={slot.slotKey}
          initial={slot}
          isCustomInitial={customKeys.includes(slot.slotKey)}
          defaultPhoto={defaults[idx] ?? slot}
        />
      ))}
    </div>
  );
}
