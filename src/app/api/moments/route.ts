import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAdminSessionValid } from "@/lib/admin-auth";
import {
  createMomentId,
  isCloudinaryConfigured,
  listMomentPhotos,
  sanitizeMomentFilter,
  sanitizeSender,
  uploadMomentToCloudinary,
  type MomentPhoto,
  type MomentSender,
} from "@/lib/moments";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawSender = url.searchParams.get("sender")?.trim();
  const isAdmin = await isAdminSessionValid();

  let filterSender: "all" | MomentSender;
  if (rawSender === "201" || rawSender === "202") {
    filterSender = rawSender;
  } else if (isAdmin && rawSender === "all") {
    filterSender = "all";
  } else {
    // Strictly block public cross-sender / unfiltered listing
    return NextResponse.json(
      { error: "Parameter sender wajib 201 atau 202." },
      { status: 400 },
    );
  }

  const data = await listMomentPhotos(filterSender);
  return NextResponse.json(
    {
      storage: isCloudinaryConfigured() ? "cloudinary" : "db",
      sender: filterSender,
      ...data,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Data unggahan tidak valid." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Pilih atau ambil foto terlebih dahulu." }, { status: 400 });
  }

  const mime = file.type.toLowerCase();
  if (!ALLOWED_MIME.has(mime)) {
    return NextResponse.json(
      { error: "Format harus JPG, PNG, atau WebP." },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Ukuran foto maksimal 8 MB." }, { status: 400 });
  }

  const sender = sanitizeSender(formData.get("sender"));
  const guestName =
    String(formData.get("guestName") ?? "")
      .trim()
      .slice(0, 60) || "Tamu";
  const caption = String(formData.get("caption") ?? "").trim().slice(0, 120) || undefined;
  const filter = sanitizeMomentFilter(formData.get("filter"));
  const id = createMomentId();
  const createdAt = new Date().toISOString();

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const useCloudinary = isCloudinaryConfigured();

  let photo: MomentPhoto;

  if (useCloudinary) {
    try {
      const uploaded = await uploadMomentToCloudinary({
        buffer,
        mime: mime === "image/jpg" ? "image/jpeg" : mime,
        sender,
        id,
        guestName,
      });
      photo = {
        id,
        sender,
        guestName,
        filter,
        caption,
        src: uploaded.src,
        downloadUrl: uploaded.downloadUrl,
        storage: "cloudinary",
        publicId: uploaded.publicId,
        size: buffer.length,
        width: uploaded.width,
        height: uploaded.height,
        createdAt,
      };
      await prisma.weddingSetting.create({
        data: {
          sender,
          section: "moment_meta",
          key: id,
          value: JSON.stringify(photo),
        },
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Gagal mengunggah ke Cloudinary." },
        { status: 500 },
      );
    }
  } else {
    // Graceful PostgreSQL fallback (works immediately before CLOUDINARY_* env vars are added)
    if (buffer.length > 2_500_000) {
      return NextResponse.json(
        { error: "Foto terlalu besar untuk penyimpanan sementara (maks. 2.5 MB). Kompres dulu atau hubungkan Cloudinary." },
        { status: 400 },
      );
    }
    const safeMime = mime === "image/jpg" ? "image/jpeg" : mime;
    const src = `/api/moments/${encodeURIComponent(id)}?sender=${sender}`;
    const downloadUrl = `/api/moments/${encodeURIComponent(id)}?sender=${sender}&download=1`;
    photo = {
      id,
      sender,
      guestName,
      filter,
      caption,
      src,
      downloadUrl,
      storage: "db",
      size: buffer.length,
      createdAt,
    };

    const filePayload = JSON.stringify({
      mime: safeMime,
      guestName,
      size: buffer.length,
      dataBase64: buffer.toString("base64"),
    });

    await prisma.$transaction([
      prisma.weddingSetting.create({
        data: {
          sender,
          section: "moment_file",
          key: id,
          value: filePayload,
        },
      }),
      prisma.weddingSetting.create({
        data: {
          sender,
          section: "moment_meta",
          key: id,
          value: JSON.stringify(photo),
        },
      }),
    ]);
  }

  revalidatePath("/momen");
  revalidatePath("/kamera");
  revalidatePath("/angga-isra/momen");

  return NextResponse.json({ ok: true, photo });
}
