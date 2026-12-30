import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAdminUsername, isAdminSessionValid } from "@/lib/admin-auth";
import { WEDDING } from "@/data/wedding";

const MAX_BYTES = 12 * 1024 * 1024; // 12 MB
const ALLOWED_EXT_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  wav: "audio/wav",
  ogg: "audio/ogg",
  webm: "audio/webm",
};

function resolveMime(file: File): string | null {
  if (file.type && file.type.startsWith("audio/")) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ALLOWED_EXT_MIME[ext] ?? null;
}

function createTrackId(): string {
  return `trk_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}`;
}

function streamAudioBuffer(request: Request, buffer: Buffer, contentType: string) {
  const total = buffer.length;
  const range = request.headers.get("range");

  // Full HTTP 206 byte-range support (required by iOS Safari & WhatsApp WebView)
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        const chunk = buffer.subarray(start, end + 1);
        return new NextResponse(new Uint8Array(chunk), {
          status: 206,
          headers: {
            "Content-Type": contentType,
            "Content-Length": String(chunk.length),
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=86400",
          },
        });
      }
    }
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(total),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const trackId = url.searchParams.get("id")?.trim();
  const sender = url.searchParams.get("sender") === "202" ? "202" : "201";

  let rawValue: string | null = null;

  if (trackId) {
    if (trackId === "legacy_201" || trackId === "legacy_202") {
      const legacySender = trackId === "legacy_202" ? "202" : "201";
      const row = await prisma.weddingSetting.findUnique({
        where: { sender_section_key: { sender: legacySender, section: "audio_file", key: "data" } },
        select: { value: true },
      });
      rawValue = row?.value ?? null;
    } else {
      const row = await prisma.weddingSetting.findFirst({
        where: { section: "audio_lib_file", key: trackId },
        select: { value: true },
      });
      rawValue = row?.value ?? null;
    }
  } else {
    // Legacy fallback: ?sender=201|202
    const row = await prisma.weddingSetting.findUnique({
      where: { sender_section_key: { sender, section: "audio_file", key: "data" } },
      select: { value: true },
    });
    rawValue = row?.value ?? null;
  }

  if (!rawValue) {
    return NextResponse.redirect(new URL(WEDDING.audio.bgm, request.url), 302);
  }

  let parsed: { mime?: string; dataBase64?: string };
  try {
    parsed = JSON.parse(rawValue) as { mime?: string; dataBase64?: string };
  } catch {
    return NextResponse.redirect(new URL(WEDDING.audio.bgm, request.url), 302);
  }

  if (!parsed.dataBase64) {
    return NextResponse.redirect(new URL(WEDDING.audio.bgm, request.url), 302);
  }

  const buffer = Buffer.from(parsed.dataBase64, "base64");
  const contentType = parsed.mime || "audio/mpeg";
  return streamAudioBuffer(request, buffer, contentType);
}

/** Upload a NEW song into the reusable shared library AND activate it for this sender. */
export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const sender = await getAdminUsername();
  if (!sender) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Gagal membaca data unggahan." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Pilih file audio terlebih dahulu." }, { status: 400 });
  }

  const mime = resolveMime(file);
  if (!mime) {
    return NextResponse.json(
      { error: "Format tidak didukung. Gunakan MP3, M4A, WAV, atau OGG." },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Ukuran file audio maksimal 12 MB." }, { status: 400 });
  }

  const customTitle = String(formData.get("title") ?? "").trim();
  const title =
    customTitle ||
    file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim() ||
    "Lagu Pernikahan";

  const arrayBuffer = await file.arrayBuffer();
  const dataBase64 = Buffer.from(arrayBuffer).toString("base64");
  const trackId = createTrackId();
  const nowIso = new Date().toISOString();
  const src = `/api/audio?id=${encodeURIComponent(trackId)}`;

  const filePayload = JSON.stringify({
    mime,
    name: file.name,
    size: file.size,
    dataBase64,
  });
  const libMetaPayload = JSON.stringify({
    id: trackId,
    title,
    fileName: file.name,
    mime,
    size: file.size,
    src,
    uploadedBy: sender,
    createdAt: nowIso,
  });
  const activePayload = JSON.stringify({
    mode: "library",
    trackId,
    title,
    src,
    updatedAt: nowIso,
  });

  await prisma.$transaction([
    prisma.weddingSetting.create({
      data: {
        sender,
        section: "audio_lib_file",
        key: trackId,
        value: filePayload,
      },
    }),
    prisma.weddingSetting.create({
      data: {
        sender,
        section: "audio_lib_meta",
        key: trackId,
        value: libMetaPayload,
      },
    }),
    prisma.weddingSetting.upsert({
      where: { sender_section_key: { sender, section: "audio", key: "bgm" } },
      update: { value: activePayload },
      create: { sender, section: "audio", key: "bgm", value: activePayload },
    }),
  ]);

  revalidatePath("/");
  revalidatePath("/angga-isra/lagu");

  return NextResponse.json({
    ok: true,
    track: {
      id: trackId,
      title,
      fileName: file.name,
      mime,
      size: file.size,
      src,
      uploadedBy: sender,
      createdAt: nowIso,
    },
    src,
    title,
    mode: "library",
    trackId,
    size: file.size,
  });
}

