import { redirect } from "next/navigation";
import { getAdminUsername, isAdminSessionValid } from "@/lib/admin-auth";
import { logout } from "./actions";
import AdminNav from "./AdminNav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdminSessionValid())) redirect("/login");
  const sender = (await getAdminUsername()) ?? "201";
  const ownerLabel = sender === "202" ? "Isra · Lhokseumawe" : "Angga · Burni Bius";

  return (
    <main
      className="admin-shell relative min-h-dvh text-[#f2dfb4]"
      style={{
        background:
          "radial-gradient(ellipse 80% 45% at 50% 0%, rgba(112,76,34,0.34) 0%, rgba(28,17,9,0.96) 52%, #120905 100%)",
      }}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#d8b068]/22 bg-[#160c06]/88 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/angga-isra/tamu"
              className="font-serif-display text-[15px] sm:text-[18px] font-semibold tracking-[0.08em] gold-text whitespace-nowrap"
            >
              Angga &amp; Isra
            </a>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#d8b068]/35 bg-[#2a1a0c]/75 px-3 py-1 font-mono text-[10px] tracking-[0.14em] text-[#ecd296] uppercase whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
              {sender} · {ownerLabel}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="sm:hidden inline-flex items-center gap-1 rounded-full border border-[#d8b068]/35 bg-[#2a1a0c]/75 px-2.5 py-1 font-mono text-[10px] text-[#ecd296]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {sender}
            </span>
            <form action={logout}>
              <button
                type="submit"
                className="cursor-pointer rounded-full border border-[#d8b068]/42 bg-[#2a1a0d]/70 px-4 py-1.5 font-serif-display text-[10px] tracking-[0.18em] text-[#f3dfb0] uppercase transition hover:border-[#f4da96] hover:bg-[#3c2613]"
              >
                Keluar
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1380px] flex-col md:flex-row">
        <AdminNav sender={sender} ownerLabel={ownerLabel} />
        <div className="min-w-0 flex-1 px-4 py-5 sm:p-6 md:ml-60">{children}</div>
      </div>
    </main>
  );
}
