import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  addEvent,
  addGift,
  addGuest,
  deleteEvent,
  deleteGift,
  deleteGuest,
  deletePhoto,
  deleteSetting,
  deleteWish,
  movePhotoOrder,
  saveSetting,
  seedDefaultGallery,
} from "../actions";
import WhatsAppGuestLink from "../WhatsAppGuestLink";
import GuestLinkManager from "../GuestLinkManager";
import GalleryUploadForm from "../GalleryUploadForm";
import OpeningPhotosManager from "../OpeningPhotosManager";
import AudioManager, { type AudioLibraryItem, type AudioManagerState } from "../AudioManager";
import MomentsQrManager from "../MomentsQrManager";
import { isCloudinaryConfigured, listMomentPhotos } from "@/lib/moments";
import { WEDDING, type OpeningPhotoConfig } from "@/data/wedding";
import { getAdminUsername } from "@/lib/admin-auth";

const META: Record<string, { title: string; subtitle: string }> = {
  tamu: {
    title: "Daftar Tamu",
    subtitle: "Kelola tamu undangan, token link unik 12 karakter, dan kirim WhatsApp langsung.",
  },
  pembuka: {
    title: "Foto Slide Pembuka (Kolase)",
    subtitle: "Ganti 4 foto berbingkai (lengkung, kristal, persegi) yang muncul tepat setelah tombol BUKA UNDANGAN.",
  },
  lagu: {
    title: "Lagu Latar Undangan",
    subtitle: "Ganti musik latar khusus untuk akun pengirim ini lewat unggah file atau URL langsung.",
  },
  momen: {
    title: "Momen Publik & QR Kamera",
    subtitle: "Unduh QR Code siap cetak untuk acara 201 & 202 dan kelola foto dari tamu.",
  },
  acara: {
    title: "Jadwal Acara",
    subtitle: "Atur rangkaian akad, ngunduh mantu, atau resepsi khusus akun pengirim ini.",
  },
  gift: {
    title: "Tanda Kasih",
    subtitle: "Kelola rekening bank dan e-wallet yang tampil pada modal Tanda Kasih.",
  },
  ucapan: {
    title: "Ucapan & RSVP",
    subtitle: "Pantau konfirmasi kehadiran serta doa restu yang masuk dari tamu.",
  },
  galeri: {
    title: "Galeri Foto",
    subtitle: "Tambahkan atau hapus koleksi foto pre-wedding untuk akun pengirim ini.",
  },
  pengaturan: {
    title: "Pengaturan",
    subtitle: "Ubah nilai konfigurasi khusus undangan berbasis section dan key.",
  },
};

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-[#d8b068]/28 bg-[#150c06]/90 px-3.5 py-2.5 text-[13px] text-[#f6e5be] placeholder-[#c8ac74]/45 transition focus:border-[#f0cf84] focus:bg-[#1c1008] focus:outline-none focus:ring-1 focus:ring-[#f0cf84]/35";

const labelClass =
  "block text-[11px] font-medium tracking-[0.1em] text-[#e2c68a]/85 uppercase";

function formatDateTime(value: Date) {
  return value.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function attendanceStyle(value: string) {
  const normalized = value.toLowerCase();
  if (normalized.includes("tidak") || normalized.includes("absen") || normalized.includes("berhalangan")) {
    return "border-rose-400/35 bg-rose-950/55 text-rose-200";
  }
  if (normalized.includes("ragu") || normalized.includes("mungkin")) {
    return "border-amber-400/35 bg-amber-950/55 text-amber-200";
  }
  return "border-emerald-400/35 bg-emerald-950/55 text-emerald-200";
}

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const rawSender = await getAdminUsername();
  const sender: "201" | "202" = rawSender === "202" ? "202" : "201";
  const meta = META[section];
  if (!meta) redirect("/angga-isra/tamu");

  const ownerBadge = sender === "202" ? "202 · Isra · Lhokseumawe" : "201 · Angga · Burni Bius";

  if (section === "tamu") {
    const [guests, wishes, gifts] = await Promise.all([
      prisma.guest.findMany({ where: { sender }, orderBy: { createdAt: "desc" } }),
      prisma.wish.findMany({ where: { sender }, select: { attendance: true, guests: true } }),
      prisma.gift.count({ where: { sender } }),
    ]);

    const attendingWishes = wishes.filter((w) => {
      const a = w.attendance.toLowerCase();
      return a.includes("hadir") && !a.includes("tidak");
    });
    const attendingPeople = attendingWishes.reduce((sum, w) => sum + (w.guests || 1), 0);

    return (
      <div className="space-y-5">
        {/* Live Stats Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total Tamu" value={String(guests.length)} hint={`Kode ${sender}`} accent="gold" />
          <StatCard
            label="Konfirmasi Hadir"
            value={String(attendingWishes.length)}
            hint={`${attendingPeople} orang tercatat`}
            accent="emerald"
          />
          <StatCard label="Ucapan Masuk" value={String(wishes.length)} hint="RSVP & doa restu" accent="amber" />
          <StatCard label="Tanda Kasih" value={String(gifts)} hint="Rekening / e-wallet DB" accent="gold" />
        </div>

        <SectionCard title={meta.title} subtitle={meta.subtitle} badge={ownerBadge}>
          <form
            action={addGuest}
            className="grid gap-4 border-b border-[#d8b068]/18 bg-[#180e07]/55 p-4 sm:p-5 md:grid-cols-3"
          >
            <Field name="name" label="Nama utama" required placeholder="Contoh: Sujono" />
            <label className={labelClass}>
              Sufiks nama
              <select name="suffix" className={fieldClass} defaultValue="Partner">
                <option value="Partner">Partner</option>
                <option value="Keluarga">Keluarga</option>
                <option value="Keluarga Besar">Keluarga Besar</option>
                <option value="__custom__">Lainnya...</option>
              </select>
            </label>
            <Field name="customSuffix" label="Sufiks lainnya" placeholder="Contoh: Rekan" />
            <Field name="category" label="Lokasi / Keterangan" placeholder="Contoh: Di Tansaril" />
            <Field name="phone" label="Nomor WhatsApp (opsional)" placeholder="08..." />
            <div className="flex items-end">
              <Submit>Tambah Tamu</Submit>
            </div>
            <p className="text-[11px] leading-relaxed text-[#d7bc82]/70 md:col-span-3">
              Pada undangan akan tampil:{" "}
              <span className="font-medium text-[#f5dfaf]">Nama dan [sufiks]</span> · Link dibuat otomatis dengan token acak unik 12 karakter.
            </p>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-[13px]">
              <thead className="border-b border-[#d8b068]/18 bg-[#140b06]/85 font-mono text-[10px] tracking-[0.16em] text-[#d9bc80]/80 uppercase">
                <tr>
                  {["Nama", "Lokasi", "WhatsApp", "Link Undangan", "Kirim", "Aksi"].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d8b068]/12">
                {guests.map((guest) => (
                  <tr key={guest.id} className="transition hover:bg-[#2c1b0d]/40">
                    <td className="px-4 py-3.5 align-middle">
                      <div className="font-medium text-[#f8e7be]">{guest.name}</div>
                      <div className="text-[11px] text-[#d1b47b]/72">dan {guest.suffix}</div>
                    </td>
                    <td className="px-4 py-3.5 align-middle text-[#e5cfa0]/85">{guest.category || "-"}</td>
                    <td className="px-4 py-3.5 align-middle font-mono text-[12px] text-[#dfc68f]/85">
                      {guest.phone || "-"}
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <GuestLinkManager
                        guestId={guest.id}
                        name={guest.name}
                        slug={guest.slug}
                        sender={sender}
                        initialSuffix={guest.suffix}
                        baseUrl={process.env.NEXT_PUBLIC_SITE_URL}
                      />
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <WhatsAppGuestLink
                        guestId={guest.id}
                        name={guest.name}
                        suffix={guest.suffix}
                        phone={guest.phone}
                        slug={guest.slug}
                        sender={sender}
                        baseUrl={process.env.NEXT_PUBLIC_SITE_URL}
                      />
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <DeleteButton action={deleteGuest} id={guest.id} />
                    </td>
                  </tr>
                ))}
                {guests.length === 0 && (
                  <EmptyRow colSpan={6} message="Belum ada tamu terdaftar untuk akun ini." />
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (section === "pembuka") {
    const rows = await prisma.weddingSetting.findMany({
      where: { sender, section: "opening_slide" },
    });
    const ovMap = new Map<string, { imageUrl?: string; objectPosition?: string }>();
    for (const r of rows) {
      try {
        const parsed = JSON.parse(r.value) as { imageUrl?: string; objectPosition?: string };
        if (parsed && typeof parsed === "object") ovMap.set(r.key, parsed);
      } catch {
        /* ignore malformed row */
      }
    }
    const slots: OpeningPhotoConfig[] = WEDDING.openingPhotos.map((def) => {
      const ov = ovMap.get(def.slotKey);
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
    return (
      <SectionCard
        title={meta.title}
        subtitle={meta.subtitle}
        badge={`${ovMap.size}/4 Kustom · ${ownerBadge}`}
      >
        <OpeningPhotosManager
          slots={slots}
          customKeys={Array.from(ovMap.keys())}
          defaults={WEDDING.openingPhotos}
        />
      </SectionCard>
    );
  }

  if (section === "lagu") {
    const [row, libMetaRows, legacyFileRows] = await Promise.all([
      prisma.weddingSetting.findUnique({
        where: { sender_section_key: { sender, section: "audio", key: "bgm" } },
        select: { value: true },
      }),
      prisma.weddingSetting.findMany({
        where: { section: "audio_lib_meta" },
        select: { key: true, value: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.weddingSetting.findMany({
        where: { section: "audio_file", key: "data" },
        select: { sender: true, updatedAt: true },
      }),
    ]);

    const library: AudioLibraryItem[] = [];
    for (const r of libMetaRows) {
      try {
        const parsed = JSON.parse(r.value) as Partial<AudioLibraryItem>;
        if (parsed && typeof parsed.src === "string" && parsed.src.trim()) {
          library.push({
            id: parsed.id || r.key,
            title: parsed.title?.trim() || "Lagu Tersimpan",
            fileName: parsed.fileName,
            mime: parsed.mime,
            size: typeof parsed.size === "number" ? parsed.size : undefined,
            src: parsed.src.trim(),
            uploadedBy: parsed.uploadedBy || "201",
            createdAt: parsed.createdAt || r.createdAt.toISOString(),
          });
        }
      } catch {
        /* ignore malformed metadata */
      }
    }
    // Expose any previously uploaded single-slot audio so user never has to re-upload it!
    for (const lf of legacyFileRows) {
      const legacyId = `legacy_${lf.sender === "202" ? "202" : "201"}`;
      library.push({
        id: legacyId,
        title: `Lagu Upload Sebelumnya (${lf.sender})`,
        src: `/api/audio?id=${legacyId}`,
        uploadedBy: lf.sender,
        createdAt: lf.updatedAt.toISOString(),
      });
    }

    const defaultSrc = WEDDING.audio.bgm;
    const defaultTitle = "Budi Doremi - Sabda Cinta";
    let initial: AudioManagerState = {
      mode: "default",
      trackId: "default",
      title: defaultTitle,
      src: defaultSrc,
    };
    if (row?.value) {
      try {
        const parsed = JSON.parse(row.value) as Partial<AudioManagerState>;
        if (parsed && typeof parsed.src === "string" && parsed.src.trim()) {
          initial = {
            mode:
              parsed.mode === "library" || parsed.mode === "upload" || parsed.mode === "url"
                ? parsed.mode
                : "url",
            trackId: typeof parsed.trackId === "string" ? parsed.trackId : undefined,
            title: parsed.title?.trim() || "Lagu Kustom",
            src: parsed.src.trim(),
            updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : undefined,
          };
        }
      } catch {
        /* ignore malformed row */
      }
    }
    return (
      <SectionCard
        title={meta.title}
        subtitle={meta.subtitle}
        badge={`${library.length + 1} Lagu · ${ownerBadge}`}
      >
        <AudioManager
          initial={initial}
          initialLibrary={library}
          defaultSrc={defaultSrc}
          defaultTitle={defaultTitle}
          sender={sender}
        />
      </SectionCard>
    );
  }

  if (section === "momen") {
    const data = await listMomentPhotos(sender);
    const storage = isCloudinaryConfigured() ? "cloudinary" : "db";
    return (
      <SectionCard
        title={meta.title}
        subtitle={`QR Code & album foto khusus acara kode ${sender} (${sender === "202" ? "Lhokseumawe" : "Burni Bius"}).`}
        badge={`${data.stats.total} Foto · ${storage === "cloudinary" ? "Cloudinary" : "DB Fallback"} · ${ownerBadge}`}
      >
        <MomentsQrManager
          sender={sender}
          photos={data.photos}
          stats={data.stats}
          storage={storage}
          baseUrl={process.env.NEXT_PUBLIC_SITE_URL}
        />
      </SectionCard>
    );
  }

  if (section === "acara") {
    const events = await prisma.event.findMany({ where: { sender }, orderBy: { startAt: "asc" } });
    return (
      <SectionCard title={meta.title} subtitle={meta.subtitle} badge={`${events.length} Acara · ${ownerBadge}`}>
        <form
          action={addEvent}
          className="grid gap-4 border-b border-[#d8b068]/18 bg-[#180e07]/55 p-4 sm:p-5 md:grid-cols-3"
        >
          <Field name="title" label="Judul Acara" required placeholder="Akad Nikah / Ngunduh Mantu" />
          <Field name="slug" label="Slug (opsional)" placeholder="otomatis jika kosong" />
          <Field name="dateDisplay" label="Tanggal Tampil" required placeholder="Sabtu, 30 Januari 2027" />
          <Field name="startAt" label="Waktu Mulai" type="datetime-local" required />
          <Field name="endAt" label="Waktu Selesai (opsional)" type="datetime-local" />
          <Field name="venueName" label="Nama Venue" required placeholder="Kediaman Mempelai Pria" />
          <Field name="address" label="Alamat Lengkap" required placeholder="Burni Bius, Kec. Silih Nara..." />
          <Field name="city" label="Kota / Kabupaten" required placeholder="Aceh Tengah" />
          <Field name="mapsUrl" label="Link Google Maps (opsional)" placeholder="https://maps.app.goo.gl/..." />
          <input name="subtitle" type="hidden" value="" />
          <div className="md:col-span-3 flex justify-end">
            <Submit>Tambah Acara</Submit>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-[13px]">
            <thead className="border-b border-[#d8b068]/18 bg-[#140b06]/85 font-mono text-[10px] tracking-[0.16em] text-[#d9bc80]/80 uppercase">
              <tr>
                {["Judul", "Tanggal & Waktu", "Venue & Alamat", "Maps", "Aksi"].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d8b068]/12">
              {events.map((event) => (
                <tr key={event.id} className="transition hover:bg-[#2c1b0d]/40">
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-medium text-[#f8e7be]">{event.title}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-[#cfae72]/65">{event.slug}</div>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="text-[#f0d9a3]">{event.dateDisplay}</div>
                    <div className="mt-0.5 text-[11px] text-[#ccb078]/72">
                      {formatDateTime(event.startAt)}
                      {event.endAt ? ` – ${formatDateTime(event.endAt)}` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top max-w-[300px]">
                    <div className="font-medium text-[#f2dda9]">{event.venueName}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-[#d3b77e]/78">
                      {event.address}, {event.city}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    {event.mapsUrl ? (
                      <a
                        href={event.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center whitespace-nowrap rounded-lg border border-[#d8b068]/32 bg-[#25170b] px-2.5 py-1 text-[11px] text-[#edd191] transition hover:border-[#f0cf84]"
                      >
                        Maps ↗
                      </a>
                    ) : (
                      <span className="text-[11px] text-[#bfa676]/55">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <DeleteButton action={deleteEvent} id={event.id} />
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <EmptyRow
                  colSpan={5}
                  message="Belum ada acara kustom di database. Undangan saat ini memakai jadwal bawaan."
                />
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    );
  }

  if (section === "gift") {
    const gifts = await prisma.gift.findMany({ where: { sender }, orderBy: { createdAt: "desc" } });
    return (
      <SectionCard title={meta.title} subtitle={meta.subtitle} badge={`${gifts.length} Rekening · ${ownerBadge}`}>
        <form
          action={addGift}
          className="grid gap-4 border-b border-[#d8b068]/18 bg-[#180e07]/55 p-4 sm:p-5 md:grid-cols-4"
        >
          <Field name="name" label="Bank / E-Wallet" required placeholder="Bank Mandiri / SeaBank" />
          <Field name="accountNumber" label="Nomor Rekening / HP" required placeholder="1060015156030" />
          <Field name="accountHolder" label="Atas Nama" required placeholder="Angga Okta Pratama" />
          <label className={labelClass}>
            Tipe
            <select name="type" className={fieldClass} defaultValue="bank">
              <option value="bank">Bank</option>
              <option value="ewallet">E-Wallet</option>
            </select>
          </label>
          <div className="md:col-span-4 flex justify-end">
            <Submit>Tambah Rekening</Submit>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-[13px]">
            <thead className="border-b border-[#d8b068]/18 bg-[#140b06]/85 font-mono text-[10px] tracking-[0.16em] text-[#d9bc80]/80 uppercase">
              <tr>
                {["Nama", "Tipe", "Nomor", "Atas Nama", "Aksi"].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d8b068]/12">
              {gifts.map((gift) => (
                <tr key={gift.id} className="transition hover:bg-[#2c1b0d]/40">
                  <td className="px-4 py-3.5 font-medium text-[#f8e7be]">{gift.name}</td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                        gift.type === "ewallet"
                          ? "border-sky-400/35 bg-sky-950/50 text-sky-200"
                          : "border-[#d8b068]/40 bg-[#362312]/70 text-[#f3dca5]"
                      }`}
                    >
                      {gift.type === "ewallet" ? "E-Wallet" : "Bank"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[12px] tracking-[0.04em] text-[#f2daa3]">
                    {gift.accountNumber}
                  </td>
                  <td className="px-4 py-3.5 text-[#e4cd9a]/85">{gift.accountHolder}</td>
                  <td className="px-4 py-3.5">
                    <DeleteButton action={deleteGift} id={gift.id} />
                  </td>
                </tr>
              ))}
              {gifts.length === 0 && (
                <EmptyRow
                  colSpan={5}
                  message="Belum ada data tanda kasih kustom. Undangan saat ini memakai daftar rekening bawaan."
                />
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    );
  }

  if (section === "ucapan") {
    const wishes = await prisma.wish.findMany({ where: { sender }, orderBy: { createdAt: "desc" } });
    const countHadir = wishes.filter((w) => {
      const a = w.attendance.toLowerCase();
      return a.includes("hadir") && !a.includes("tidak");
    });
    const countRagu = wishes.filter((w) => {
      const a = w.attendance.toLowerCase();
      return a.includes("ragu") || a.includes("mungkin");
    });
    const countAbsen = wishes.filter((w) => {
      const a = w.attendance.toLowerCase();
      return a.includes("tidak") || a.includes("absen") || a.includes("berhalangan");
    });
    const totalOrang = countHadir.reduce((sum, w) => sum + (w.guests || 1), 0);

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Hadir" value={String(countHadir.length)} hint={`${totalOrang} tamu akan hadir`} accent="emerald" />
          <StatCard label="Masih Ragu" value={String(countRagu.length)} hint="Menunggu kepastian" accent="amber" />
          <StatCard label="Tidak Hadir" value={String(countAbsen.length)} hint="Berhalangan hadir" accent="rose" />
          <StatCard label="Total Ucapan" value={String(wishes.length)} hint={`Kode ${sender}`} accent="gold" />
        </div>

        <SectionCard title={meta.title} subtitle={meta.subtitle} badge={ownerBadge}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-[13px]">
              <thead className="border-b border-[#d8b068]/18 bg-[#140b06]/85 font-mono text-[10px] tracking-[0.16em] text-[#d9bc80]/80 uppercase">
                <tr>
                  {["Nama", "Kehadiran", "Jumlah", "Ucapan & Doa", "Waktu", "Aksi"].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d8b068]/12">
                {wishes.map((wish) => (
                  <tr key={wish.id} className="transition hover:bg-[#2c1b0d]/40">
                    <td className="px-4 py-3.5 align-top font-medium text-[#f8e7be]">{wish.name}</td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${attendanceStyle(
                          wish.attendance
                        )}`}
                      >
                        {wish.attendance}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top text-[#e7d19f]/85">{wish.guests} orang</td>
                    <td className="px-4 py-3.5 align-top max-w-[340px] whitespace-pre-wrap leading-relaxed text-[#eedcb0]/90">
                      {wish.message}
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-nowrap text-[11px] text-[#cbb077]/75">
                      {formatDateTime(wish.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <DeleteButton action={deleteWish} id={wish.id} />
                    </td>
                  </tr>
                ))}
                {wishes.length === 0 && (
                  <EmptyRow colSpan={6} message="Belum ada ucapan atau konfirmasi RSVP yang masuk." />
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (section === "galeri") {
    const photos = await prisma.galleryPhoto.findMany({
      where: { sender },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d8b068]/24 bg-[#1c1008]/78 px-4 py-3 text-[12px]">
          <div className="flex items-center gap-2 text-[#eed9a6]">
            <span
              className={`h-2 w-2 rounded-full ${
                photos.length > 0
                  ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                  : "bg-amber-400"
              }`}
            />
            {photos.length > 0
              ? `Terhubung langsung ke undangan (${photos.length} foto aktif dari database)`
              : "Database kosong — undangan sementara menampilkan 6 foto bawaan"}
          </div>
          {photos.length === 0 && (
            <form action={seedDefaultGallery}>
              <button
                type="submit"
                className="cursor-pointer whitespace-nowrap rounded-lg border border-[#e3c076]/55 bg-[#382311] px-3 py-1.5 font-serif-display text-[10px] tracking-[0.14em] text-[#fae6b4] uppercase transition hover:bg-[#4a2f17]"
              >
                Muat 6 Foto Bawaan
              </button>
            </form>
          )}
        </div>

        <SectionCard title={meta.title} subtitle={meta.subtitle} badge={`${photos.length} Foto · ${ownerBadge}`}>
          <GalleryUploadForm nextOrder={photos.length + 1} />

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-[13px]">
              <thead className="border-b border-[#d8b068]/18 bg-[#140b06]/85 font-mono text-[10px] tracking-[0.16em] text-[#d9bc80]/80 uppercase">
                <tr>
                  {["Pratinjau", "Caption", "Sumber", "Aspect", "Urutan", "Aksi"].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d8b068]/12">
                {photos.map((photo, idx) => {
                  const isUpload = photo.src.startsWith("data:");
                  return (
                    <tr key={photo.id} className="transition hover:bg-[#2c1b0d]/40">
                      <td className="px-4 py-3 align-middle">
                        <div className="h-16 w-14 overflow-hidden rounded-lg border border-[#d8b068]/35 bg-[#140b06]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={photo.src} alt={photo.caption} className="h-full w-full object-cover object-top" />
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle font-medium text-[#f8e7be]">{photo.caption}</td>
                      <td className="px-4 py-3 align-middle max-w-[240px]">
                        {isUpload ? (
                          <span className="inline-flex rounded-full border border-emerald-400/35 bg-emerald-950/45 px-2.5 py-0.5 font-mono text-[10px] text-emerald-200">
                            Upload DB
                          </span>
                        ) : (
                          <span className="block truncate font-mono text-[11px] text-[#d8bd86]/78" title={photo.src}>
                            {photo.src}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <span className="inline-flex rounded-full border border-[#d8b068]/30 bg-[#28180c]/75 px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#ebd092]">
                          {photo.aspect}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center gap-1.5">
                          <span className="w-5 font-mono text-[12px] text-[#e7cf9a]/90">{photo.sortOrder}</span>
                          <form action={movePhotoOrder}>
                            <input type="hidden" name="id" value={photo.id} />
                            <input type="hidden" name="dir" value="up" />
                            <button
                              type="submit"
                              disabled={idx === 0}
                              title="Geser ke atas"
                              className="cursor-pointer rounded border border-[#d8b068]/28 bg-[#211309] px-1.5 py-0.5 text-[11px] text-[#e5c989] transition hover:border-[#f0cf84] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              ↑
                            </button>
                          </form>
                          <form action={movePhotoOrder}>
                            <input type="hidden" name="id" value={photo.id} />
                            <input type="hidden" name="dir" value="down" />
                            <button
                              type="submit"
                              disabled={idx === photos.length - 1}
                              title="Geser ke bawah"
                              className="cursor-pointer rounded border border-[#d8b068]/28 bg-[#211309] px-1.5 py-0.5 text-[11px] text-[#e5c989] transition hover:border-[#f0cf84] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              ↓
                            </button>
                          </form>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <DeleteButton action={deletePhoto} id={photo.id} />
                      </td>
                    </tr>
                  );
                })}
                {photos.length === 0 && (
                  <EmptyRow
                    colSpan={6}
                    message='Belum ada foto di database. Klik "Muat 6 Foto Bawaan" di atas atau unggah foto baru.'
                  />
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  const settings = await prisma.weddingSetting.findMany({
    where: {
      sender,
      section: {
        notIn: ["audio_file", "audio_lib_file", "audio_lib_meta", "moment_meta", "moment_file"],
      },
    },
    orderBy: [{ section: "asc" }, { key: "asc" }],
  });

  return (
    <SectionCard title={meta.title} subtitle={meta.subtitle} badge={`${settings.length} Item · ${ownerBadge}`}>
      <form
        action={saveSetting}
        className="grid gap-4 border-b border-[#d8b068]/18 bg-[#180e07]/55 p-4 sm:p-5 md:grid-cols-4"
      >
        <Field name="section" label="Section" required placeholder="hero / audio / footer" />
        <Field name="key" label="Key" required placeholder="title / subtitle" />
        <Field name="value" label="Value" required placeholder="Isi nilai pengaturan" />
        <div className="flex items-end">
          <Submit>Simpan</Submit>
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead className="border-b border-[#d8b068]/18 bg-[#140b06]/85 font-mono text-[10px] tracking-[0.16em] text-[#d9bc80]/80 uppercase">
            <tr>
              {["Section", "Key", "Value", "Aksi"].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#d8b068]/12">
            {settings.map((setting) => (
              <tr key={setting.id} className="transition hover:bg-[#2c1b0d]/40">
                <td className="px-4 py-3.5 align-top">
                  <span className="inline-flex rounded-full border border-[#d8b068]/32 bg-[#2a1a0c]/80 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#edd091]">
                    {setting.section}
                  </span>
                </td>
                <td className="px-4 py-3.5 align-top font-mono text-[12px] text-[#f3dc9f]">{setting.key}</td>
                <td className="px-4 py-3.5 align-top max-w-[360px] break-words text-[#e6cf9d]/88">
                  {setting.value}
                </td>
                <td className="px-4 py-3.5 align-top">
                  <DeleteButton action={deleteSetting} id={setting.id} />
                </td>
              </tr>
            ))}
            {settings.length === 0 && (
              <EmptyRow colSpan={4} message="Belum ada pengaturan kustom yang tersimpan." />
            )}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

function StatCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  accent: "gold" | "emerald" | "amber" | "rose";
}) {
  const accentRing = {
    gold: "border-[#d8b068]/28 from-[#2e1e0f]/80 to-[#190f08]/88",
    emerald: "border-emerald-400/28 from-[#13261d]/75 to-[#180f09]/90",
    amber: "border-amber-400/28 from-[#2d1e0c]/78 to-[#190f08]/90",
    rose: "border-rose-400/28 from-[#2b1416]/75 to-[#190f08]/90",
  }[accent];

  const valueColor = {
    gold: "gold-text",
    emerald: "text-emerald-200",
    amber: "text-amber-200",
    rose: "text-rose-200",
  }[accent];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br p-4 shadow-[0_12px_30px_rgba(0,0,0,0.34)] backdrop-blur-sm ${accentRing}`}
    >
      <div className="font-mono text-[9.5px] tracking-[0.2em] text-[#d9bc82]/75 uppercase">{label}</div>
      <div className={`mt-1.5 font-serif-display text-[28px] leading-none font-semibold ${valueColor}`}>
        {value}
      </div>
      <div className="mt-2 text-[11px] text-[#cfb37b]/70">{hint}</div>
    </div>
  );
}

function SectionCard({
  title,
  subtitle,
  badge,
  children,
}: {
  title: string;
  subtitle: string;
  badge: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#d8b068]/26 bg-[#1e1209]/82 shadow-[0_24px_60px_rgba(0,0,0,0.45)] backdrop-blur-md">
      <div className="relative border-b border-[#d8b068]/22 bg-gradient-to-r from-[#2c1b0d]/90 via-[#22140a]/85 to-[#1b1008]/90 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-serif-display text-[20px] sm:text-[22px] font-semibold tracking-[0.06em] gold-text">
              {title}
            </h1>
            <p className="mt-0.5 text-[12px] text-[#d6ba80]/75">{subtitle}</p>
          </div>
          <span className="inline-flex items-center rounded-full border border-[#d8b068]/32 bg-[#160d07]/80 px-3 py-1 font-mono text-[10px] tracking-[0.12em] text-[#ecd194]">
            {badge}
          </span>
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({
  name,
  label: text,
  ...props
}: {
  name: string;
  label: string;
  [key: string]: unknown;
}) {
  return (
    <label className={labelClass}>
      {text}
      <input
        name={name}
        className={fieldClass}
        {...(props as React.InputHTMLAttributes<HTMLInputElement>)}
      />
    </label>
  );
}

function Submit({ children }: { children: React.ReactNode }) {
  return (
    <button
      type="submit"
      className="cursor-pointer inline-flex h-[42px] w-full items-center justify-center rounded-xl border border-[#f5dfa1]/75 bg-gradient-to-b from-[#edd089] via-[#cfa556] to-[#a97d32] px-5 font-serif-display text-[11px] font-semibold tracking-[0.16em] text-[#1c1006] uppercase shadow-[0_6px_20px_rgba(0,0,0,0.4)] transition hover:brightness-110 active:scale-[0.98] md:w-fit"
    >
      {children}
    </button>
  );
}

function DeleteButton({
  action,
  id,
}: {
  action: (formData: FormData) => Promise<void>;
  id: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="cursor-pointer whitespace-nowrap rounded-lg border border-rose-400/32 bg-rose-950/35 px-2.5 py-1 text-[11px] font-medium text-rose-200 transition hover:border-rose-400/65 hover:bg-rose-900/55 hover:text-rose-100"
      >
        Hapus
      </button>
    </form>
  );
}

function EmptyRow({ colSpan, message }: { colSpan: number; message: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-[13px] italic text-[#cba96d]/65">
        {message}
      </td>
    </tr>
  );
}
