// Central typed configuration for Angga & Isra's Wedding Invitation.
// Replace any placeholder values below (parents, addresses, times, links, bank accounts, photos).

export type SandRevealItem = {
  id: string;
  src: string;
  /** normalized viewport coordinates (0..1, y up) for peripheral placement */
  x: number;
  y: number;
  /** width/height in normalized screen space */
  w: number;
  h: number;
  caption?: string;
};

export type PersonProfile = {
  id: "groom" | "bride";
  indexLabel: string;
  roleLabel: string;
  shortName: string;
  fullName: string;
  childOrder: string;
  fatherName: string;
  motherName: string;
  quote: string;
  quoteAuthor?: string;
  instagramHandle: string;
  instagramUrl: string;
  portrait: string;
  backdrop: string;
  theme: "amber" | "olive-rose";
  sandRevealImages: SandRevealItem[];
};

export type EventDetail = {
  id: "akad-resepsi" | "ngunduh-mantu";
  indexLabel: string;
  title: string;
  subtitle: string;
  dateDisplay: string;
  isoStart: string;
  isoEnd: string;
  sessions: { label: string; time: string }[];
  venueName: string;
  address: string;
  city: string;
  mapsUrl: string;
};

export type GiftAccount = {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  type: "bank" | "ewallet";
};

export type GalleryPhoto = {
  id: string;
  src: string;
  caption: string;
  aspect: "portrait" | "landscape" | "square";
};

export type OpeningPhotoSlotKey = "slot1" | "slot2" | "slot3" | "slot4";
export type OpeningPhotoConfig = {
  slotKey: OpeningPhotoSlotKey;
  label: string;
  shape: "arch" | "crystal" | "rect";
  imageUrl: string;
  objectPosition: "top" | "center" | "bottom";
};

export type WishEntry = {
  id: string;
  name: string;
  attendance: "hadir" | "berhalangan" | "ragu";
  guests: number;
  message: string;
  createdAt: string;
};