/** Switch active BGM for the current sender to an existing library track (zero re-upload!). */
export async function PUT(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const sender = await getAdminUsername();
  if (!sender) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { trackId?: string };
  try {
    body = (await request.json()) as { trackId?: string };
  } catch {
    return NextResponse.json({ error: "Data permintaan tidak valid." }, { status: 400 });
  }

  const trackId = String(body.trackId ?? "").trim();
  if (!trackId) {
    return NextResponse.json({ error: "trackId wajib diisi." }, { status: 400 });
  }

  if (trackId === "default") {
    await prisma.weddingSetting.deleteMany({
      where: { sender, section: "audio", key: "bgm" },
    });
    revalidatePath("/");
    revalidatePath("/angga-isra/lagu");
    return NextResponse.json({
      ok: true,
      mode: "default",
      trackId: "default",
      title: "Budi Doremi - Sabda Cinta",
      src: WEDDING.audio.bgm,
    });
  }

  let title = "Lagu Tersimpan";
  let src = `/api/audio?id=${encodeURIComponent(trackId)}`;

  if (trackId === "legacy_201" || trackId === "legacy_202") {
    const legacySender = trackId === "legacy_202" ? "202" : "201";
    const exists = await prisma.weddingSetting.findUnique({
      where: { sender_section_key: { sender: legacySender, section: "audio_file", key: "data" } },
      select: { id: true },
    });
    if (!exists) {
      return NextResponse.json({ error: "Lagu lama tidak ditemukan." }, { status: 404 });
    }
    title = `Lagu Upload Sebelumnya (${legacySender})`;
    src = `/api/audio?id=${trackId}`;
  } else {
    const metaRow = await prisma.weddingSetting.findFirst({
      where: { section: "audio_lib_meta", key: trackId },
      select: { value: true },
    });
    if (!metaRow?.value) {
      return NextResponse.json({ error: "Lagu tidak ditemukan di koleksi." }, { status: 404 });
    }
    try {
      const parsed = JSON.parse(metaRow.value) as { title?: string; src?: string };
      title = parsed.title?.trim() || title;
      src = parsed.src?.trim() || src;
    } catch {
      /* ignore */
    }
  }

  const updatedAt = new Date().toISOString();
  const activePayload = JSON.stringify({
    mode: "library",
    trackId,
    title,
    src,
    updatedAt,
  });

  await prisma.weddingSetting.upsert({
    where: { sender_section_key: { sender, section: "audio", key: "bgm" } },
    update: { value: activePayload },
    create: { sender, section: "audio", key: "bgm", value: activePayload },
  });

  revalidatePath("/");
  revalidatePath("/angga-isra/lagu");

  return NextResponse.json({ ok: true, mode: "library", trackId, title, src, updatedAt });
}

/**
 * DELETE /api/audio            -> reset current sender back to default BGM (keeps library intact!)
 * DELETE /api/audio?id=<id>    -> permanently delete track from shared library
 */
export async function DELETE(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const sender = await getAdminUsername();
  if (!sender) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const trackId = url.searchParams.get("id")?.trim();

  if (!trackId) {
    await prisma.weddingSetting.deleteMany({
      where: { sender, section: "audio", key: "bgm" },
    });
    revalidatePath("/");
    revalidatePath("/angga-isra/lagu");
    return NextResponse.json({ ok: true });
  }

  if (trackId === "legacy_201" || trackId === "legacy_202") {
    const legacySender = trackId === "legacy_202" ? "202" : "201";
    await prisma.weddingSetting.deleteMany({
      where: { sender: legacySender, section: "audio_file", key: "data" },
    });
  } else {
    await prisma.weddingSetting.deleteMany({
      where: { key: trackId, section: { in: ["audio_lib_meta", "audio_lib_file"] } },
    });
  }

  // If either sender currently has this track active, revert that sender to default
  const activeRows = await prisma.weddingSetting.findMany({
    where: { section: "audio", key: "bgm" },
    select: { id: true, value: true },
  });
  const resetIds: string[] = [];
  for (const r of activeRows) {
    try {
      const p = JSON.parse(r.value) as { trackId?: string; src?: string };
      if (p.trackId === trackId || p.src?.includes(`id=${trackId}`)) {
        resetIds.push(r.id);
      }
    } catch {
      /* ignore */
    }
  }
  if (resetIds.length > 0) {
    await prisma.weddingSetting.deleteMany({ where: { id: { in: resetIds } } });
  }

  revalidatePath("/");
  revalidatePath("/angga-isra/lagu");

  return NextResponse.json({ ok: true, deletedId: trackId, resetCount: resetIds.length });
}
