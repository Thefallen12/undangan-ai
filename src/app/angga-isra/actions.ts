"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdminSessionValid, clearAdminSession, getAdminUsername } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

function generateInviteToken(length = 12): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789"; // unambiguous URL-safe chars
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

async function requireAdmin() {
  if (!(await isAdminSessionValid())) redirect("/login");
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function addGuest(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const sender = await getAdminUsername();
  if (!sender) return;
  const suffixChoice = String(formData.get("suffix") || "Partner");
  const suffix = suffixChoice === "__custom__"
    ? String(formData.get("customSuffix") || "").trim() || "Partner"
    : suffixChoice;
  // Always generate an unguessable crypto-random token unless admin explicitly types one
  let slug = generateInviteToken(12);
  let exists = await prisma.guest.findFirst({ where: { slug } });
  while (exists) {
    slug = generateInviteToken(12);
    exists = await prisma.guest.findFirst({ where: { slug } });
  }
  await prisma.guest.create({
    data: {
      sender,
      name,
      suffix,
      slug,
      category: String(formData.get("category") || "") || null,
      phone: String(formData.get("phone") || "") || null,
      notes: String(formData.get("notes") || "") || null,
    },
  });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function deleteGuest(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  const id = String(formData.get("id"));
  // Unlink wishes cleanly first to avoid FK constraint error if guest already sent a wish
  await prisma.wish.updateMany({ where: { guestId: id, sender }, data: { guestId: null } });
  await prisma.guest.deleteMany({ where: { id, sender } });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function regenerateGuestToken(guestId: string): Promise<string | null> {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return null;
  let slug = generateInviteToken(12);
  let exists = await prisma.guest.findFirst({ where: { slug } });
  while (exists) {
    slug = generateInviteToken(12);
    exists = await prisma.guest.findFirst({ where: { slug } });
  }
  const updated = await prisma.guest.updateMany({
    where: { id: guestId, sender },
    data: { slug },
  });
  if (updated.count === 0) return null;
  revalidatePath("/angga-isra");
  revalidatePath("/");
  return slug;
}

export async function updateGuestSuffix(guestId: string, suffix: string) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.guest.updateMany({
    where: { id: guestId, sender },
    data: { suffix: suffix.trim() || "Partner" },
  });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function addEvent(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;
  let slug = slugify(String(formData.get("slug") || `${title}-${sender}`));
  if (!slug) slug = `event-${sender}-${Date.now()}`;
  const existing = await prisma.event.findUnique({ where: { slug } });
  if (existing) slug = `${slug}-${Date.now().toString().slice(-4)}`;
  await prisma.event.create({
    data: {
      sender,
      slug,
      title,
      subtitle: String(formData.get("subtitle") || "") || null,
      dateDisplay: String(formData.get("dateDisplay") ?? ""),
      startAt: new Date(String(formData.get("startAt"))),
      endAt: formData.get("endAt") ? new Date(String(formData.get("endAt"))) : null,
      venueName: String(formData.get("venueName") ?? ""),
      address: String(formData.get("address") ?? ""),
      city: String(formData.get("city") ?? ""),
      mapsUrl: String(formData.get("mapsUrl") || "") || null,
    },
  });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function deleteEvent(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.event.deleteMany({ where: { id: String(formData.get("id")), sender } });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function addGift(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.gift.create({
    data: {
      sender,
      name: String(formData.get("name") ?? "").trim(),
      accountNumber: String(formData.get("accountNumber") ?? "").trim(),
      accountHolder: String(formData.get("accountHolder") ?? "").trim(),
      type: String(formData.get("type") || "bank"),
    },
  });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function deleteGift(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.gift.deleteMany({ where: { id: String(formData.get("id")), sender } });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function deleteWish(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.wish.deleteMany({ where: { id: String(formData.get("id")), sender } });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function addPhoto(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  const src = String(formData.get("src") ?? "").trim();
  const caption = String(formData.get("caption") ?? "").trim() || "Kenangan";
  if (!src) return;
  const validSrc =
    src.startsWith("/") ||
    src.startsWith("https://") ||
    src.startsWith("http://") ||
    /^data:image\/(webp|jpeg|jpg|png);base64,/i.test(src);
  if (!validSrc || src.length > 2_500_000) return;

  const rawAspect = String(formData.get("aspect") || "portrait");
  const aspect = ["portrait", "landscape", "square"].includes(rawAspect) ? rawAspect : "portrait";
  const sortOrder = Number(formData.get("sortOrder") || 0);

  await prisma.galleryPhoto.create({
    data: {
      sender,
      src,
      caption,
      aspect,
      sortOrder: Number.isFinite(sortOrder) ? Math.round(sortOrder) : 0,
    },
  });
  revalidatePath("/angga-isra");
  revalidatePath("/angga-isra/galeri");
  revalidatePath("/");
}

export async function deletePhoto(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.galleryPhoto.deleteMany({ where: { id: String(formData.get("id")), sender } });
  revalidatePath("/angga-isra");
  revalidatePath("/angga-isra/galeri");
  revalidatePath("/");
}

export async function seedDefaultGallery() {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  const existing = await prisma.galleryPhoto.count({ where: { sender } });
  if (existing > 0) return;
  const { WEDDING } = await import("@/data/wedding");
  await prisma.galleryPhoto.createMany({
    data: WEDDING.gallery.map((ph, idx) => ({
      sender,
      src: ph.src,
      caption: ph.caption,
      aspect: ph.aspect,
      sortOrder: idx + 1,
      active: true,
    })),
  });
  revalidatePath("/angga-isra");
  revalidatePath("/angga-isra/galeri");
  revalidatePath("/");
}

export async function movePhotoOrder(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  const id = String(formData.get("id") ?? "");
  const dir = String(formData.get("dir") ?? "");
  const list = await prisma.galleryPhoto.findMany({
    where: { sender },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  const idx = list.findIndex((p) => p.id === id);
  if (idx < 0) return;
  const targetIdx = dir === "up" ? idx - 1 : dir === "down" ? idx + 1 : -1;
  if (targetIdx < 0 || targetIdx >= list.length) return;
  const nextList = [...list];
  [nextList[idx], nextList[targetIdx]] = [nextList[targetIdx], nextList[idx]];
  await prisma.$transaction(
    nextList.map((p, i) =>
      prisma.galleryPhoto.update({
        where: { id: p.id },
        data: { sortOrder: i + 1 },
      }),
    ),
  );
  revalidatePath("/angga-isra");
  revalidatePath("/angga-isra/galeri");
  revalidatePath("/");
}

export async function saveSetting(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  const section = String(formData.get("section") ?? "").trim();
  const key = String(formData.get("key") ?? "").trim();
  const value = String(formData.get("value") ?? "").trim();
  if (!section || !key) return;
  await prisma.weddingSetting.upsert({
    where: { sender_section_key: { sender, section, key } },
    update: { value },
    create: { sender, section, key, value },
  });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function deleteSetting(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.weddingSetting.deleteMany({ where: { id: String(formData.get("id")), sender } });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function saveOpeningPhoto(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  const slotKey = String(formData.get("slotKey") ?? "").trim();
  if (!["slot1", "slot2", "slot3", "slot4"].includes(slotKey)) return;
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  if (!imageUrl) return;
  const valid =
    imageUrl.startsWith("/") ||
    imageUrl.startsWith("https://") ||
    imageUrl.startsWith("http://") ||
    /^data:image\/(webp|jpeg|jpg|png);base64,/i.test(imageUrl);
  if (!valid || imageUrl.length > 2_500_000) return;

  const rawPos = String(formData.get("objectPosition") ?? "top");
  const objectPosition = ["top", "center", "bottom"].includes(rawPos) ? rawPos : "top";
  const value = JSON.stringify({ imageUrl, objectPosition });

  await prisma.weddingSetting.upsert({
    where: { sender_section_key: { sender, section: "opening_slide", key: slotKey } },
    update: { value },
    create: { sender, section: "opening_slide", key: slotKey, value },
  });
  revalidatePath("/angga-isra");
  revalidatePath("/angga-isra/pembuka");
  revalidatePath("/");
}

export async function resetOpeningPhoto(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  const slotKey = String(formData.get("slotKey") ?? "").trim();
  if (!["slot1", "slot2", "slot3", "slot4"].includes(slotKey)) return;
  await prisma.weddingSetting.deleteMany({
    where: { sender, section: "opening_slide", key: slotKey },
  });
  revalidatePath("/angga-isra");
  revalidatePath("/angga-isra/pembuka");
  revalidatePath("/");
}

export async function saveAudioUrl(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return { ok: false as const, error: "Sesi admin tidak valid." };
  const src = String(formData.get("src") ?? "").trim();
  if (!src) return { ok: false as const, error: "Masukkan URL atau path audio." };
  const valid =
    (src.startsWith("/") && !src.startsWith("//")) ||
    src.startsWith("https://") ||
    src.startsWith("http://");
  if (!valid || src.length > 1000) {
    return {
      ok: false as const,
      error: "URL harus diawali /, https://, atau http://.",
    };
  }
  const rawTitle = String(formData.get("title") ?? "").trim();
  const fallbackName =
    src.split("?")[0].split("/").pop()?.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() ||
    "Lagu Kustom";
  const title = rawTitle || fallbackName;
  const updatedAt = new Date().toISOString();
  const metaPayload = JSON.stringify({ mode: "url", title, src, updatedAt });

  await prisma.$transaction([
    prisma.weddingSetting.deleteMany({
      where: { sender, section: "audio_file", key: "data" },
    }),
    prisma.weddingSetting.upsert({
      where: { sender_section_key: { sender, section: "audio", key: "bgm" } },
      update: { value: metaPayload },
      create: { sender, section: "audio", key: "bgm", value: metaPayload },
    }),
  ]);

  revalidatePath("/");
  revalidatePath("/angga-isra/lagu");
  return { ok: true as const, src, title, mode: "url" as const, updatedAt };
}

export async function resetAudio() {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.weddingSetting.deleteMany({
    where: {
      sender,
      OR: [
        { section: "audio_file", key: "data" },
        { section: "audio", key: "bgm" },
      ],
    },
  });
  revalidatePath("/");
  revalidatePath("/angga-isra/lagu");
}

export async function logout() {
  await clearAdminSession();
  redirect("/login");
}
