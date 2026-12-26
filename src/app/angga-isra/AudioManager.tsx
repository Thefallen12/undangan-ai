"use client";

import { useRef, useState } from "react";
import { saveAudioUrl } from "./actions";

export interface AudioManagerState {
  mode: "default" | "upload" | "url";
  title: string;
  src: string;
  updatedAt?: string;
}

const MAX_MB = 12;
const MAX_BYTES = MAX_MB * 1024 * 1024;

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#d8b068]/28 bg-[#150c06]/90 px-3.5 py-2.5 text-[13px] text-[#f6e5be] placeholder-[#c8ac74]/45 transition focus:border-[#f0cf84] focus:bg-[#1c1008] focus:outline-none focus:ring-1 focus:ring-[#f0cf84]/35";

const labelClass =
  "block text-[11px] font-medium tracking-[0.1em] text-[#e2c68a]/85 uppercase";

function formatUpdatedAt(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatSizeMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AudioManager({
  initial,
  defaultSrc,
  defaultTitle,
  sender,
}: {
  initial: AudioManagerState;
  defaultSrc: string;
  defaultTitle: string;
  sender: "201" | "202";
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState<AudioManagerState>(initial);
  const [uploadTitle, setUploadTitle] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [urlInput, setUrlInput] = useState(initial.mode === "url" ? initial.src : "");
  const [urlTitle, setUrlTitle] = useState(initial.mode === "url" ? initial.title : "");
  const [busy, setBusy] = useState<"upload" | "url" | "reset" | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const badge =
    current.mode === "upload"
      ? { text: "Upload DB", cls: "border-emerald-400/35 bg-emerald-950/50 text-emerald-200" }
      : current.mode === "url"
        ? { text: "URL Kustom", cls: "border-sky-400/35 bg-sky-950/50 text-sky-200" }
        : { text: "Bawaan", cls: "border-[#d8b068]/32 bg-[#2a1a0c]/80 text-[#ecd194]" };

  const updatedLabel = formatUpdatedAt(current.updatedAt);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setStatus(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setSelectedFile(null);
      setError(`Ukuran file ${formatSizeMb(file.size)} melebihi batas maksimal ${MAX_MB} MB.`);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Pilih file MP3, M4A, WAV, atau OGG terlebih dahulu.");
      return;
    }
    setBusy("upload");
    setError(null);
    setStatus("Mengunggah lagu ke database...");
    try {
      const fd = new FormData();
      fd.set("file", selectedFile);
      if (uploadTitle.trim()) fd.set("title", uploadTitle.trim());
      const res = await fetch("/api/audio", { method: "POST", body: fd });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        src?: string;
        title?: string;
        size?: number;
      };
      if (!res.ok || !data.ok || !data.src) {
        throw new Error(data.error || "Gagal mengunggah lagu.");
      }
      setCurrent({
        mode: "upload",
        title: data.title || selectedFile.name,
        src: data.src,
        updatedAt: new Date().toISOString(),
      });
      setSelectedFile(null);
      setUploadTitle("");
      if (fileRef.current) fileRef.current.value = "";
      setStatus(
        `Lagu berhasil diganti & tersimpan (${data.size ? formatSizeMb(data.size) : "OK"}) ✓`,
      );
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? err.message : "Gagal mengunggah lagu.");
    } finally {
      setBusy(null);
    }
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("url");
    setError(null);
    setStatus(null);
    try {
      const fd = new FormData();
      fd.set("src", urlInput.trim());
      fd.set("title", urlTitle.trim());
      const res = await saveAudioUrl(fd);
      if (!res.ok) {
        throw new Error(res.error);
      }
      setCurrent({
        mode: "url",
        title: res.title,
        src: res.src,
        updatedAt: res.updatedAt,
      });
      setStatus("URL lagu kustom berhasil disimpan ✓");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan URL lagu.");
    } finally {
      setBusy(null);
    }
  };

  const handleReset = async () => {
    setBusy("reset");
    setError(null);
    setStatus(null);
    try {
      const res = await fetch("/api/audio", { method: "DELETE" });
      if (!res.ok) {
        throw new Error("Gagal mereset lagu ke bawaan.");
      }
      setCurrent({ mode: "default", title: defaultTitle, src: defaultSrc });
      setUrlInput("");
      setUrlTitle("");
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setStatus("Lagu dikembalikan ke bawaan (Sabda Cinta) ✓");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mereset lagu.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      {/* Current active song & live preview player */}
      <div className="rounded-2xl border border-[#d8b068]/28 bg-gradient-to-br from-[#2a190c]/88 via-[#1b1008]/92 to-[#130a05]/96 p-4 sm:p-5 shadow-[0_14px_34px_rgba(0,0,0,0.4)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono text-[10px] tracking-[0.18em] text-[#d8b068]/75 uppercase">
              Lagu Aktif · Kode {sender}
            </div>
            <h2 className="mt-1 truncate font-serif-display text-[19px] sm:text-[21px] font-semibold text-[#fae6b6]">
              {current.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#cfb278]/78">
              <span className="truncate font-mono max-w-[360px]" title={current.src}>
                {current.src}
              </span>
              {updatedLabel && <span>· Diperbarui {updatedLabel}</span>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${badge.cls}`}
            >
              {badge.text}
            </span>
            <button
              type="button"
              disabled={busy !== null || current.mode === "default"}
              onClick={handleReset}
              className="cursor-pointer whitespace-nowrap rounded-xl border border-[#d8b068]/32 bg-[#22140a] px-3 py-1.5 text-[11px] text-[#e6ca8e] transition hover:border-rose-400/50 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === "reset" ? "Mereset..." : "Reset ke Lagu Bawaan"}
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#d8b068]/18 bg-[#120905]/85 p-3">
          {/* Keyed by src so browser reloads player cleanly after song switch */}
          <audio
            key={current.src}
            controls
            preload="metadata"
            src={current.src}
            className="w-full h-10"
          />
        </div>

        {status && (
          <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-950/40 px-3.5 py-2 text-[12px] text-emerald-200">
            {status}
          </div>
        )}
        {error && (
          <div className="mt-3 rounded-xl border border-rose-400/35 bg-rose-950/45 px-3.5 py-2 text-[12px] text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Upload & URL Forms side-by-side on desktop */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Upload file card */}
        <form
          onSubmit={handleUploadSubmit}
          className="flex flex-col rounded-2xl border border-[#d8b068]/24 bg-[#180e07]/75 p-4 sm:p-5 shadow-[0_12px_30px_rgba(0,0,0,0.32)]"
        >
          <div className="mb-3">
            <div className="font-mono text-[10px] tracking-[0.16em] text-[#d8b068]/75 uppercase">
              Opsi 1 · Direkomendasikan
            </div>
            <h3 className="mt-0.5 font-serif-display text-[16px] font-semibold text-[#f6e4ba]">
              Unggah File Audio
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-[#d4b880]/75">
              File disimpan di PostgreSQL dan diputar lewat streaming byte-range (HTTP 206) sehingga lancar di iOS Safari &amp; WhatsApp.
            </p>
          </div>

          <div className="space-y-3.5">
            <label className={labelClass}>
              Judul Lagu (Opsional)
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Contoh: A Thousand Years (Piano)"
                className={inputClass}
              />
            </label>

            <div>
              <span className={labelClass}>File Audio (MP3, M4A, WAV, OGG · Maks {MAX_MB} MB)</span>
              <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#d8b068]/38 bg-[#140b06]/80 px-4 py-5 text-center transition hover:border-[#f0cf84]/70 hover:bg-[#1e1108]">
                <span className="text-[20px] text-[#e6c478]">♪</span>
                <span className="mt-1.5 text-[12.5px] font-medium text-[#f3dca5]">
                  {selectedFile ? selectedFile.name : "Klik untuk pilih file lagu"}
                </span>
                <span className="mt-0.5 text-[11px] text-[#c9ab73]/72">
                  {selectedFile
                    ? formatSizeMb(selectedFile.size)
                    : `Format MP3 / M4A / WAV / OGG hingga ${MAX_MB} MB`}
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm,.mp3,.m4a,.wav,.ogg"
                  disabled={busy !== null}
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div className="mt-4 pt-2">
            <button
              type="submit"
              disabled={busy !== null || !selectedFile}
              className="cursor-pointer inline-flex h-[42px] w-full items-center justify-center rounded-xl border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-5 font-serif-display text-[11px] font-semibold tracking-[0.16em] text-[#1c1006] uppercase shadow-[0_6px_20px_rgba(0,0,0,0.4)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busy === "upload" ? "Mengunggah..." : "Simpan & Gunakan Lagu"}
            </button>
          </div>
        </form>

        {/* Direct URL / path card */}
        <form
          onSubmit={handleUrlSubmit}
          className="flex flex-col rounded-2xl border border-[#d8b068]/24 bg-[#180e07]/75 p-4 sm:p-5 shadow-[0_12px_30px_rgba(0,0,0,0.32)]"
        >
          <div className="mb-3">
            <div className="font-mono text-[10px] tracking-[0.16em] text-[#d8b068]/75 uppercase">
              Opsi 2 · Alternatif
            </div>
            <h3 className="mt-0.5 font-serif-display text-[16px] font-semibold text-[#f6e4ba]">
              Pakai URL / Path Lagu
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-[#d4b880]/75">
              Masukkan path lokal (mis. <code className="text-[#f0d8a2]">/audio/sabda-cinta.mp3</code>) atau link langsung file MP3 (<code className="text-[#f0d8a2]">https://...</code>).
            </p>
          </div>

          <div className="space-y-3.5">
            <label className={labelClass}>
              Judul Lagu (Opsional)
              <input
                type="text"
                value={urlTitle}
                onChange={(e) => setUrlTitle(e.target.value)}
                placeholder="Contoh: Sabda Cinta"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              URL / Path Audio
              <input
                type="text"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://... atau /audio/nama-lagu.mp3"
                className={inputClass}
              />
            </label>

            <div className="rounded-xl border border-amber-400/22 bg-amber-950/25 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#ebd29a]/82">
              Catatan: Beberapa URL eksternal membatasi CORS untuk Web Audio API. Untuk hasil paling stabil di HP &amp; WhatsApp, disarankan memakai <strong className="text-[#fae6b6]">Unggah File Audio</strong> di samping.
            </div>
          </div>

          <div className="mt-auto pt-4">
            <button
              type="submit"
              disabled={busy !== null || !urlInput.trim()}
              className="cursor-pointer inline-flex h-[42px] w-full items-center justify-center rounded-xl border border-[#e3c076]/55 bg-[#382311] px-5 font-serif-display text-[11px] font-semibold tracking-[0.16em] text-[#fae6b4] uppercase transition hover:border-[#f0cf84] hover:bg-[#4a2f17] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busy === "url" ? "Menyimpan..." : "Simpan URL Lagu"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
