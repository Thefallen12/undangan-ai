"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  MOMENT_FILTERS,
  MOMENT_FILTER_MAP,
  SENDER_EVENT_INFO,
  type MomentFilterId,
  type MomentPhoto,
  type MomentSender,
} from "@/lib/moments-shared";

type Stats = {
  total: number;
  count201: number;
  count202: number;
  participants: number;
};

type Props = {
  initialPhotos: MomentPhoto[];
  initialStats: Stats;
  initialFilter: "all" | MomentSender;
  storage: "cloudinary" | "db";
  initialGuest?: string | null;
};

async function compressImageForUpload(file: File, filter: MomentFilterId): Promise<Blob> {
  const objUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca foto."));
      el.src = objUrl;
    });
    const MAX_DIM = 1440;
    const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia.");
    const preset = MOMENT_FILTER_MAP.get(filter);
    if (preset && preset.css !== "none") ctx.filter = preset.css;
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = "none";

    // Subtle film vignette when preset enables it
    if (preset && preset.vignette > 0) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, `rgba(14,8,4,${preset.vignette})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.86),
    );
    if (!blob) throw new Error("Gagal memproses gambar.");
    return blob;
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export default function PublicMomentsGallery({
  initialPhotos,
  initialStats,
  initialFilter,
  storage: initialStorage,
  initialGuest,
}: Props) {
  const [photos, setPhotos] = useState<MomentPhoto[]>(initialPhotos);
  const [stats, setStats] = useState<Stats>(initialStats);
  const [filter, setFilter] = useState<"all" | MomentSender>(initialFilter);
  const [storage, setStorage] = useState<"cloudinary" | "db">(initialStorage);
  const [loading, setLoading] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Quick upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [guestName, setGuestName] = useState(initialGuest ?? "");
  const [uploadSender, setUploadSender] = useState<MomentSender>(
    initialFilter === "202" ? "202" : "201",
  );
  const [uploadFilter, setUploadFilter] = useState<MomentFilterId>("vintage");
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!guestName && typeof window !== "undefined") {
      const saved = window.localStorage.getItem("ai_moment_guest");
      if (saved) setGuestName(saved);
    }
  }, [guestName]);

  const filteredPhotos = useMemo(() => {
    if (filter === "all") return photos;
    return photos.filter((p) => p.sender === filter);
  }, [photos, filter]);

  const activePhoto = lightboxIdx !== null ? filteredPhotos[lightboxIdx] ?? null : null;

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      if (e.key === "ArrowRight") {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % filteredPhotos.length));
      }
      if (e.key === "ArrowLeft") {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + filteredPhotos.length) % filteredPhotos.length,
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, filteredPhotos.length]);

  const refresh = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/moments?sender=all", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        storage: "cloudinary" | "db";
        photos: MomentPhoto[];
        stats: Stats;
      };
      setPhotos(data.photos);
      setStats(data.stats);
      setStorage(data.storage);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const cleanName = guestName.trim() || "Tamu";
    if (typeof window !== "undefined") {
      window.localStorage.setItem("ai_moment_guest", cleanName);
    }

    setUploading(true);
    setUploadErr(null);
    setUploadMsg(`Mengunggah ${files.length} foto...`);
    let success = 0;

    try {
      for (const file of files) {
        const blob = await compressImageForUpload(file, uploadFilter);
        const fd = new FormData();
        fd.set("file", blob, `moment-${Date.now()}.jpg`);
        fd.set("sender", uploadSender);
        fd.set("guestName", cleanName);
        fd.set("filter", uploadFilter);
        if (caption.trim()) fd.set("caption", caption.trim());

        const res = await fetch("/api/moments", { method: "POST", body: fd });
        const data = (await res.json()) as { ok?: boolean; error?: string; photo?: MomentPhoto };
        if (!res.ok || !data.ok || !data.photo) {
          throw new Error(data.error || "Gagal mengunggah foto.");
        }
        success++;
        setPhotos((prev) => [data.photo!, ...prev]);
      }
      setCaption("");
      setUploadMsg(`${success} foto berhasil ditambahkan ke album bersama ✓`);
      await refresh();
      window.setTimeout(() => {
        setUploadOpen(false);
        setUploadMsg(null);
      }, 900);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : "Gagal mengunggah foto.");
      setUploadMsg(null);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const cameraHref = filter === "202" ? "/kamera?code=202" : "/kamera?code=201";

  return (
    <main
      className="admin-shell relative min-h-dvh text-[#f2dfb4]"
      style={{
        background:
          "radial-gradient(ellipse 85% 45% at 50% 0%, rgba(128,84,36,0.36) 0%, rgba(28,17,9,0.96) 52%, #110804 100%)",
      }}
    >
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#d8b068]/22 bg-[#160c06]/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <div className="font-mono text-[9.5px] tracking-[0.22em] text-[#d8b068]/75 uppercase">
              Album Publik Bersama · 201 &amp; 202
            </div>
            <h1 className="truncate font-serif-display text-[17px] sm:text-[21px] font-semibold tracking-[0.06em] gold-text">
              Momen Angga &amp; Isra
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              title="Muat ulang foto terbaru"
              className="cursor-pointer rounded-full border border-[#d8b068]/32 bg-[#23150b] px-3 py-2 text-[11px] text-[#ecd194] transition hover:border-[#f0cf84] disabled:opacity-50"
            >
              {loading ? "..." : "↻"}
            </button>
            <button
              type="button"
              onClick={() => {
                setUploadErr(null);
                setUploadMsg(null);
                setUploadOpen(true);
              }}
              className="cursor-pointer inline-flex items-center whitespace-nowrap rounded-full border border-[#e3c076]/45 bg-[#2d1c0e] px-3.5 py-2 font-serif-display text-[10px] tracking-[0.14em] text-[#fae6b4] uppercase transition hover:border-[#f5dfa1] hover:bg-[#3d2613]"
            >
              + Unggah
            </button>
            <a
              href={cameraHref}
              className="inline-flex items-center whitespace-nowrap rounded-full border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-4 py-2 font-serif-display text-[10px] font-semibold tracking-[0.14em] text-[#1c1006] uppercase shadow-[0_6px_18px_rgba(0,0,0,0.4)] transition hover:brightness-110"
            >
              Buka Kamera
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero stats strip (matching satualbum.id vibe) */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#d8b068]/26 bg-[#1e1209]/82 p-4">
            <div className="font-mono text-[9.5px] tracking-[0.2em] text-[#d8bc82]/75 uppercase">
              Total Momen
            </div>
            <div className="mt-1 font-serif-display text-[28px] leading-none font-semibold gold-text">
              {stats.total}
            </div>
            <div className="mt-1.5 text-[11px] text-[#cbb077]/70">
              {storage === "cloudinary" ? "Cloud CDN aktif" : "Penyimpanan DB"}
            </div>
          </div>
          <div className="rounded-2xl border border-[#d8b068]/26 bg-[#1e1209]/82 p-4">
            <div className="font-mono text-[9.5px] tracking-[0.2em] text-[#d8bc82]/75 uppercase">
              Kontributor
            </div>
            <div className="mt-1 font-serif-display text-[28px] leading-none font-semibold gold-text">
              {stats.participants}
            </div>
            <div className="mt-1.5 text-[11px] text-[#cbb077]/70">Tamu berbagi foto</div>
          </div>
          <div className="rounded-2xl border border-[#d8b068]/26 bg-[#1e1209]/82 p-4">
            <div className="font-mono text-[9.5px] tracking-[0.2em] text-[#d8bc82]/75 uppercase">
              201 · Burni Bius
            </div>
            <div className="mt-1 font-serif-display text-[28px] leading-none font-semibold text-[#f6e3b5]">
              {stats.count201}
            </div>
            <div className="mt-1.5 text-[11px] text-[#cbb077]/70">30 Jan 2027</div>
          </div>
          <div className="rounded-2xl border border-[#d8b068]/26 bg-[#1e1209]/82 p-4">
            <div className="font-mono text-[9.5px] tracking-[0.2em] text-[#d8bc82]/75 uppercase">
              202 · Lhokseumawe
            </div>
            <div className="mt-1 font-serif-display text-[28px] leading-none font-semibold text-[#f6e3b5]">
              {stats.count202}
            </div>
            <div className="mt-1.5 text-[11px] text-[#cbb077]/70">23 Jan 2027</div>
          </div>
        </section>

        {/* Filter Pills */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", `Semua (${stats.total})`],
                ["201", `201 · Burni Bius (${stats.count201})`],
                ["202", `202 · Lhokseumawe (${stats.count202})`],
              ] as const
            ).map(([val, label]) => {
              const active = filter === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setFilter(val);
                    setLightboxIdx(null);
                  }}
                  className={`cursor-pointer rounded-full border px-4 py-1.5 text-[12px] transition ${
                    active
                      ? "border-[#f0cf84]/75 bg-[#3e2814] font-medium text-[#fff0c6]"
                      : "border-[#d8b068]/25 bg-[#1b1008]/80 text-[#dfc692]/80 hover:border-[#d8b068]/50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="text-[11.5px] italic text-[#d5ba82]/75">
            Klik foto untuk memperbesar atau tekan ⬇ untuk langsung mengunduh.
          </div>
        </div>

        {/* Photo Grid */}
        {filteredPhotos.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#d8b068]/22 bg-[#1a0f08]/75 px-6 py-16 text-center">
            <div className="text-[36px] text-[#e6c478]/80">◎</div>
            <h2 className="mt-2 font-serif-display text-[20px] font-semibold gold-text">
              Belum Ada Momen Foto
            </h2>
            <p className="mx-auto mt-2 max-w-[440px] text-[13.5px] leading-relaxed text-[#dfc794]/80">
              Jadilah yang pertama mengabadikan momen bahagia Angga &amp; Isra menggunakan kamera film QR atau unggah dari galeri HP Anda.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <a
                href={cameraHref}
                className="inline-flex items-center rounded-full border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-6 py-2.5 font-serif-display text-[11px] font-semibold tracking-[0.16em] text-[#1c1006] uppercase transition hover:brightness-110"
              >
                Buka Kamera QR
              </a>
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="cursor-pointer inline-flex items-center rounded-full border border-[#d8b068]/42 bg-[#2a190c] px-6 py-2.5 font-serif-display text-[11px] tracking-[0.16em] text-[#fae6b4] uppercase transition hover:border-[#f0cf84]"
              >
                Unggah dari Galeri
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
            {filteredPhotos.map((ph, idx) => {
              const info = SENDER_EVENT_INFO[ph.sender];
              const presetLabel = MOMENT_FILTER_MAP.get(ph.filter)?.label ?? ph.filter;
              const dlName = `angga-isra-${ph.sender}-${ph.guestName.replace(/[^a-zA-Z0-9_-]+/g, "_")}.jpg`;
              return (
                <article
                  key={ph.id}
                  className="group relative overflow-hidden rounded-2xl border border-[#d8b068]/24 bg-[#180e07] shadow-[0_12px_28px_rgba(0,0,0,0.42)] transition hover:border-[#f0cf84]/60"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="block w-full cursor-pointer overflow-hidden bg-[#120905] aspect-[3/4]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ph.src}
                      alt={ph.caption || `Foto oleh ${ph.guestName}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </button>

                  {/* Top badge */}
                  <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5">
                    <span className="rounded-full border border-[#f0cf84]/35 bg-[#160c06]/82 px-2 py-0.5 font-mono text-[9.5px] text-[#fae6b6] backdrop-blur-sm">
                      {info.code} · {info.label}
                    </span>
                  </div>

                  {/* Quick 1-click download button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerDownload(ph.downloadUrl, dlName);
                    }}
                    title="Unduh foto"
                    aria-label={`Unduh foto oleh ${ph.guestName}`}
                    className="cursor-pointer absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#f0cf84]/45 bg-[#160c06]/85 text-[13px] text-[#fae6b6] backdrop-blur-sm transition hover:bg-[#cfa556] hover:text-[#1c1006]"
                  >
                    ⬇
                  </button>

                  {/* Bottom metadata strip */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0e0704]/95 via-[#0e0704]/72 to-transparent px-3 pb-2.5 pt-8">
                    <div className="truncate text-[13px] font-medium text-[#fae7b8]">
                      {ph.guestName}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-[#d6ba82]/78">
                      <span className="truncate">{presetLabel}</span>
                      <span className="shrink-0">{formatTime(ph.createdAt)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Modal with Download */}
      {activePhoto && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090402]/94 p-3 sm:p-6 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIdx(null);
          }}
        >
          <div className="relative flex max-h-[94dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#d8b068]/35 bg-[#160c06] shadow-[0_30px_90px_rgba(0,0,0,0.88)]">
            <div className="flex items-center justify-between gap-3 border-b border-[#d8b068]/20 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <div className="truncate font-serif-display text-[15px] font-semibold text-[#fae7b8]">
                  {activePhoto.guestName}
                </div>
                <div className="text-[11px] text-[#d6ba82]/78">
                  {SENDER_EVENT_INFO[activePhoto.sender].code} ·{" "}
                  {SENDER_EVENT_INFO[activePhoto.sender].label} ·{" "}
                  {MOMENT_FILTER_MAP.get(activePhoto.filter)?.label ?? activePhoto.filter} ·{" "}
                  {formatTime(activePhoto.createdAt)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="cursor-pointer rounded-full border border-[#d8b068]/35 bg-[#25160b] px-3.5 py-1.5 text-[11px] text-[#f5dfaf] hover:border-[#f0cf84]"
              >
                Tutup ✕
              </button>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#0c0503] p-2 sm:p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePhoto.src}
                alt={activePhoto.caption || activePhoto.guestName}
                className="max-h-[68dvh] w-auto max-w-full rounded-xl object-contain"
              />
              {filteredPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx - 1 + filteredPhotos.length) % filteredPhotos.length)
                    }
                    className="cursor-pointer absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-[#e3c076]/50 bg-[#1a0f08]/85 text-[#fae6b6] hover:bg-[#3a2412]"
                    aria-label="Sebelumnya"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % filteredPhotos.length)}
                    className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-[#e3c076]/50 bg-[#1a0f08]/85 text-[#fae6b6] hover:bg-[#3a2412]"
                    aria-label="Berikutnya"
                  >
                    →
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d8b068]/20 px-4 py-3 sm:px-5">
              <div className="text-[12.5px] italic text-[#e5cfa0]/88">
                {activePhoto.caption || `${lightboxIdx + 1} / ${filteredPhotos.length} momen`}
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    activePhoto.downloadUrl,
                    `angga-isra-${activePhoto.sender}-${activePhoto.guestName.replace(/[^a-zA-Z0-9_-]+/g, "_")}.jpg`,
                  )
                }
                className="cursor-pointer inline-flex items-center gap-2 rounded-full border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-5 py-2 font-serif-display text-[11px] font-semibold tracking-[0.14em] text-[#1c1006] uppercase transition hover:brightness-110"
              >
                <span>⬇</span>
                <span>Download Foto</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Upload Modal */}
      {uploadOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090402]/90 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !uploading) setUploadOpen(false);
          }}
        >
          <div className="w-full max-w-[460px] rounded-2xl border border-[#d8b068]/32 bg-[#1a0f08] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif-display text-[19px] font-semibold gold-text">
                  Unggah Foto Momen
                </h2>
                <p className="mt-0.5 text-[12px] text-[#d5ba82]/78">
                  Bagikan foto dari galeri HP ke album bersama 201 &amp; 202.
                </p>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => setUploadOpen(false)}
                className="cursor-pointer text-[14px] text-[#d8b068]/80 hover:text-[#fff0c6]"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <label className="block text-[11px] font-medium tracking-[0.1em] text-[#e2c68a]/85 uppercase">
                Nama Anda
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Contoh: Budi & Keluarga"
                  className="mt-1.5 w-full rounded-xl border border-[#d8b068]/28 bg-[#120905] px-3.5 py-2.5 text-[13px] text-[#f6e5be] placeholder-[#c8ac74]/45 focus:border-[#f0cf84] focus:outline-none"
                />
              </label>

              <div>
                <div className="mb-1.5 text-[11px] font-medium tracking-[0.1em] text-[#e2c68a]/85 uppercase">
                  Acara
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(["201", "202"] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setUploadSender(code)}
                      className={`cursor-pointer rounded-xl border px-3 py-2 text-[12px] transition ${
                        uploadSender === code
                          ? "border-[#f0cf84]/75 bg-[#3e2814] font-medium text-[#fff0c6]"
                          : "border-[#d8b068]/24 bg-[#140b06] text-[#dfc692]/78"
                      }`}
                    >
                      {code} · {SENDER_EVENT_INFO[code].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-medium tracking-[0.1em] text-[#e2c68a]/85 uppercase">
                  Style / Filter Foto
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {MOMENT_FILTERS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setUploadFilter(preset.id)}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] transition ${
                        uploadFilter === preset.id
                          ? "border-[#f0cf84]/75 bg-[#3e2814] text-[#fff0c6]"
                          : "border-[#d8b068]/24 bg-[#140b06] text-[#d8bc82]/78"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-[11px] font-medium tracking-[0.1em] text-[#e2c68a]/85 uppercase">
                Caption Singkat (Opsional)
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Contoh: Selamat berbahagia!"
                  className="mt-1.5 w-full rounded-xl border border-[#d8b068]/28 bg-[#120905] px-3.5 py-2.5 text-[13px] text-[#f6e5be] placeholder-[#c8ac74]/45 focus:border-[#f0cf84] focus:outline-none"
                />
              </label>

              <label className="mt-2 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#d8b068]/42 bg-[#140b06] px-4 py-4 text-center text-[13px] font-medium text-[#fae6b4] transition hover:border-[#f0cf84]">
                <span>{uploading ? "Memproses & mengunggah..." : "Pilih Foto dari Galeri (Bisa Lebih dari 1)"}</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={uploading}
                  onChange={handleUploadFiles}
                  className="sr-only"
                />
              </label>

              {uploadMsg && <div className="text-[12px] text-emerald-300">{uploadMsg}</div>}
              {uploadErr && <div className="text-[12px] text-rose-300">{uploadErr}</div>}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