export const WEDDING = {
  monogram: "A & I",
  dateShort: "30 · 01 · 2027",
  dateDisplay: "Sabtu, 30 Januari 2027",
  // Target countdown (WIB — Acara Resepsi di Kediaman Mempelai Pria). Easily editable here.
  targetDateIso: "2027-01-30T10:00:00+07:00",
  coupleShort: "Angga & Isra",
  transitions: {
    // Jika true, saat scroll dari Slide Pembuka ke Crystal 01, modal profil Angga otomatis terbuka setelah jeda singkat.
    autoOpenGroomProfile: false,
  },
  heroTagline: ["Meniti langkah bersama", "dalam ikatan suci pernikahan."],
  openingPhotos: [
    {
      slotKey: "slot1",
      label: "Foto 1 — Bingkai Lengkung (Utama Atas)",
      shape: "arch",
      imageUrl: "/assets/galeri/galeri-01.webp",
      objectPosition: "top",
    },
    {
      slotKey: "slot2",
      label: "Foto 2 — Bingkai Kristal (Tengah Kiri)",
      shape: "crystal",
      imageUrl: "/assets/galeri/galeri-06.webp",
      objectPosition: "center",
    },
    {
      slotKey: "slot3",
      label: "Foto 3 — Bingkai Persegi (Bawah Kanan)",
      shape: "rect",
      imageUrl: "/assets/galeri/galeri-04.webp",
      objectPosition: "top",
    },
    {
      slotKey: "slot4",
      label: "Foto 4 — Bingkai Kristal (Bawah Kiri)",
      shape: "crystal",
      imageUrl: "/assets/galeri/galeri-05.webp",
      objectPosition: "top",
    },
  ] satisfies OpeningPhotoConfig[],
  greeting: {
    heading: "Assalamu’alaikum Warahmatullahi Wabarakatuh",
    body: "Dengan memohon rahmat dan ridho Allah SWT, tanpa mengurangi rasa hormat, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri dan memberikan doa restu pada acara pernikahan kami:",
  },
  closingQuote:
    "Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir untuk memberikan doa restu.",
  verse: {
    arabic:
      "وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً",
    translation:
      "Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan hidup dari jenismu sendiri, supaya kamu cenderung dan merasa tenteram kepadanya, dan dijadikan-Nya di antaramu rasa kasih dan sayang.",
    source: "QS. Ar-Rum : 21",
  },
  audio: {
    // Budi Doremi - Sabda Cinta (copied from _src/audio/ to public/audio/sabda-cinta.mp3)
    bgm: "/audio/sabda-cinta.mp3",
    volumes: {
      master: 0.78,
      bgm: 0.55,
      sfx: 0.34,
      sand: 0.30,
      transition: 0.45,
    },
  },
  groom: {
    id: "groom",
    indexLabel: "201",
    roleLabel: "MEMPELAI PRIA",
    shortName: "Angga",
    fullName: "Angga Okta Pratama",
    childOrder: "Putra dari",
    fatherName: "Bapak Usman Tawardi",
    motherName: "Ibu Rustilawati",
    quote:
      "Dalam setiap langkah waktu yang tenang, bertemu denganmu adalah rumah yang selalu kutuju dengan penuh syukur.",
    instagramHandle: "@angga_pratama215",
    instagramUrl: "https://instagram.com/angga_pratama215",
    portrait: "/assets/portrait_angga_full.jpg",
    backdrop: "/assets/sand_groom_couple.jpg",
    theme: "amber",
    sandRevealImages: [
      { id: "gs1", src: "/assets/sand_groom_couple.jpg", x: 0.80, y: 0.50, w: 0.34, h: 0.84, caption: "Angga & Isra" },
      { id: "gs2", src: "/assets/sand_groom_couple.jpg", x: 0.20, y: 0.50, w: 0.34, h: 0.84, caption: "Angga & Isra" },
      { id: "gs3", src: "/assets/sand_groom_couple.jpg", x: 0.17, y: 0.22, w: 0.26, h: 0.42, caption: "Angga & Isra" },
      { id: "gs4", src: "/assets/sand_groom_couple.jpg", x: 0.83, y: 0.22, w: 0.26, h: 0.42, caption: "Angga & Isra" },
    ],
  } satisfies PersonProfile,
  bride: {
    id: "bride",
    indexLabel: "202",
    roleLabel: "MEMPELAI WANITA",
    shortName: "Isra",
    fullName: "Isra Raini",
    childOrder: "Putri dari",
    fatherName: "Bapak Ismail",
    motherName: "Ibu Zubaidah",
    quote:
      "Cinta yang tumbuh dalam doa dan kelembutan akan selalu menemukan jalannya untuk mekar sepanjang usia.",
    instagramHandle: "@israraini_",
    instagramUrl: "https://instagram.com/israraini_",
    portrait: "/assets/portrait_isra_full.jpg",
    backdrop: "/assets/sand_bride_couple.jpg",
    theme: "olive-rose",
    sandRevealImages: [
      { id: "bs1", src: "/assets/sand_bride_couple.jpg", x: 0.80, y: 0.50, w: 0.34, h: 0.84, caption: "Isra & Angga" },
      { id: "bs2", src: "/assets/sand_bride_couple.jpg", x: 0.20, y: 0.50, w: 0.34, h: 0.84, caption: "Isra & Angga" },
      { id: "bs3", src: "/assets/sand_bride_couple.jpg", x: 0.17, y: 0.22, w: 0.26, h: 0.42, caption: "Isra & Angga" },
      { id: "bs4", src: "/assets/sand_bride_couple.jpg", x: 0.83, y: 0.22, w: 0.26, h: 0.42, caption: "Isra & Angga" },
    ],
  } satisfies PersonProfile,
  events: {
    akadResepsi: {
      id: "akad-resepsi",
      indexLabel: "01 / 03",
      title: "AKAD & RESEPSI",
      subtitle: "Kediaman Mempelai Wanita",
      dateDisplay: "Sabtu, 23 Januari 2027",
      isoStart: "20270123T010000Z", // 08:00 WIB (placeholder time)
      isoEnd: "20270123T080000Z", // 15:00 WIB (placeholder time)
      sessions: [
        // Placeholder time — ganti saat jadwal pasti sudah ditetapkan
        { label: "Akad Nikah & Resepsi", time: "[08.00 WIB – Selesai]" },
      ],
      venueName: "Kediaman Mempelai Wanita",
      address: "Uteun Bayi, Kec. Banda Sakti",
      city: "Kota Lhokseumawe, Aceh",
      mapsUrl: "https://maps.app.goo.gl/mRBX2mLhTc3S814g6",
    } satisfies EventDetail,
    ngunduhMantu: {
      id: "ngunduh-mantu",
      indexLabel: "02 / 03",
      title: "NGUNDUH MANTU / RESEPSI",
      subtitle: "Kediaman Mempelai Pria",
      dateDisplay: "Sabtu, 30 Januari 2027",
      isoStart: "20270130T030000Z", // 10:00 WIB (placeholder time)
      isoEnd: "20270130T100000Z", // 17:00 WIB (placeholder time)
      sessions: [
        // Placeholder time — ganti saat jadwal pasti sudah ditetapkan
        { label: "Resepsi / Walimatul 'Ursy", time: "[10.00 WIB – Selesai]" },
      ],
      venueName: "Kediaman Mempelai Pria",
      address: "Burni Bius, Kec. Silih Nara",
      city: "Kab. Aceh Tengah, Aceh",
      mapsUrl: "https://maps.app.goo.gl/Vx6jvAS3GRNRUNM9A",
    } satisfies EventDetail,
  },
  gifts: [
    {
      id: "mandiri",
      bankName: "Bank Mandiri",
      accountNumber: "1060015156030",
      accountHolder: "Angga Okta Pratama",
      type: "bank",
    },
    {
      id: "seabank",
      bankName: "SeaBank",
      accountNumber: "901260677412",
      accountHolder: "Isra Raini",
      type: "bank",
    },
    {
      id: "ewallet",
      bankName: "OVO / DANA / GoPay / LinkAja / ShopeePay",
      accountNumber: "0813-5883-7883",
      accountHolder: "Angga & Isra",
      type: "ewallet",
    },
  ] satisfies GiftAccount[],
  gallery: [
    {
      id: "g1",
      src: "/assets/galeri/galeri-01.webp",
      caption: "Angga & Isra — Kenangan I",
      aspect: "landscape",
    },
    {
      id: "g2",
      src: "/assets/galeri/galeri-02.webp",
      caption: "Angga & Isra — Kenangan II",
      aspect: "portrait",
    },
    {
      id: "g3",
      src: "/assets/galeri/galeri-03.webp",
      caption: "Angga & Isra — Kenangan III",
      aspect: "portrait",
    },
    {
      id: "g4",
      src: "/assets/galeri/galeri-04.webp",
      caption: "Angga & Isra — Kenangan IV",
      aspect: "portrait",
    },
    {
      id: "g5",
      src: "/assets/galeri/galeri-05.webp",
      caption: "Angga — Kenangan V",
      aspect: "portrait",
    },
    {
      id: "g6",
      src: "/assets/galeri/galeri-06.webp",
      caption: "Isra — Kenangan VI",
      aspect: "portrait",
    },
  ] satisfies GalleryPhoto[],
  initialWishes: [
    {
      id: "w1",
      name: "Keluarga Besar Bpk. Rahmat",
      attendance: "hadir",
      guests: 2,
      message:
        "Barakallahu lakuma wa baraka 'alaikuma wa jama'a bainakuma fi khair. Semoga menjadi keluarga yang sakinah, mawaddah, warahmah.",
      createdAt: "2 hari lalu",
    },
    {
      id: "w2",
      name: "Dina & Fajar",
      attendance: "hadir",
      guests: 2,
      message:
        "Selamat menempuh hidup baru Angga & Isra! Semoga selalu diberi keberkahan, kebahagiaan, dan cinta yang tak pernah pudar.",
      createdAt: "3 hari lalu",
    },
    {
      id: "w3",
      name: "Rizky Maulana",
      attendance: "berhalangan",
      guests: 1,
      message:
        "Mohon maaf belum bisa hadir secara langsung, namun doa terbaik selalu tercurah untuk Angga dan Isra.",
      createdAt: "5 hari lalu",
    },
  ] satisfies WishEntry[],
};

export function buildGoogleCalendarUrl(event: EventDetail): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${event.title} — ${WEDDING.coupleShort}`,
    dates: `${event.isoStart}/${event.isoEnd}`,
    details: `Undangan Pernikahan ${WEDDING.coupleShort}. ${event.sessions
      .map((s) => `${s.label}: ${s.time}`)
      .join(" | ")}`,
    location: `${event.venueName}, ${event.address}, ${event.city}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsFile(event: EventDetail): void {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Angga & Isra//Wedding Invitation//ID",
    "BEGIN:VEVENT",
    `UID:${event.id}@angga-isra-2027`,
    `DTSTAMP:${event.isoStart}`,
    `DTSTART:${event.isoStart}`,
    `DTEND:${event.isoEnd}`,
    `SUMMARY:${event.title} - ${WEDDING.coupleShort}`,
    `DESCRIPTION:${event.sessions.map((s) => `${s.label}: ${s.time}`).join("\\n")}`,
    `LOCATION:${event.venueName}, ${event.address}, ${event.city}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `angga-isra-${event.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
