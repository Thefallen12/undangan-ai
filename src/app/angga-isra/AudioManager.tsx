"use client";

import { useRef, useState } from "react";
import { saveAudioUrl } from "./actions";

export interface AudioManagerState {
  mode: "default" | "library" | "upload" | "url";
  trackId?: string;
  title: string;
  src: string;
  updatedAt?: string;
}

export interface AudioLibraryItem {
  id: string;
  title: string;
  fileName?: string;
  mime?: string;
  size?: number;
  src: string;
  uploadedBy: string;
  createdAt: string;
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
  initialLibrary,
  defaultSrc,
  defaultTitle,
  sender,
}: {
  initial: AudioManagerState;
  initialLibrary: AudioLibraryItem[];
  defaultSrc: string;
  defaultTitle: string;
  sender: "201" | "202";
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState<AudioManagerState>(initial);
  const [library, setLibrary] = useState<AudioLibraryItem[]>(initialLibrary);
  const [uploadTitle, setUploadTitle] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [urlInput, setUrlInput] = useState(initial.mode === "url" ? initial.src : "");
  const [urlTitle, setUrlTitle] = useState(initial.mode === "url" ? initial.title : "");
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const badge =
    current.mode === "library" || current.mode === "upload"
      ? { text: "Koleksi DB", cls: "border-emerald-400/35 bg-emerald-950/50 text-emerald-200" }
      : current.mode === "url"
        ? { text: "URL Kustom", cls: "border-sky-400/35 bg-sky-950/50 text-sky-200" }
        : { text: "Bawaan", cls: "border-[#d8b068]/32 bg-[#2a1a0c]/80 text-[#ecd194]" };

  const updatedLabel = formatUpdatedAt(current.updatedAt);

  const isTrackActive = (item: AudioLibraryItem) =>
    current.trackId === item.id || current.src === item.src;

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
    setStatus("Mengunggah lagu ke koleksi database...");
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
        trackId?: string;
        size?: number;
        track?: AudioLibraryItem;
      };
      if (!res.ok || !data.ok || !data.src) {
        throw new Error(data.error || "Gagal mengunggah lagu.");
      }
      if (data.track) {
        setLibrary((prev) => [data.track!, ...prev]);
      }
      setCurrent({
        mode: "library",
        trackId: data.trackId,
        title: data.title || selectedFile.name,
        src: data.src,
        updatedAt: new Date().toISOString(),
      });
      setSelectedFile(null);
      setUploadTitle("");
      if (fileRef.current) fileRef.current.value = "";
      setStatus(
        `Lagu ditambahkan ke koleksi & langsung dipakai (${data.size ? formatSizeMb(data.size) : "OK"}) ✓`,
      );
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? err.message : "Gagal mengunggah lagu.");
    } finally {
      setBusy(null);
    }
  };

  const handleUseTrack = async (trackId: string, label: string) => {
    setBusy(`use:${trackId}`);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch("/api/audio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        mode?: AudioManagerState["mode"];
        trackId?: string;
        title?: string;
        src?: string;
        updatedAt?: string;
      };
      if (!res.ok || !data.ok || !data.src) {
        throw new Error(data.error || "Gagal mengganti lagu.");
      }
      setCurrent({
        mode: data.mode ?? "library",
        trackId: data.trackId,
        title: data.title ?? label,
        src: data.src,
        updatedAt: data.updatedAt,
      });
      setStatus(`Lagu aktif diganti ke "${data.title ?? label}" tanpa upload ulang ✓`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengganti lagu.");
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteTrack = async (item: AudioLibraryItem) => {
    if (!window.confirm(`Hapus lagu "${item.title}" dari koleksi permanen?`)) return;
    setBusy(`del:${item.id}`);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(`/api/audio?id=${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus lagu.");
      setLibrary((prev) => prev.filter((t) => t.id !== item.id));
      if (isTrackActive(item)) {
        setCurrent({ mode: "default", trackId: "default", title: defaultTitle, src: defaultSrc });
      }
      setStatus(`Lagu "${item.title}" dihapus dari koleksi.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus lagu.");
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
        trackId: undefined,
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
    await handleUseTrack("default", defaultTitle);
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
              {busy === "use:default" ? "Mereset..." : "Pakai Lagu Bawaan"}
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#d8b068]/18 bg-[#120905]/85 p-3">
          <audio key={current.src} controls preload="metadata" src={current.src} className="w-full h-10" />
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

      {/* Reusable Shared Audio Library */}
      <div className="rounded-2xl border border-[#d8b068]/26 bg-[#180e07]/78 p-4 sm:p-5 shadow-[0_12px_30px_rgba(0,0,0,0.34)]">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] tracking-[0.16em] text-[#d8b068]/75 uppercase">
              Koleksi Lagu Tersimpan · Sekali Upload
            </div>
            <h3 className="mt-0.5 font-serif-display text-[16px] font-semibold text-[#f6e4ba]">
              Pilih &amp; Tukar Lagu ({library.length + 1} Tersedia)
            </h3>
            <p className="mt-0.5 text-[11.5px] text-[#d4b880]/75">
              Semua lagu yang sudah pernah diunggah tersimpan di sini dan bisa langsung dipakai ulang untuk akun <strong className="text-[#fae6b6]">201</strong> maupun <strong className="text-[#fae6b6]">202</strong> tanpa upload ulang.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {/* Default built-in track row */}
          <div
            className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
              current.mode === "default"
                ? "border-emerald-400/40 bg-emerald-950/20"
                : "border-[#d8b068]/18 bg-[#120905]/70"
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-medium text-[13.5px] text-[#fae6b6]">
                  {defaultTitle}
                </span>
                <span className="rounded-full border border-[#d8b068]/30 bg-[#27180c] px-2 py-0.5 font-mono text-[9.5px] text-[#e7cf98] uppercase">
                  Bawaan
                </span>
                {current.mode === "default" && (
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-950/55 px-2 py-0.5 font-mono text-[9.5px] text-emerald-200 uppercase">
                    Sedang Dipakai
                  </span>
                )}
              </div>
              <audio controls preload="none" src={defaultSrc} className="mt-2 h-8 w-full max-w-[420px]" />
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={busy !== null || current.mode === "default"}
                onClick={handleReset}
                className="cursor-pointer whitespace-nowrap rounded-xl border border-[#f5dfa1]/60 bg-[#3a2614] px-3.5 py-2 text-[11px] font-medium text-[#fae6b6] transition hover:bg-[#4d331b] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {current.mode === "default" ? "Aktif" : "Gunakan"}
              </button>
            </div>
          </div>

          {/* Uploaded library tracks */}
          {library.map((item) => {
            const active = isTrackActive(item);
            return (
              <div
                key={item.id}
                className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                  active
                    ? "border-emerald-400/40 bg-emerald-950/20"
                    : "border-[#d8b068]/18 bg-[#120905]/70"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium text-[13.5px] text-[#fae6b6]">
                      {item.title}
                    </span>
                    <span className="rounded-full border border-[#d8b068]/26 bg-[#24150a] px-2 py-0.5 font-mono text-[9.5px] text-[#e0c486]">
                      Oleh {item.uploadedBy}
                    </span>
                    {item.size ? (
                      <span className="font-mono text-[10px] text-[#cbb077]/70">
                        {formatSizeMb(item.size)}
                      </span>
                    ) : null}
                    {active && (
                      <span className="rounded-full border border-emerald-400/40 bg-emerald-950/55 px-2 py-0.5 font-mono text-[9.5px] text-emerald-200 uppercase">
                        Sedang Dipakai
                      </span>
                    )}
                  </div>
                  <audio controls preload="none" src={item.src} className="mt-2 h-8 w-full max-w-[420px]" />
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={busy !== null || active}
                    onClick={() => handleUseTrack(item.id, item.title)}
                    className="cursor-pointer whitespace-nowrap rounded-xl border border-[#f5dfa1]/65 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-3.5 py-2 font-serif-display text-[10px] font-semibold tracking-[0.12em] text-[#1c1006] uppercase transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {busy === `use:${item.id}` ? "Memilih..." : active ? "Aktif" : "Gunakan"}
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => handleDeleteTrack(item)}
                    className="cursor-pointer whitespace-nowrap rounded-xl border border-rose-400/32 bg-rose-950/35 px-3 py-2 text-[11px] text-rose-200 transition hover:bg-rose-900/55 disabled:opacity-40"
                  >
                    {busy === `del:${item.id}` ? "..." : "Hapus"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upload & URL Forms side-by-side on desktop */}
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleUploadSubmit}
          className="flex flex-col rounded-2xl border border-[#d8b068]/24 bg-[#180e07]/75 p-4 sm:p-5 shadow-[0_12px_30px_rgba(0,0,0,0.32)]"
        >
          <div className="mb-3">
            <div className="font-mono text-[10px] tracking-[0.16em] text-[#d8b068]/75 uppercase">
              Opsi 1 · Tambah ke Koleksi
            </div>
            <h3 className="mt-0.5 font-serif-display text-[16px] font-semibold text-[#f6e4ba]">
              Unggah Lagu Baru
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-[#d4b880]/75">
              Lagu lama tidak akan tertimpa — setiap file baru langsung masuk ke koleksi dan bisa ditukar kapan saja.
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
              {busy === "upload" ? "Mengunggah..." : "Simpan ke Koleksi & Gunakan"}
            </button>
          </div>
        </form>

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
              Catatan: Beberapa URL eksternal membatasi CORS untuk Web Audio API. Untuk hasil paling stabil di HP &amp; WhatsApp, disarankan memakai <strong className="text-[#fae6b6]">Unggah Lagu Baru</strong> di samping.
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
