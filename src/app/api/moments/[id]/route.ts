import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAdminSessionValid } from "@/lib/admin-auth";
import { deleteMomentFromCloudinary, type MomentPhoto } from "@/lib/moments";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = new URL(request.url);
  const download = url.searchParams.get("download") === "1";
  const senderParam = url.searchParams.get("sender")?.trim();
  const isAdmin = await isAdminSessionValid();

  if (senderParam !== "201" && senderParam !== "202" && !isAdmin) {
    return NextResponse.json({ error: "Kode acara tidak valid." }, { status: 400 });
  }
  const senderFilter = senderParam === "202" ? "202" : senderParam === "201" ? "201" : null;

  // Check metadata row strictly scoped to the requested sender (prevent cross-QR access)
  const metaRow = await prisma.weddingSetting.findFirst({
    where: {
      section: "moment_meta",
      key: id,
      ...(senderFilter ? { sender: senderFilter } : {}),
    },
    select: { sender: true, value: true },
  });

  if (!metaRow) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  let meta: Partial<MomentPhoto> = {};
  try {
    meta = JSON.parse(metaRow.value) as Partial<MomentPhoto>;
  } catch {
    return NextResponse.json({ error: "Metadata rusak." }, { status: 500 });
  }

  if (meta.storage === "cloudinary" && meta.src) {
    const target = download && meta.downloadUrl ? meta.downloadUrl : meta.src;
    return NextResponse.redirect(target, 302);
  }

  // DB fallback binary streaming
  const fileRow = await prisma.weddingSetting.findUnique({
    where: {
      sender_section_key: {
        sender: metaRow.sender,
        section: "moment_file",
        key: id,
      },
    },
    select: { value: true },
  });

  if (!fileRow?.value) {
    return NextResponse.json({ error: "File foto tidak ditemukan." }, { status: 404 });
  }

  let parsed: { mime?: string; guestName?: string; dataBase64?: string };
  try {
    parsed = JSON.parse(fileRow.value) as { mime?: string; guestName?: string; dataBase64?: string };
  } catch {
    return NextResponse.json({ error: "File foto rusak." }, { status: 500 });
  }

  if (!parsed.dataBase64) {
    return NextResponse.json({ error: "Data kosong." }, { status: 404 });
  }

  const buffer = Buffer.from(parsed.dataBase64, "base64");
  const contentType = parsed.mime || "image/jpeg";
  const ext = contentType.includes("webp") ? "webp" : contentType.includes("png") ? "png" : "jpg";
  const safeGuest = (parsed.guestName ?? "tamu")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32) || "tamu";
  const filename = `angga-isra-${metaRow.sender}-${safeGuest}-${id.slice(-4)}.${ext}`;

  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Content-Length": String(buffer.length),
    "Cache-Control": download ? "no-store" : "public, max-age=86400",
  };
  if (download) {
    headers["Content-Disposition"] = `attachment; filename="${filename}"`;
  }

  return new NextResponse(buffer, { status: 200, headers });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { getAdminUsername } = await import("@/lib/admin-auth");
  const adminSender = await getAdminUsername();
  if (!adminSender) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const metaRow = await prisma.weddingSetting.findFirst({
    where: { section: "moment_meta", key: id, sender: adminSender },
    select: { sender: true, value: true },
  });

  if (!metaRow) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  try {
    const meta = JSON.parse(metaRow.value) as Partial<MomentPhoto>;
    if (meta.storage === "cloudinary" && meta.publicId) {
      await deleteMomentFromCloudinary(meta.publicId);
    }
  } catch {
    /* ignore */
  }

  await prisma.weddingSetting.deleteMany({
    where: {
      sender: metaRow.sender,
      key: id,
      section: { in: ["moment_meta", "moment_file"] },
    },
  });

  revalidatePath("/momen");
  revalidatePath("/kamera");
  revalidatePath("/angga-isra/momen");

  return NextResponse.json({ ok: true });
}
