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
  sender = "201",
  baseUrl,
}: Props) {
  const [suffix, setSuffix] = useState(initialSuffix);
  const [slug, setSlug] = useState(initialSlug);
  const [copiedMsg, setCopiedMsg] = useState(false);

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

  const buildMessage = () => {
    const origin = (baseUrl || window.location.origin).replace(/\/$/, "");
    const inviteUrl = `${origin}/?to=${encodeURIComponent(slug)}`;
    const displayName = /\b(dan|&)\s+.+$/i.test(name) ? name : `${name} dan ${suffix}`;
    const coupleLine =
      sender === "202"
        ? "Isra Raini & Angga Okta Pratama"
        : "Angga Okta Pratama & Isra Raini";
    return (
      `Assalamu'alaikum. Wr. Wb.\n\n` +
      `Dengan Rahmat dan Ridho Allah SWT. Kami bermaksud memberikan kabar gembira, serta memohon do'a restu Bapak/Ibu/Saudara/i pada acara pernikahan kami,\n\n` +
      `${coupleLine}\n\n` +
      `Kepada Yth: ${displayName}\n` +
      `klik tautan berikut untuk menuju undangan pernikahan kami.\n\n` +
      `${inviteUrl}\n\n` +
      `Merupakan suatu kehormatan dan kebahagiaan apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan do’a restu pada acara Pernikahan kami.\n\n` +
      `Atas perhatiannya kami sampaikan terimakasih.\n\n` +
      `Wassalamu'alaikum. Wr. Wb`
    );
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(buildMessage());
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const digits = normalizePhone(phone ?? "");

  const openWhatsApp = () => {
    if (!digits) return;
    const whatsappUrl = `https://web.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(buildMessage())}`;
    window.open(whatsappUrl, "whatsapp_web");
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={copyMessage}
        className="cursor-pointer inline-flex items-center whitespace-nowrap rounded-lg border border-[#d8b068]/38 bg-[#2a1a0d] px-2.5 py-1.5 text-[11px] font-medium text-[#f4dfae] transition hover:border-[#f0cf84] hover:bg-[#3a2513]"
      >
        {copiedMsg ? "Tersalin ✓" : "Salin Pesan"}
      </button>
      {digits && (
        <button
          type="button"
          onClick={openWhatsApp}
          className="cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/45 bg-emerald-900/65 px-3 py-1.5 text-[11px] font-medium text-emerald-100 transition hover:bg-emerald-800/80"
        >
          Kirim WA
        </button>
      )}
    </div>
  );
}
