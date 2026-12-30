import type { Metadata } from "next";
import { SENDER_EVENT_INFO, type MomentSender } from "@/lib/moments-shared";
import DisposableCamera from "@/components/moments/DisposableCamera";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kamera QR Kenangan — Angga & Isra",
  description: "Abadikan momen spesial pernikahan Angga & Isra dengan filter film estetik.",
};

export default async function KameraPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; to?: string }>;
}) {
  const params = await searchParams;
  const rawCode = params.code?.trim();
  const sender: MomentSender | null =
    rawCode === "201" ? "201" : rawCode === "202" ? "202" : null;

  if (!sender) {
    return (
      <main
        className="admin-shell flex min-h-dvh items-center justify-center px-5 py-10 text-center text-[#f2dfb4]"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 10%, rgba(128,84,36,0.36) 0%, rgba(28,17,9,0.96) 55%, #110804 100%)",
        }}
      >
        <div className="w-full max-w-[440px] rounded-2xl border border-[#d8b068]/32 bg-[#1a0f08]/92 px-7 py-10 shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
          <div className="font-mono text-[10px] tracking-[0.24em] text-[#d8b068]/80 uppercase">
            Angga &amp; Isra
          </div>
          <h1 className="mt-2 font-serif-display text-[22px] font-semibold gold-text">
            Kode QR Acara Diperlukan
          </h1>
          <p className="mt-3 text-[13.5px] leading-relaxed text-[#e5cfa0]/85">
            Silakan pindai QR Code kamera yang tersedia di lokasi acara (<strong className="text-[#fae6b6]">201</strong> atau <strong className="text-[#fae6b6]">202</strong>).
          </p>
        </div>
      </main>
    );
  }

  const info = SENDER_EVENT_INFO[sender];

  return (
    <DisposableCamera
      sender={sender}
      eventLabel={info.label}
      dateStamp={info.dateStamp}
      initialGuest={params.to?.trim() || null}
    />
  );
}
