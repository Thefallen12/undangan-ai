"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { SENDER_EVENT_INFO, type MomentPhoto, type MomentSender } from "@/lib/moments-shared";

type Props = {
  sender: MomentSender;
  photos: MomentPhoto[];
  stats: { total: number; count201: number; count202: number; participants: number };
  storage: "cloudinary" | "db";
  baseUrl?: string;
};

function QrCard({
  sender,
  origin,
  count,
}: {
  sender: MomentSender;
  origin: string;
  count: number;
}) {
  const info = SENDER_EVENT_INFO[sender];
  const cameraUrl = `${origin.replace(/\/$/, "")}/kamera?code=${sender}`;
  const albumUrl = `${origin.replace(/\/$/, "")}/momen?code=${sender}`;
  const [dataUrl, setDataUrl] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<"cam" | "album" | null>(null);

  useEffect(() => {
    if (!origin) return;
    QRCode.toDataURL(cameraUrl, {
      width: 640,
      margin: 2,
      color: { dark: "#1b1006", light: "#fff8e8" },
      errorCorrectionLevel: "M",
    })
      .then(setDataUrl)
      .catch(() => {});
  }, [cameraUrl, origin]);

  const copy = async (text: string, key: "cam" | "album") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[#d8b068]/28 bg-[#180e07]/82 p-4 sm:p-5 shadow-[0_12px_30px_rgba(0,0,0,0.35)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-mono text-[10px] tracking-[0.18em] text-[#d8b068]/80 uppercase">
            Barcode Kamera · Khusus Kode {sender}
          </div>
          <h3 className="mt-0.5 font-serif-display text-[17px] font-semibold text-[#fae6b6]">
            {info.label} · {info.dateLabel}
          </h3>
          <p className="mt-1 text-[11.5px] text-[#d4b880]/75">
            Tamu yang memindai QR ini hanya bisa melihat dan mengunduh foto dari acara <strong className="text-[#fae6b6]">{sender} ({info.label})</strong>.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-[#d8b068]/32 bg-[#2b1a0c] px-2.5 py-0.5 font-mono text-[10px] text-[#f0d89e]">
          {count} foto
        </span>
      </div>

      <div className="my-4 flex flex-col items-center justify-center rounded-xl border border-[#d8b068]/18 bg-[#120905] p-4">
        {dataUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={dataUrl}
            alt={`QR Kamera ${sender}`}
            className="h-52 w-52 rounded-xl border border-[#f0cf84]/40 bg-[#fff8e8] p-1.5 shadow-lg"
          />
        ) : (
          <div className="flex h-52 w-52 items-center justify-center rounded-xl border border-[#d8b068]/20 text-[12px] text-[#cfae72]/60">
            Menyiapkan QR...
          </div>
        )}
        <div className="mt-2.5 max-w-full truncate font-mono text-[10px] text-[#e0c484]/78">
          {cameraUrl}
        </div>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-2">
        {dataUrl ? (
          <a
            href={dataUrl}
            download={`qr-kamera-${sender}-${info.label.toLowerCase().replace(/\s+/g, "-")}.png`}
            className="col-span-2 inline-flex h-[40px] items-center justify-center rounded-xl border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-4 font-serif-display text-[10.5px] font-semibold tracking-[0.14em] text-[#1c1006] uppercase transition hover:brightness-110"
          >
            ⬇ Download QR Siap Cetak (PNG)
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => copy(cameraUrl, "cam")}
          className="cursor-pointer rounded-xl border border-[#d8b068]/35 bg-[#24150a] px-3 py-2 text-[11px] text-[#f2dba6] transition hover:border-[#f0cf84]"
        >
          {copiedKey === "cam" ? "Tersalin ✓" : "Salin Link Kamera"}
        </button>
        <button
          type="button"
          onClick={() => copy(albumUrl, "album")}
          className="cursor-pointer rounded-xl border border-[#d8b068]/35 bg-[#24150a] px-3 py-2 text-[11px] text-[#f2dba6] transition hover:border-[#f0cf84]"
        >
          {copiedKey === "album" ? "Tersalin ✓" : "Salin Link Album"}
        </button>
        <a
          href={cameraUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center rounded-xl border border-[#d8b068]/22 bg-[#1c1008] px-3 py-1.5 text-[11px] text-[#e0c484] hover:border-[#f0cf84]"
        >
          Tes Kamera ↗
        </a>
        <a
          href={albumUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center rounded-xl border border-[#d8b068]/22 bg-[#1c1008] px-3 py-1.5 text-[11px] text-[#e0c484] hover:border-[#f0cf84]"
        >
          Album Publik {sender} ↗
        </a>
      </div>
    </div>
  );
}

export default function MomentsQrManager({
  sender,
  photos: initialPhotos,
  stats,
  storage,
  baseUrl,
}: Props) {
  const info = SENDER_EVENT_INFO[sender];
  const [photos, setPhotos] = useState<MomentPhoto[]>(initialPhotos);
  const [origin, setOrigin] = useState(baseUrl ?? "");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!baseUrl && typeof window !== "undefined") setOrigin(window.location.origin);
  }, [baseUrl]);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus foto ini dari album publik?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/moments/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) {
        setPhotos((prev) => prev.filter((p) => p.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      {/* Storage status banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d8b068]/26 bg-[#140b06]/85 px-4 py-3 text-[12px]">
        <div className="flex items-center gap-2 text-[#eed9a6]">
          <span
            className={`h-2 w-2 rounded-full ${
              storage === "cloudinary"
                ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                : "bg-amber-400"
            }`}
          />
          {storage === "cloudinary"
            ? `Cloudinary aktif — foto kode ${sender} tersimpan terpisah di folder undangan-angga-isra/${sender}.`
            : "Mode cadangan DB aktif — tambahkan CLOUDINARY_URL di Environment Variables Hostinger agar foto otomatis masuk Cloudinary."}
        </div>
        <a
          href={`/momen?code=${sender}`}
          target="_blank"
          rel="noreferrer"
          className="whitespace-nowrap rounded-full border border-[#d8b068]/45 bg-[#2a1a0c] px-3.5 py-1 text-[11px] font-medium text-[#fae6b6] hover:border-[#f0cf84]"
        >
          Buka Album {sender} ↗
        </a>
      </div>

      {/* Printable QR Card strictly scoped to this sender */}
      <div className="max-w-[540px]">
        <QrCard
          sender={sender}
          origin={origin || "https://angga-isra.online"}
          count={stats.total}
        />
      </div>

      {/* Photo moderation list strictly scoped to this sender */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-serif-display text-[15px] font-semibold tracking-[0.06em] text-[#fae6b6]">
            Moderasi Foto {info.label} ({photos.length})
          </h3>
          <span className="text-[11px] text-[#cfb278]/75">
            {stats.participants} tamu telah mengunggah foto
          </span>
        </div>

        {photos.length === 0 ? (
          <div className="rounded-xl border border-[#d8b068]/18 bg-[#140b06]/70 px-4 py-10 text-center text-[12.5px] italic text-[#cba96d]/70">
            Belum ada foto masuk untuk kode {sender} ({info.label}).
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {photos.map((ph) => (
              <div
                key={ph.id}
                className="overflow-hidden rounded-xl border border-[#d8b068]/24 bg-[#140b06]"
              >
                <div className="aspect-[3/4] overflow-hidden bg-[#0e0704]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ph.src} alt={ph.guestName} className="h-full w-full object-cover" />
                </div>
                <div className="p-2.5 text-[11px]">
                  <div className="truncate font-medium text-[#fae7b8]">{ph.guestName}</div>
                  <div className="text-[10px] text-[#d6ba82]/75">
                    Kode {ph.sender} · {ph.storage === "cloudinary" ? "Cloud" : "DB"}
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <a
                      href={ph.downloadUrl}
                      className="flex-1 rounded-lg border border-[#d8b068]/30 bg-[#23140a] py-1 text-center text-[10px] text-[#f2dba6] hover:border-[#f0cf84]"
                    >
                      Unduh
                    </a>
                    <button
                      type="button"
                      disabled={deletingId === ph.id}
                      onClick={() => handleDelete(ph.id)}
                      className="cursor-pointer rounded-lg border border-rose-400/32 bg-rose-950/35 px-2.5 py-1 text-[10px] text-rose-200 hover:bg-rose-900/55 disabled:opacity-40"
                    >
                      {deletingId === ph.id ? "..." : "Hapus"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
