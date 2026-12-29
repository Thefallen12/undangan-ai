"use client";

import { usePathname } from "next/navigation";

const NAV = [
  ["tamu", "Tamu", "✦"],
  ["pembuka", "Foto Pembuka", "❖"],
  ["lagu", "Lagu", "♪"],
  ["momen", "Momen & QR", "◎"],
  ["acara", "Acara", "◈"],
  ["gift", "Tanda Kasih", "◇"],
  ["ucapan", "Ucapan", "❝"],
  ["galeri", "Galeri", "▣"],
  ["pengaturan", "Pengaturan", "⚙"],
] as const;

export default function AdminNav({
  sender = "201",
  ownerLabel = "Angga · Burni Bius",
}: {
  sender?: string;
  ownerLabel?: string;
}) {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed bottom-0 left-0 top-16 w-60 border-r border-[#d8b068]/18 bg-[#140b06]/82 p-4 backdrop-blur-sm max-md:hidden">
        <div className="mb-4 rounded-xl border border-[#d8b068]/24 bg-[#24150a]/65 px-3.5 py-3">
          <div className="font-mono text-[9px] tracking-[0.22em] text-[#d8b068]/75 uppercase">
            Akun Pengirim
          </div>
          <div className="mt-1 font-serif-display text-[14px] font-medium text-[#f5e1b4]">
            {ownerLabel}
          </div>
          <div className="mt-0.5 font-mono text-[10px] text-[#e0be78]/72">
            Kode DB: {sender}
          </div>
        </div>

        <nav className="space-y-1.5">
          {NAV.map(([section, label, icon]) => {
            const active = pathname === `/angga-isra/${section}`;
            return (
              <a
                key={section}
                href={`/angga-isra/${section}`}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] tracking-[0.04em] transition ${
                  active
                    ? "border border-[#e3c076]/45 bg-gradient-to-r from-[#4b331b]/85 to-[#2d1c0e]/75 font-medium text-[#fae7b8] shadow-[0_4px_16px_rgba(0,0,0,0.35)]"
                    : "border border-transparent text-[#dfc795]/78 hover:border-[#d8b068]/22 hover:bg-[#27170b]/60 hover:text-[#f6e3b6]"
                }`}
              >
                <span className="w-4 text-center text-[12px] text-[#e6c478]">{icon}</span>
                <span>{label}</span>
              </a>
            );
          })}
        </nav>

        <div className="absolute inset-x-4 bottom-4 rounded-xl border border-[#d8b068]/16 bg-[#1b1008]/60 px-3 py-2.5 text-[11px] leading-snug text-[#d4b882]/70">
          Setiap link tamu dibuat otomatis dengan token acak unik (12 karakter).
        </div>
      </aside>

      {/* Mobile Scrollable Pill Tabs */}
      <nav className="sticky top-16 z-20 flex w-full gap-2 overflow-x-auto border-b border-[#d8b068]/18 bg-[#160c06]/92 px-3 py-2.5 backdrop-blur-md md:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {NAV.map(([section, label, icon]) => {
          const active = pathname === `/angga-isra/${section}`;
          return (
            <a
              key={section}
              href={`/angga-isra/${section}`}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[12px] transition ${
                active
                  ? "border-[#e6c478]/65 bg-[#3c2714] font-medium text-[#fae6b4]"
                  : "border-[#d8b068]/26 bg-[#22140a]/70 text-[#dec692]/80"
              }`}
            >
              <span className="text-[11px] text-[#e6c478]">{icon}</span>
              <span>{label}</span>
            </a>
          );
        })}
      </nav>
    </>
  );
}
