import { redirect } from "next/navigation";
import { isAdminSessionValid } from "@/lib/admin-auth";
import { logout } from "./actions";
import AdminNav from "./AdminNav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdminSessionValid())) redirect("/login");

  return (
    <main className="admin-shell min-h-dvh bg-slate-100 text-slate-800">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="flex h-14 items-center justify-between px-4">
          <a href="/angga-isra/tamu" className="font-semibold">Angga-Isra Dashboard</a>
          <form action={logout}><button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm">Keluar</button></form>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl flex-col md:flex-row">
        <AdminNav />
        <div className="min-w-0 flex-1 p-4 md:ml-56">{children}</div>
      </div>
    </main>
  );
}
