import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { MomentFilterId, MomentPhoto, MomentSender } from "@/lib/moments-shared";

export * from "@/lib/moments-shared";

export function createMomentId(): string {
  return `m_${Date.now().toString(36)}_${randomBytes(4).toString("hex")}`;
}

export function sanitizeMomentFilter(raw: unknown): MomentFilterId {
  const val = String(raw ?? "vintage");
  if (val === "vintage" || val === "gold" || val === "flash90s" || val === "bw" || val === "original") {
    return val;
  }
  return "vintage";
}

export function sanitizeSender(raw: unknown): MomentSender {
  return String(raw ?? "").trim() === "202" ? "202" : "201";
}

type CloudinaryCreds = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
};

export function getCloudinaryCreds(): CloudinaryCreds | null {
  const url = process.env.CLOUDINARY_URL?.trim();
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "cloudinary:" && parsed.username && parsed.password && parsed.hostname) {
        return {
          cloudName: parsed.hostname,
          apiKey: decodeURIComponent(parsed.username),
          apiSecret: decodeURIComponent(parsed.password),
        };
      }
    } catch {
      /* fall through to individual vars */
    }
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (cloudName && apiKey && apiSecret) {
    return { cloudName, apiKey, apiSecret };
  }
  return null;
}

export function isCloudinaryConfigured(): boolean {
  return getCloudinaryCreds() !== null;
}

function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(`${toSign}${apiSecret}`).digest("hex");
}

function makeCloudinaryDownloadUrl(secureUrl: string, filename: string): string {
  const safeName = filename.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 64) || "angga-isra-momen";
  return secureUrl.replace("/upload/", `/upload/fl_attachment:${safeName}/`);
}

export async function uploadMomentToCloudinary({
  buffer,
  mime,
  sender,
  id,
  guestName,
}: {
  buffer: Buffer;
  mime: string;
  sender: MomentSender;
  id: string;
  guestName: string;
}): Promise<{ src: string; downloadUrl: string; publicId: string; width?: number; height?: number }> {
  const creds = getCloudinaryCreds();
  if (!creds) throw new Error("Cloudinary belum dikonfigurasi.");

  const timestamp = String(Math.floor(Date.now() / 1000));
  const folder = `undangan-angga-isra/${sender}`;
  const publicIdShort = id;
  const tags = `wedding,sender_${sender}`;
  const signParams = {
    folder,
    public_id: publicIdShort,
    tags,
    timestamp,
  };
  const signature = signCloudinaryParams(signParams, creds.apiSecret);

  const form = new FormData();
  const blob = new Blob([new Uint8Array(buffer)], { type: mime });
  form.append("file", blob, `${id}.jpg`);
  form.append("api_key", creds.apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", folder);
  form.append("public_id", publicIdShort);
  form.append("tags", tags);
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${creds.cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Upload Cloudinary gagal (${res.status}): ${errText.slice(0, 160)}`);
  }

  const data = (await res.json()) as {
    secure_url: string;
    public_id: string;
    width?: number;
    height?: number;
  };

  return {
    src: data.secure_url,
    downloadUrl: makeCloudinaryDownloadUrl(data.secure_url, `angga-isra-${sender}-${guestName}`),
    publicId: data.public_id,
    width: data.width,
    height: data.height,
  };
}

export async function deleteMomentFromCloudinary(publicId: string): Promise<void> {
  const creds = getCloudinaryCreds();
  if (!creds || !publicId) return;

  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = signCloudinaryParams({ public_id: publicId, timestamp }, creds.apiSecret);

  const form = new FormData();
  form.append("public_id", publicId);
  form.append("api_key", creds.apiKey);
  form.append("timestamp", timestamp);
  form.append("signature", signature);

  await fetch(`https://api.cloudinary.com/v1_1/${creds.cloudName}/image/destroy`, {
    method: "POST",
    body: form,
  }).catch(() => {});
}

export async function listMomentPhotos(filterSender: "all" | MomentSender = "all"): Promise<{
  photos: MomentPhoto[];
  stats: { total: number; count201: number; count202: number; participants: number };
}> {
  const rows = await prisma.weddingSetting.findMany({
    where: {
      section: "moment_meta",
      ...(filterSender === "all" ? {} : { sender: filterSender }),
    },
    select: { sender: true, key: true, value: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });

  const allRows =
    filterSender === "all"
      ? rows
      : await prisma.weddingSetting.findMany({
          where: { section: "moment_meta" },
          select: { sender: true, value: true },
        });

  const parseMeta = (raw: string): MomentPhoto | null => {
    try {
      const p = JSON.parse(raw) as Partial<MomentPhoto>;
      if (!p || typeof p.id !== "string" || typeof p.src !== "string") return null;
      const sender: MomentSender = p.sender === "202" ? "202" : "201";
      return {
        id: p.id,
        sender,
        guestName: (p.guestName ?? "Tamu").trim() || "Tamu",
        filter: sanitizeMomentFilter(p.filter),
        caption: typeof p.caption === "string" && p.caption.trim() ? p.caption.trim() : undefined,
        src: p.src,
        downloadUrl:
          typeof p.downloadUrl === "string" && p.downloadUrl.trim()
            ? p.downloadUrl.trim()
            : `/api/moments/${encodeURIComponent(p.id)}?sender=${sender}&download=1`,
        storage: p.storage === "cloudinary" ? "cloudinary" : "db",
        publicId: typeof p.publicId === "string" ? p.publicId : undefined,
        size: typeof p.size === "number" ? p.size : undefined,
        width: typeof p.width === "number" ? p.width : undefined,
        height: typeof p.height === "number" ? p.height : undefined,
        createdAt: typeof p.createdAt === "string" ? p.createdAt : new Date().toISOString(),
      };
    } catch {
      return null;
    }
  };

  const photos = rows
    .map((r) => parseMeta(r.value))
    .filter((item): item is MomentPhoto => item !== null)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  let count201 = 0;
  let count202 = 0;
  const people = new Set<string>();
  for (const r of allRows) {
    if (r.sender === "202") count202++;
    else count201++;
    try {
      const p = JSON.parse(r.value) as { guestName?: string };
      const key = (p.guestName ?? "").trim().toLowerCase();
      if (key) people.add(key);
    } catch {
      /* ignore */
    }
  }

  return {
    photos,
    stats: {
      total: count201 + count202,
      count201,
      count202,
      participants: people.size,
    },
  };
}
