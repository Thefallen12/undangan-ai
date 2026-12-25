"use client";

import { useEffect, useState } from "react";

type Props = {
  guestId?: string;
  name: string;
  suffix?: string;
  phone?: string | null;
  slug: string;
  sender?: "201" | "202" | null;
  baseUrl?: string;
};

function normalizePhone(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return digits;
}

export default function WhatsAppGuestLink({ guestId, name, suffix: initialSuffix = "Partner", phone, slug, sender, baseUrl }: Props) {
  const [suffix, setSuffix] = useState(initialSuffix);
  useEffect(() => {
    if (!guestId) return;
    const handler = (event: Event) => setSuffix((event as CustomEvent<string>).detail);
    window.addEventListener(`guest-suffix:${guestId}`, handler);
    return () => window.removeEventListener(`guest-suffix:${guestId}`, handler);
  }, [guestId]);
  const digits = normalizePhone(phone ?? "");
  if (!digits) {
    return <span className="text-xs text-slate-400">Nomor belum ada</span>;
  }

  const openWhatsApp = () => {
    const origin = baseUrl || window.location.origin;
    const inviteUrl = `${origin.replace(/\/$/, "")}/?to=${encodeURIComponent(slug)}`;
    const displayName = /\b(dan|&)\s+.+$/i.test(name) ? name : `${name} dan ${suffix}`;
    const message =
      `Assalamu'alaikum ${displayName},\n\n` +
      `Dengan penuh rasa syukur, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri pernikahan Angga & Isra.\n\n` +
      `Buka undangan: ${inviteUrl}\n\n` +
      `Terima kasih.`;
    const whatsappUrl =
      `https://web.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(message)}`;

    // A named browsing context is reused by later clicks instead of creating a new tab.
    // Existing manually-created unnamed tabs cannot be discovered or controlled by page JavaScript.
    window.open(whatsappUrl, "whatsapp_web");
  };

  return (
    <button
      type="button"
      onClick={openWhatsApp}
      className="inline-flex rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
    >
      Kirim WA
    </button>
  );
}
