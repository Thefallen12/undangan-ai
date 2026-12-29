import type { Metadata } from "next";
import { isCloudinaryConfigured, listMomentPhotos, type MomentSender } from "@/lib/moments";
import PublicMomentsGallery from "@/components/moments/PublicMomentsGallery";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Momen Bersama — Angga & Isra",
  description: "Album foto publik & kamera kenangan tamu undangan Angga & Isra (201 & 202).",
};

export default async function MomenPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; to?: string }>;
}) {
  const params = await searchParams;
  const initialFilter: "all" | MomentSender =
    params.code === "201" ? "201" : params.code === "202" ? "202" : "all";
  const data = await listMomentPhotos("all");

  return (
    <PublicMomentsGallery
      initialPhotos={data.photos}
      initialStats={data.stats}
      initialFilter={initialFilter}
      storage={isCloudinaryConfigured() ? "cloudinary" : "db"}
      initialGuest={params.to?.trim() || null}
    />
  );
}
