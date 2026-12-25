"use client";

import { usePathname } from "next/navigation";

const NAV = [
  ["tamu", "Tamu"],
  ["acara", "Acara"],
  ["gift", "Tanda Kasih"],
  ["ucapan", "Ucapan"],
  ["galeri", "Galeri"],
  ["pengaturan", "Pengaturan"],
] as const;

export default function AdminNav() {
  const pathname = usePathname();

  return (
    <>
      <aside className="fixed bottom-0 left-0 top-14 w-56 border-r border-slate-200 bg-white p-3 max-md:hidden">
        <nav className="space-y-1">
          {NAV.map(([section, label]) => {
            const active = pathname === `/angga-isra/${section}`;
            return (
              <a key={section} href={`/angga-isra/${section}`} className={`block rounded-md px-3 py-2 text-sm ${active ? "bg-blue-50 font-medium text-blue-700" : "hover:bg-slate-100"}`}>
                {label}
              </a>
            );
          })}
        </nav>
      </aside>
      <nav className="sticky top-14 z-20 flex w-full gap-2 overflow-x-auto border-b border-slate-200 bg-white p-2 md:hidden">
        {NAV.map(([section, label]) => (
          <a key={section} href={`/angga-isra/${section}`} className={`whitespace-nowrap rounded-md border px-3 py-1.5 text-sm ${pathname === `/angga-isra/${section}` ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-300"}`}>
            {label}
          </a>
        ))}
      </nav>
    </>
  );
}
