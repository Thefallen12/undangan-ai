import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAdminUsername, isAdminSessionValid } from "@/lib/admin-auth";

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

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sender = url.searchParams.get("sender") === "202" ? "202" : "201";

  const row = await prisma.weddingSetting.findUnique({
    where: { sender_section_key: { sender, section: "audio_file", key: "data" } },
    select: { value: true },
  });

  if (!row?.value) {
    return NextResponse.redirect(new URL("/audio/sabda-cinta.mp3", request.url), 302);
  }

  let parsed: { mime?: string; dataBase64?: string };
  try {
    parsed = JSON.parse(row.value) as { mime?: string; dataBase64?: string };
  } catch {
    return NextResponse.redirect(new URL("/audio/sabda-cinta.mp3", request.url), 302);
  }

  if (!parsed.dataBase64) {
    return NextResponse.redirect(new URL("/audio/sabda-cinta.mp3", request.url), 302);
  }

  const buffer = Buffer.from(parsed.dataBase64, "base64");
  const total = buffer.length;
  const contentType = parsed.mime || "audio/mpeg";
  const range = request.headers.get("range");

  // Full HTTP 206 byte-range support (required by iOS Safari & WhatsApp WebView)
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        const chunk = buffer.subarray(start, end + 1);
        return new NextResponse(chunk, {
          status: 206,
          headers: {
            "Content-Type": contentType,
            "Content-Length": String(chunk.length),
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=3600",
          },
        });
      }
    }
  }

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(total),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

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
    return NextResponse.json(
      { error: "Ukuran file audio maksimal 12 MB." },
      { status: 400 },
    );
  }

  const customTitle = String(formData.get("title") ?? "").trim();
  const title =
    customTitle ||
    file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim() ||
    "Lagu Pernikahan";

  const arrayBuffer = await file.arrayBuffer();
  const dataBase64 = Buffer.from(arrayBuffer).toString("base64");
  const version = Date.now();
  const src = `/api/audio?sender=${sender}&v=${version}`;

  const filePayload = JSON.stringify({
    mime,
    name: file.name,
    size: file.size,
    dataBase64,
  });
  const metaPayload = JSON.stringify({
    mode: "upload",
    title,
    src,
    updatedAt: new Date(version).toISOString(),
  });

  await prisma.$transaction([
    prisma.weddingSetting.upsert({
      where: { sender_section_key: { sender, section: "audio_file", key: "data" } },
      update: { value: filePayload },
      create: { sender, section: "audio_file", key: "data", value: filePayload },
    }),
    prisma.weddingSetting.upsert({
      where: { sender_section_key: { sender, section: "audio", key: "bgm" } },
      update: { value: metaPayload },
      create: { sender, section: "audio", key: "bgm", value: metaPayload },
    }),
  ]);

  revalidatePath("/");
  revalidatePath("/angga-isra/lagu");

  return NextResponse.json({ ok: true, src, title, mode: "upload", size: file.size });
}

export async function DELETE() {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const sender = await getAdminUsername();
  if (!sender) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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

  return NextResponse.json({ ok: true });
}
