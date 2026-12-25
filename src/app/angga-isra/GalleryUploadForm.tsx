"use client";

import { useRef, useState } from "react";
import { addPhoto } from "./actions";

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-[#d8b068]/28 bg-[#150c06]/90 px-3.5 py-2.5 text-[13px] text-[#f6e5be] placeholder-[#c8ac74]/45 transition focus:border-[#f0cf84] focus:bg-[#1c1008] focus:outline-none focus:ring-1 focus:ring-[#f0cf84]/35";

const labelClass =
  "block text-[11px] font-medium tracking-[0.1em] text-[#e2c68a]/85 uppercase";

async function compressImage(file: File): Promise<{
  dataUrl: string;
  aspect: "portrait" | "landscape" | "square";
  kb: number;
}> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca file gambar."));
      el.src = bitmapUrl;
    });

    const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const aspect: "portrait" | "landscape" | "square" =
      ratio > 1.15 ? "landscape" : ratio < 0.88 ? "portrait" : "square";

    const MAX_DIM = 1200;
    const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia.");
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL("image/webp", 0.84);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.84);
    }
    const kb = Math.round((dataUrl.length * 3) / 4 / 1024);
    return { dataUrl, aspect, kb };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export default function GalleryUploadForm({ nextOrder }: { nextOrder: number }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState("");
  const [caption, setCaption] = useState("");
  const [aspect, setAspect] = useState<"portrait" | "landscape" | "square">("portrait");
  const [sortOrder, setSortOrder] = useState(String(nextOrder));
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setInfo(null);
    if (!file.type.startsWith("image/")) {
      setError("File harus berupa gambar (JPG, PNG, WebP).");
      return;
    }
    setProcessing(true);
    try {
      const result = await compressImage(file);
      if (result.dataUrl.length > 2_400_000) {
        setError("Ukuran gambar terlalu besar setelah dikompresi. Gunakan foto yang lebih kecil.");
        return;
      }
      setSrc(result.dataUrl);
      setAspect(result.aspect);
      if (!caption.trim()) {
        setCaption(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "Kenangan");
      }
      setInfo(`Siap diunggah (~${result.kb} KB, ${result.aspect})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto.");
    } finally {
      setProcessing(false);
    }
  };

  const resetForm = () => {
    setSrc("");
    setCaption("");
    setAspect("portrait");
    setSortOrder(String(nextOrder + 1));
    setInfo(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <form
      action={async (formData) => {
        setError(null);
        if (!src.trim()) {
          setError("Pilih file foto atau isi path/URL gambar terlebih dahulu.");
          return;
        }
        formData.set("src", src.trim());
        await addPhoto(formData);
        resetForm();
      }}
      className="border-b border-[#d8b068]/18 bg-[#180e07]/55 p-4 sm:p-5 space-y-4"
    >
      <div className="grid gap-4 md:grid-cols-12 items-start">
        {/* Upload / Preview box */}
        <div className="md:col-span-3">
          <div className={labelClass}>Upload Foto</div>
          <label className="mt-1.5 flex h-[116px] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-[#d8b068]/45 bg-[#140b06]/85 text-center transition hover:border-[#f2d68f] hover:bg-[#1f1209]">
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="Pratinjau foto" className="h-full w-full object-cover" />
            ) : (
              <div className="px-3">
                <div className="text-[18px] text-[#e6c478]">+</div>
                <div className="mt-0.5 text-[11px] font-medium text-[#edd497]">
                  {processing ? "Memproses..." : "Pilih Foto (HP / PC)"}
                </div>
                <div className="mt-0.5 text-[10px] text-[#cbb078]/65">Auto-kompres WebP</div>
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={onFileChange}
              className="sr-only"
            />
          </label>
          {info && <div className="mt-1.5 text-[10.5px] text-emerald-300/90">{info}</div>}
          {src && (
            <button
              type="button"
              onClick={() => {
                setSrc("");
                setInfo(null);
                if (fileRef.current) fileRef.current.value = "";
              }}
              className="mt-1 text-[10.5px] text-rose-300/85 underline-offset-2 hover:underline cursor-pointer"
            >
              Ganti / kosongkan
            </button>
          )}
        </div>

        {/* Fields */}
        <div className="grid gap-4 md:col-span-9 md:grid-cols-3">
          <label className={`${labelClass} md:col-span-3`}>
            Atau Path / URL Gambar (opsional jika sudah upload)
            <input
              name="srcInput"
              value={src.startsWith("data:") ? "" : src}
              onChange={(e) => {
                setSrc(e.target.value);
                setInfo(null);
              }}
              disabled={src.startsWith("data:")}
              placeholder={src.startsWith("data:") ? "Foto sudah dipilih dari file upload" : "/assets/galeri/galeri-01.webp atau https://..."}
              className={`${fieldClass} disabled:opacity-60`}
            />
          </label>
          <input type="hidden" name="src" value={src} />

          <label className={labelClass}>
            Caption
            <input
              name="caption"
              required
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Angga & Isra — Kenangan"
              className={fieldClass}
            />
          </label>

          <label className={labelClass}>
            Aspect
            <select
              name="aspect"
              value={aspect}
              onChange={(e) => setAspect(e.target.value as "portrait" | "landscape" | "square")}
              className={fieldClass}
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
              <option value="square">Square</option>
            </select>
          </label>

          <label className={labelClass}>
            Urutan
            <input
              name="sortOrder"
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className={fieldClass}
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-400/35 bg-rose-950/45 px-3 py-2 text-[12px] text-rose-200">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-[#d4b882]/70">
          Foto yang diunggah dikompresi otomatis ke WebP dan disimpan langsung di database agar aman saat deploy ulang.
        </p>
        <button
          type="submit"
          disabled={processing || !src.trim()}
          className="cursor-pointer inline-flex h-[42px] w-full items-center justify-center rounded-xl border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-5 font-serif-display text-[11px] font-semibold tracking-[0.16em] text-[#1c1006] uppercase shadow-[0_6px_20px_rgba(0,0,0,0.4)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 md:w-fit"
        >
          + Tambah Foto
        </button>
      </div>
    </form>
  );
}
