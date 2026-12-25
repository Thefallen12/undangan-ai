import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { addEvent, addGift, addGuest, addPhoto, deleteGuest, saveSetting } from "../actions";
import WhatsAppGuestLink from "../WhatsAppGuestLink";
import GuestLinkManager from "../GuestLinkManager";
import { getAdminUsername } from "@/lib/admin-auth";

const TITLES: Record<string, string> = {
  tamu: "Tamu",
  acara: "Acara",
  gift: "Tanda Kasih",
  ucapan: "Ucapan",
  galeri: "Galeri",
  pengaturan: "Pengaturan",
};

const field = "mt-1 w-full rounded-md border border-slate-300 px-3 py-2";
const label = "text-sm";

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const sender = (await getAdminUsername()) ?? "201";
  if (!TITLES[section]) redirect("/angga-isra/tamu");

  if (section === "tamu") {
    const guests = await prisma.guest.findMany({ where: { sender }, orderBy: { createdAt: "desc" } });
    return (
      <Section title="Tamu">
        <form action={addGuest} className="grid gap-3 border-b border-slate-200 p-4 md:grid-cols-3">
          <Field name="name" label="Nama utama" required placeholder="Sujono" />
          <label className={label}>
            Sufiks nama
            <select name="suffix" className={field} defaultValue="Partner">
              <option value="Partner">Partner</option>
              <option value="Keluarga">Keluarga</option>
              <option value="Keluarga Besar">Keluarga Besar</option>
              <option value="__custom__">Lainnya...</option>
            </select>
          </label>
          <Field name="customSuffix" label="Sufiks lainnya" placeholder="Contoh: Rekan" />
          <Field name="category" label="Lokasi" placeholder="Di Tansaril" />
          <Field name="phone" label="Nomor WhatsApp (opsional)" placeholder="08..." />
          <p className="self-end pb-2 text-xs text-slate-500 md:col-span-3">
            Pada undangan akan tampil: <b>Nama dan [sufiks]</b>
          </p>
          <Submit>Tambah Tamu</Submit>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>{["Nama", "Lokasi", "WhatsApp", "Link Undangan", "Kirim", "Aksi"].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {guests.map((guest) => (
                <tr key={guest.id} className="border-t border-slate-200">
                  <td className="px-4 py-3">{guest.name} <span className="text-slate-500">dan {guest.suffix}</span></td>
                  <td className="px-4 py-3">{guest.category || "-"}</td>
                  <td className="px-4 py-3">{guest.phone || "-"}</td>
                  <td className="px-4 py-3">
                    <GuestLinkManager
                      guestId={guest.id}
                      slug={guest.slug}
                      sender={sender ?? "201"}
                      initialSuffix={guest.suffix}
                      baseUrl={process.env.NEXT_PUBLIC_SITE_URL}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <WhatsAppGuestLink guestId={guest.id} name={guest.name} suffix={guest.suffix} phone={guest.phone} slug={guest.slug} sender={sender} baseUrl={process.env.NEXT_PUBLIC_SITE_URL} />
                  </td>
                  <td className="px-4 py-3">
                    <form action={deleteGuest}><input type="hidden" name="id" value={guest.id} /><button className="text-red-600">Hapus</button></form>
                  </td>
                </tr>
              ))}
              {guests.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Belum ada data.</td></tr>}
            </tbody>
          </table>
        </div>
      </Section>
    );
  }

  if (section === "acara") {
    const events = await prisma.event.findMany({ where: { sender }, orderBy: { startAt: "asc" } });
    return (
      <Section title="Acara">
        <form action={addEvent} className="grid gap-3 border-b border-slate-200 p-4 md:grid-cols-3">
          <Field name="title" label="Judul" required /><Field name="slug" label="Slug" />
          <Field name="dateDisplay" label="Tanggal tampil" required />
          <Field name="startAt" label="Mulai" type="datetime-local" required />
          <Field name="endAt" label="Selesai" type="datetime-local" />
          <Field name="venueName" label="Venue" required />
          <Field name="address" label="Alamat" required /><Field name="city" label="Kota" required />
          <Field name="mapsUrl" label="Maps URL" /><input name="subtitle" type="hidden" value="" />
          <Submit>Tambah Acara</Submit>
        </form>
        <Table headers={["Judul", "Tanggal", "Venue"]} rows={events.map((e) => [e.title, e.dateDisplay, e.venueName])} />
      </Section>
    );
  }

  if (section === "gift") {
    const gifts = await prisma.gift.findMany({ where: { sender }, orderBy: { createdAt: "desc" } });
    return (
      <Section title="Tanda Kasih">
        <form action={addGift} className="grid gap-3 border-b border-slate-200 p-4 md:grid-cols-4">
          <Field name="name" label="Nama" required /><Field name="accountNumber" label="Nomor" required />
          <Field name="accountHolder" label="Atas nama" required />
          <label className={label}>Tipe<select name="type" className={field}><option value="bank">Bank</option><option value="ewallet">E-wallet</option></select></label>
          <Submit>Tambah</Submit>
        </form>
        <Table headers={["Nama", "Nomor", "Atas Nama"]} rows={gifts.map((g) => [g.name, g.accountNumber, g.accountHolder])} />
      </Section>
    );
  }

  if (section === "ucapan") {
    const wishes = await prisma.wish.findMany({ where: { sender }, orderBy: { createdAt: "desc" } });
    return (
      <Section title="Ucapan & RSVP">
        <Table
          headers={["Nama", "Kehadiran", "Jumlah", "Ucapan", "Waktu"]}
          rows={wishes.map((wish) => [
            wish.name,
            wish.attendance,
            String(wish.guests),
            wish.message,
            wish.createdAt.toLocaleString("id-ID"),
          ])}
        />
      </Section>
    );
  }

  if (section === "galeri") {
    const photos = await prisma.galleryPhoto.findMany({ where: { sender }, orderBy: { sortOrder: "asc" } });
    return (
      <Section title="Galeri">
        <form action={addPhoto} className="grid gap-3 border-b border-slate-200 p-4 md:grid-cols-4">
          <Field name="src" label="Path/URL gambar" required /><Field name="caption" label="Caption" required />
          <label className={label}>Aspect<select name="aspect" className={field}><option>portrait</option><option>landscape</option><option>square</option></select></label>
          <Field name="sortOrder" label="Urutan" type="number" />
          <Submit>Tambah Foto</Submit>
        </form>
        <Table headers={["Caption", "Path", "Aspect"]} rows={photos.map((p) => [p.caption, p.src, p.aspect])} />
      </Section>
    );
  }

  const settings = await prisma.weddingSetting.findMany({ where: { sender }, orderBy: [{ section: "asc" }, { key: "asc" }] });
  return (
    <Section title="Pengaturan">
      <form action={saveSetting} className="grid gap-3 border-b border-slate-200 p-4 md:grid-cols-4">
        <Field name="section" label="Section" required /><Field name="key" label="Key" required /><Field name="value" label="Value" required />
        <Submit>Simpan</Submit>
      </form>
      <Table headers={["Section", "Key", "Value"]} rows={settings.map((s) => [s.section, s.key, s.value])} />
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="overflow-hidden rounded-lg border border-slate-200 bg-white"><h1 className="border-b border-slate-200 px-4 py-3 text-lg font-semibold">{title}</h1>{children}</section>;
}

function Field({ name, label: text, ...props }: { name: string; label: string; [key: string]: unknown }) {
  return <label className={label}>{text}<input name={name} className={field} {...(props as React.InputHTMLAttributes<HTMLInputElement>)} /></label>;
}

function Submit({ children }: { children: React.ReactNode }) {
  return <button className="mt-6 h-10 rounded-md bg-blue-600 px-4 text-sm font-medium text-white md:w-fit">{children}</button>;
}

function Table({ headers, rows, actions, children }: { headers: string[]; rows: string[][]; actions?: boolean; children?: (id: string) => React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-left text-sm">
        <thead className="bg-slate-50 text-slate-600"><tr>{headers.map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, i) => <tr key={i} className="border-t border-slate-200">{row.map((cell, j) => <td key={j} className={`px-4 py-3 ${actions && j === row.length - 1 ? "" : ""}`}>{actions && j === row.length - 1 ? children?.(cell) : cell || "-"}</td>)}</tr>)}
          {rows.length === 0 && <tr><td colSpan={headers.length} className="px-4 py-8 text-center text-slate-500">Belum ada data.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
