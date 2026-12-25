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

export default function WhatsAppGuestLink({
  guestId,
  name,
  suffix: initialSuffix = "Partner",
  phone,
  slug: initialSlug,
  baseUrl,
}: Props) {
  const [suffix, setSuffix] = useState(initialSuffix);
  const [slug, setSlug] = useState(initialSlug);

  useEffect(() => {
    if (!guestId) return;
    const onSuffix = (event: Event) => setSuffix((event as CustomEvent<string>).detail);
    const onSlug = (event: Event) => setSlug((event as CustomEvent<string>).detail);
    window.addEventListener(`guest-suffix:${guestId}`, onSuffix);
    window.addEventListener(`guest-slug:${guestId}`, onSlug);
    return () => {
      window.removeEventListener(`guest-suffix:${guestId}`, onSuffix);
      window.removeEventListener(`guest-slug:${guestId}`, onSlug);
    };
  }, [guestId]);

  const digits = normalizePhone(phone ?? "");
  if (!digits) {
    return <span className="text-[11px] italic text-[#bfa676]/55">Belum ada</span>;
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
    const whatsappUrl = `https://web.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "whatsapp_web");
  };

  return (
    <button
      type="button"
      onClick={openWhatsApp}
      className="cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/45 bg-emerald-900/65 px-3 py-1.5 text-[11px] font-medium text-emerald-100 transition hover:bg-emerald-800/80"
    >
      Kirim WA
    </button>
  );
}
