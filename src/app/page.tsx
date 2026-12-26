import type { Metadata } from "next";
import WeddingExperience from "@/components/experience/WeddingExperience";
import { prisma } from "@/lib/prisma";
import { isAdminSessionValid } from "@/lib/admin-auth";
import { redirect } from "next/navigation";
import type { EventDetail, GalleryPhoto, GiftAccount, OpeningPhotoConfig, WishEntry } from "@/data/wedding";
import { WEDDING } from "@/data/wedding";

function getSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://angga-isra.online").trim();
  return (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).replace(/\/$/, "");
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ to?: string; code?: string; from?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const to = params.to?.trim();
  const code = (params.code ?? params.from)?.trim();
  let sender: "201" | "202" = code === "202" ? "202" : "201";

  if (to && code !== "201" && code !== "202") {
    const guest =
      (await prisma.guest.findFirst({
        where: { sender: "201", slug: { equals: to, mode: "insensitive" }, active: true },
        select: { sender: true },
      })) ??
      (await prisma.guest.findFirst({
        where: { sender: "202", slug: { equals: to, mode: "insensitive" }, active: true },
        select: { sender: true },
      }));
    if (guest?.sender === "202") sender = "202";
  }

  const primaryEvent = await prisma.event.findFirst({
    where: { sender, active: true },
    orderBy: { startAt: "asc" },
    select: { title: true, dateDisplay: true },
  });

  const title =
    sender === "202"
      ? "Isra Raini & Angga Okta Pratama"
      : "Angga Okta Pratama & Isra Raini";
  const eventLabel =
    primaryEvent?.title ??
    (sender === "202" ? "Akad Nikah & Resepsi pernikahan" : "Ngunduh Mantu / Resepsi pernikahan");
  const dateDisplay =
    primaryEvent?.dateDisplay ??
    (sender === "202" ? "Sabtu, 23 Januari 2027" : "Sabtu, 30 Januari 2027");
  const description = `${eventLabel} ${title} pada hari ${dateDisplay}`;
  const siteUrl = getSiteUrl();
  const ogImageUrl = `${siteUrl}/assets/og-couple.jpg?v=2`;
  const canonicalUrl = to ? `${siteUrl}/?to=${encodeURIComponent(to)}` : siteUrl;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "Undangan Angga & Isra",
      locale: "id_ID",
      type: "website",
      images: [
        {
          url: ogImageUrl,
          width: 800,
          height: 800,
          type: "image/jpeg",
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

function formatWishDate(date: Date): string {
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function toUtcCompact(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function defaultGiftsForSender(sender: "201" | "202"): GiftAccount[] {
  const primaryId = sender === "202" ? "seabank" : "mandiri";
  const primary = WEDDING.gifts.find((g) => g.id === primaryId);
  const ewallet = WEDDING.gifts.find((g) => g.id === "ewallet");
  return [primary, ewallet].filter((g): g is GiftAccount => Boolean(g));
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ to?: string; code?: string; from?: string }>;
}) {
  const params = await searchParams;
  const to = params.to?.trim();
  const adminSession = await isAdminSessionValid();
  if (!to) {
    redirect("/login");
  }

  const code = (params.code ?? params.from)?.trim();
  const explicitSender: "201" | "202" | null =
    code === "202" ? "202" : code === "201" ? "201" : null;
  const invalidCode = Boolean(code) && !explicitSender;

  let guestRow: {
    sender: string;
    name: string;
    suffix: string;
    category: string | null;
    active: boolean;
  } | null = null;

  if (to) {
    if (invalidCode) {
      guestRow = null;
    } else if (explicitSender) {
      // Strict sender validation: guest MUST exist & be active under the exact ?code= sender
      guestRow = await prisma.guest.findFirst({
        where: {
          sender: explicitSender,
          slug: { equals: to, mode: "insensitive" },
          active: true,
        },
        select: { sender: true, name: true, suffix: true, category: true, active: true },
      });
    } else {
      // No ?code= provided: check 201 first, then 202
      guestRow =
        (await prisma.guest.findFirst({
          where: { sender: "201", slug: { equals: to, mode: "insensitive" }, active: true },
          select: { sender: true, name: true, suffix: true, category: true, active: true },
        })) ??
        (await prisma.guest.findFirst({
          where: { sender: "202", slug: { equals: to, mode: "insensitive" }, active: true },
          select: { sender: true, name: true, suffix: true, category: true, active: true },
        }));
    }

    // Block access immediately if guest is not registered under this sender code
    if (!guestRow) {
      return (
        <main className="flex min-h-dvh items-center justify-center bg-[#0c0504] px-5 py-10 text-center">
          <div
            className="relative w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#d8b068]/35 px-8 py-12 shadow-[0_28px_80px_rgba(0,0,0,0.85)]"
            style={{
              background:
                "radial-gradient(ellipse 80% 70% at 50% 10%, rgba(108,74,34,0.45) 0%, rgba(36,22,10,0.96) 55%, rgba(16,9,4,0.99) 100%)",
            }}
          >
            <img
              src="/assets/akad/bg.jpg"
              alt=""
              aria-hidden
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-2"
              style={{
                borderStyle: "solid",
                borderWidth: "36px",
                borderColor: "transparent",
                borderImageSource: "url('/assets/akad/frame.webp')",
                borderImageSlice: 168,
                borderImageRepeat: "stretch",
                opacity: 0.85,
              }}
            />
            <div className="relative z-10">
              <div className="font-serif-display text-[10px] tracking-[0.3em] text-[#e6c478]/85 uppercase">
                Angga &amp; Isra
              </div>
              <h1 className="mt-3 font-serif-display text-[24px] sm:text-[26px] font-semibold tracking-[0.06em] gold-text">
                Undangan Tidak Ditemukan
              </h1>
              <p className="mt-4 font-serif-text text-[16px] leading-relaxed text-[#f0ddb6]/88">
                Maaf, nama tamu ini tidak terdaftar untuk kode pengirim tersebut. Mohon buka tautan undangan asli yang dikirimkan kepada Anda.
              </p>
              <div className="mt-6 font-mono text-[10px] tracking-[0.2em] text-[#d8b068]/65 uppercase">
                Akses Ditolak &middot; Kode {explicitSender ?? "—"}
              </div>
            </div>
          </div>
        </main>
      );
    }
  }

  const sender: "201" | "202" =
    explicitSender ?? (guestRow?.sender === "202" ? "202" : "201");

  let guestName: string | null = null;
  let guestLocation: string | null = null;

  const [dbWishes, dbGifts, dbEvents, dbPhotos, dbOpeningRows, dbAudioRow] = await Promise.all([
    prisma.wish.findMany({
      where: { sender },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.gift.findMany({
      where: { sender, active: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.event.findMany({
      where: { sender, active: true },
      orderBy: { startAt: "asc" },
    }),
    prisma.galleryPhoto.findMany({
      where: { sender, active: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.weddingSetting.findMany({
      where: { sender, section: "opening_slide" },
    }),
    prisma.weddingSetting.findUnique({
      where: { sender_section_key: { sender, section: "audio", key: "bgm" } },
      select: { value: true },
    }),
  ]);

  let bgmUrl: string | undefined;
  if (dbAudioRow?.value) {
    try {
      const parsed = JSON.parse(dbAudioRow.value) as { src?: string };
      if (parsed && typeof parsed.src === "string" && parsed.src.trim()) {
        bgmUrl = parsed.src.trim();
      }
    } catch {
      /* ignore malformed audio metadata */
    }
  }

  if (guestRow?.active) {
    const hasSuffix = /\b(dan|&)\s+.+$/i.test(guestRow.name);
    guestName = hasSuffix ? guestRow.name : `${guestRow.name} dan ${guestRow.suffix}`;
    guestLocation = guestRow.category;
  }

  // Primary date & countdown target per sender (overrideable via DB Event rows if configured)
  const fallbackDate =
    sender === "202"
      ? { display: "Sabtu, 23 Januari 2027", short: "23 · 01 · 2027", iso: "2027-01-23T08:00:00+07:00" }
      : { display: "Sabtu, 30 Januari 2027", short: "30 · 01 · 2027", iso: "2027-01-30T10:00:00+07:00" };

  const primaryDbEvent = dbEvents[0];
  const invitationDate = primaryDbEvent
    ? {
        display: primaryDbEvent.dateDisplay,
        short: [
          String(primaryDbEvent.startAt.getDate()).padStart(2, "0"),
          String(primaryDbEvent.startAt.getMonth() + 1).padStart(2, "0"),
          String(primaryDbEvent.startAt.getFullYear()),
        ].join(" · "),
      }
    : { display: fallbackDate.display, short: fallbackDate.short };

  const invitationTargetIso = primaryDbEvent
    ? primaryDbEvent.startAt.toISOString()
    : fallbackDate.iso;

  const initialWishes: WishEntry[] = dbWishes.map((w) => ({
    id: w.id,
    name: w.name,
    attendance: (["hadir", "berhalangan", "ragu"].includes(w.attendance)
      ? w.attendance
      : "hadir") as WishEntry["attendance"],
    guests: w.guests,
    message: w.message,
    createdAt: formatWishDate(w.createdAt),
  }));

  const initialGifts: GiftAccount[] =
    dbGifts.length > 0
      ? dbGifts.map((g) => ({
          id: g.id,
          bankName: g.name,
          accountNumber: g.accountNumber,
          accountHolder: g.accountHolder,
          type: g.type === "ewallet" ? "ewallet" : "bank",
        }))
      : defaultGiftsForSender(sender);

  const initialGallery: GalleryPhoto[] =
    dbPhotos.length > 0
      ? dbPhotos.map((p) => ({
          id: p.id,
          src: p.src,
          caption: p.caption,
          aspect: (["portrait", "landscape", "square"].includes(p.aspect)
            ? p.aspect
            : "portrait") as GalleryPhoto["aspect"],
        }))
      : WEDDING.gallery;

  const openingOverrideMap = new Map<string, { imageUrl?: string; objectPosition?: string }>();
  for (const row of dbOpeningRows) {
    try {
      const parsed = JSON.parse(row.value) as { imageUrl?: string; objectPosition?: string };
      if (parsed && typeof parsed === "object") openingOverrideMap.set(row.key, parsed);
    } catch {
      /* ignore malformed entry */
    }
  }
  const openingPhotos: OpeningPhotoConfig[] = WEDDING.openingPhotos.map((def) => {
    const ov = openingOverrideMap.get(def.slotKey);
    const pos =
      ov?.objectPosition === "top" || ov?.objectPosition === "center" || ov?.objectPosition === "bottom"
        ? ov.objectPosition
        : def.objectPosition;
    return {
      ...def,
      imageUrl: ov?.imageUrl && ov.imageUrl.trim() ? ov.imageUrl.trim() : def.imageUrl,
      objectPosition: pos,
    };
  });

  const customEvents: EventDetail[] = dbEvents.map((e, i) => {
    const startTime = e.startAt.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    });
    const endTime = e.endAt
      ? e.endAt.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Jakarta",
        })
      : "Selesai";
    return {
      id: i === 0 ? "akad-resepsi" : "ngunduh-mantu",
      indexLabel: `${String(i + 1).padStart(2, "0")} / 03`,
      title: e.title,
      subtitle: e.subtitle ?? (sender === "202" ? "Kediaman Mempelai Wanita" : "Kediaman Mempelai Pria"),
      dateDisplay: e.dateDisplay,
      isoStart: toUtcCompact(e.startAt),
      isoEnd: toUtcCompact(e.endAt ?? new Date(e.startAt.getTime() + 4 * 3600000)),
      sessions: [{ label: e.title, time: `${startTime} – ${endTime} WIB` }],
      venueName: e.venueName,
      address: e.address,
      city: e.city,
      mapsUrl: e.mapsUrl || WEDDING.events.akadResepsi.mapsUrl,
    };
  });

  return (
    <main className="relative min-h-dvh bg-[#0c0504]">
      {!to && adminSession && (
        <a
          href="/angga-isra"
          className="fixed right-3 top-3 z-[100] rounded-full border border-[#d8b66d]/35 bg-[#120907]/75 px-3 py-1.5 text-[11px] tracking-[0.12em] text-[#eddaa5] backdrop-blur"
        >
          angga-isra
        </a>
      )}
      <WeddingExperience
        initialGuest={guestName}
        initialGuestLocation={guestLocation}
        invitationDate={invitationDate}
        invitationTargetIso={invitationTargetIso}
        invitationCode={sender}
        initialWishes={initialWishes}
        initialGifts={initialGifts}
        initialGallery={initialGallery}
        openingPhotos={openingPhotos}
        bgmUrl={bgmUrl}
        dbEvents={customEvents}
      />
    </main>
  );
}
