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
  const sender: MomentSender = params.code === "202" ? "202" : "201";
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
