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
  await prisma.guest.deleteMany({ where: { id: String(formData.get("id")), sender } });
  revalidatePath("/angga-isra");
  revalidatePath("/");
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
  await prisma.event.create({
    data: {
      sender,
      slug: slugify(String(formData.get("slug") || title)),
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
}

export async function addGift(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.gift.create({
    data: {
      sender,
      name: String(formData.get("name") ?? ""),
      accountNumber: String(formData.get("accountNumber") ?? ""),
      accountHolder: String(formData.get("accountHolder") ?? ""),
      type: String(formData.get("type") || "bank"),
    },
  });
  revalidatePath("/angga-isra");
}

export async function addPhoto(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  await prisma.galleryPhoto.create({
    data: {
      sender,
      src: String(formData.get("src") ?? ""),
      caption: String(formData.get("caption") ?? ""),
      aspect: String(formData.get("aspect") || "portrait"),
      sortOrder: Number(formData.get("sortOrder") || 0),
    },
  });
  revalidatePath("/angga-isra");
}

export async function saveSetting(formData: FormData) {
  await requireAdmin();
  const sender = await getAdminUsername();
  if (!sender) return;
  const section = String(formData.get("section") ?? "");
  const key = String(formData.get("key") ?? "");
  const value = String(formData.get("value") ?? "");
  if (!section || !key) return;
  await prisma.weddingSetting.upsert({
    where: { sender_section_key: { sender, section, key } },
    update: { value },
    create: { sender, section, key, value },
  });
  revalidatePath("/angga-isra");
  revalidatePath("/");
}

export async function logout() {
  await clearAdminSession();
  redirect("/login");
}
