"use client";

import { useEffect, useState } from "react";
import { regenerateGuestToken, updateGuestSuffix } from "./actions";
import { buildWhatsAppInvitationMessage } from "@/lib/whatsapp-template";

type Props = {
  guestId: string;
  name: string;
  slug: string;
  sender: "201" | "202";
  initialSuffix: string;
  baseUrl?: string;
};

const OPTIONS = ["Partner", "Keluarga", "Keluarga Besar"];

export default function GuestLinkManager({
  guestId,
  name,
  slug: initialSlug,
  sender,
  initialSuffix,
  baseUrl,
}: Props) {
  const [slug, setSlug] = useState(initialSlug);
  const [suffix, setSuffix] = useState(initialSuffix);
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [origin, setOrigin] = useState(baseUrl ?? "");
  const [custom, setCustom] = useState(!OPTIONS.includes(initialSuffix) ? initialSuffix : "");

  useEffect(() => {
    if (!baseUrl && typeof window !== "undefined") setOrigin(window.location.origin);
  }, [baseUrl]);

  const link = `${origin.replace(/\/$/, "")}/?to=${encodeURIComponent(slug)}`;

  const changeSuffix = async (value: string) => {
    const next = value === "__custom__" ? custom || "Partner" : value;
    setSuffix(next);
    window.dispatchEvent(new CustomEvent(`guest-suffix:${guestId}`, { detail: next }));
    await updateGuestSuffix(guestId, next);
  };

  const changeCustom = async (value: string) => {
    setCustom(value);
    if (value.trim()) {
      setSuffix(value.trim());
      window.dispatchEvent(new CustomEvent(`guest-suffix:${guestId}`, { detail: value.trim() }));
      await updateGuestSuffix(guestId, value.trim());
    }
  };

  const copyLink = async () => {
    const message = buildWhatsAppInvitationMessage({
      name,
      suffix,
      inviteUrl: link,
      sender,
    });
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      /* ignore */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const rotateToken = async () => {
    if (!window.confirm("Buat ulang token link? Link lama tamu ini tidak akan bisa dibuka lagi.")) return;
    setRotating(true);
    try {
      const next = await regenerateGuestToken(guestId);
      if (next) {
        setSlug(next);
        window.dispatchEvent(new CustomEvent(`guest-slug:${guestId}`, { detail: next }));
      }
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 min-w-[280px]">
      <span
        className="rounded-md border border-[#d8b068]/30 bg-[#1a0f07]/85 px-2 py-1 font-mono text-[10px] text-[#e8cb8a]"
        title={`Kode pengirim ${sender}`}
      >
        {slug}
      </span>
      <select
        value={OPTIONS.includes(suffix) ? suffix : "__custom__"}
        onChange={(event) => changeSuffix(event.target.value)}
        className="rounded-lg border border-[#d8b068]/32 bg-[#1c1008] px-2 py-1 text-[11px] text-[#f3dfb2] focus:border-[#f0cf84] focus:outline-none"
        aria-label="Sufiks nama undangan"
      >
        {OPTIONS.map((option) => (
          <option key={option}>{option}</option>
        ))}
        <option value="__custom__">Lainnya...</option>
      </select>
      {!OPTIONS.includes(suffix) && (
        <input
          value={custom}
          onChange={(event) => changeCustom(event.target.value)}
          className="w-24 rounded-lg border border-[#d8b068]/32 bg-[#1c1008] px-2 py-1 text-[11px] text-[#f3dfb2] focus:border-[#f0cf84] focus:outline-none"
          aria-label="Sufiks nama lainnya"
        />
      )}
      <button
        type="button"
        onClick={copyLink}
        className="cursor-pointer whitespace-nowrap rounded-lg border border-[#d8b068]/42 bg-[#362312] px-2.5 py-1 text-[11px] font-medium text-[#fae7b6] transition hover:bg-[#493019]"
      >
        {copied ? "Tersalin ✓" : "Salin"}
      </button>
      <a
        href={`/?to=${encodeURIComponent(slug)}`}
        target="_blank"
        rel="noreferrer"
        className="whitespace-nowrap rounded-lg border border-[#d8b068]/28 bg-[#20130a] px-2.5 py-1 text-[11px] text-[#e3c88d] transition hover:border-[#e6c478] hover:text-[#fff0c6]"
      >
        Buka ↗
      </a>
      <button
        type="button"
        disabled={rotating}
        onClick={rotateToken}
        title="Ganti token unik link"
        className="cursor-pointer whitespace-nowrap rounded-lg border border-[#d8b068]/22 bg-[#1a0f08] px-2 py-1 text-[11px] text-[#c9ad76] transition hover:border-[#e6c478]/60 hover:text-[#f4dc9e] disabled:opacity-50"
      >
        {rotating ? "..." : "↻"}
      </button>
    </div>
  );
}
