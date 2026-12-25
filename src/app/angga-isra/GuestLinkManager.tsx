"use client";

import { useState } from "react";
import { updateGuestSuffix } from "./actions";

type Props = {
  guestId: string;
  slug: string;
  sender: "201" | "202";
  initialSuffix: string;
  baseUrl?: string;
};

const OPTIONS = ["Partner", "Keluarga", "Keluarga Besar"];

export default function GuestLinkManager({ guestId, slug, sender, initialSuffix, baseUrl }: Props) {
  const [suffix, setSuffix] = useState(initialSuffix);
  const [copied, setCopied] = useState(false);
  const [custom, setCustom] = useState(!OPTIONS.includes(initialSuffix) ? initialSuffix : "");

  const origin = baseUrl || (typeof window !== "undefined" ? window.location.origin : "");
  // Clean unguessable link — sender (201/202) stays hidden server-side in PostgreSQL
  const link = `${origin.replace(/\/$/, "")}/?to=${encodeURIComponent(slug)}`;

  const changeSuffix = async (value: string) => {
    const next = value === "__custom__" ? (custom || "Partner") : value;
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
    await navigator.clipboard.writeText(link);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex min-w-[260px] items-center gap-2">
      <code className="rounded bg-slate-100 px-1.5 py-1 text-[10px] font-semibold text-slate-700">{sender}</code>
      <select
        value={OPTIONS.includes(suffix) ? suffix : "__custom__"}
        onChange={(event) => changeSuffix(event.target.value)}
        className="rounded-md border border-slate-300 px-2 py-1.5 text-xs"
        aria-label="Sufiks nama undangan"
      >
        {OPTIONS.map((option) => <option key={option}>{option}</option>)}
        <option value="__custom__">Lainnya...</option>
      </select>
      {!OPTIONS.includes(suffix) && (
        <input
          value={custom}
          onChange={(event) => changeCustom(event.target.value)}
          className="w-24 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
          aria-label="Sufiks nama lainnya"
        />
      )}
      <button type="button" onClick={copyLink} className="whitespace-nowrap rounded-md bg-slate-800 px-2 py-1.5 text-xs text-white">
        {copied ? "Tersalin" : "Salin"}
      </button>
    </div>
  );
}
