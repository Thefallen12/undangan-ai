import type { Metadata } from "next";
import { isCloudinaryConfigured, listMomentPhotos, type MomentSender } from "@/lib/moments";
import PublicMomentsGallery from "@/components/moments/PublicMomentsGallery";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Album Momen — Angga & Isra",
  description: "Album foto kenangan tamu undangan Angga & Isra.",
};

export default async function MomenPage({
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
            Album Terpisah Per Acara
          </h1>
          <p className="mt-3 text-[13.5px] leading-relaxed text-[#e5cfa0]/85">
            Silakan pindai QR Code acara atau buka tautan album khusus acara Anda (<strong className="text-[#fae6b6]">201</strong> atau <strong className="text-[#fae6b6]">202</strong>) untuk melihat dan mengunduh foto.
          </p>
        </div>
      </main>
    );
  }

  // Strict tenant isolation: fetch ONLY photos belonging to this QR code's sender
  const data = await listMomentPhotos(sender);

  return (
    <PublicMomentsGallery
      sender={sender}
      initialPhotos={data.photos}
      initialStats={data.stats}
      storage={isCloudinaryConfigured() ? "cloudinary" : "db"}
      initialGuest={params.to?.trim() || null}
    />
  );
}
