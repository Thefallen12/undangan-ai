import { redirect } from "next/navigation";
import { clearAdminSession, createAdminSession, isAdminSessionValid } from "@/lib/admin-auth";

async function login(formData: FormData) {
  "use server";
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const accounts: Record<string, string> = {
    angga: process.env.ANGGA_PASSWORD ?? "",
    isra: process.env.ISRA_PASSWORD ?? "",
  };
  if (
    !process.env.ADMIN_SESSION_SECRET ||
    !accounts[username] ||
    password !== accounts[username]
  ) {
    redirect("/login?error=1");
  }
  await createAdminSession(username);
  redirect("/angga-isra");
}

async function logout() {
  "use server";
  await clearAdminSession();
  redirect("/login");
}

const TitleFlourish = () => (
  <svg viewBox="0 0 220 20" className="mx-auto mt-2 block h-4 w-44 sm:w-52 opacity-90" fill="none" aria-hidden>
    <path d="M4 10 H68" stroke="#e4c278" strokeWidth="1" opacity="0.68" />
    <path d="M152 10 H216" stroke="#e4c278" strokeWidth="1" opacity="0.68" />
    <path
      d="M70 10 C78 10 81 3 89 5 C94 7 93 13 87 12 C84 11 85 8 88 8 C93 8 98 13 103 13 C106 13 108 10 110 7 C112 10 114 13 117 13 C122 13 127 8 132 8 C135 8 136 11 133 12 C127 13 126 7 131 5 C139 3 142 10 150 10"
      stroke="#edd08e"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path d="M110 2 L113.5 10 L110 18 L106.5 10 Z" fill="#f2d692" />
  </svg>
);

const ArchCornerFlourish = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 90 90" fill="none" className={className} aria-hidden>
    <path
      d="M10 62 C10 42 16 30 28 22 C20 24 14 20 15 14 C16 8 24 7 28 12 C32 17 28 23 22 22 M22 30 C32 20 44 10 62 10"
      stroke="#e2be74"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M8 44 C4 39 4 31 10 28 M44 8 C39 4 31 4 28 10"
      stroke="#d8b268"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    <path
      d="M20 20 C12 17 9 11 10 6 C15 7 20 12 20 20 Z"
      fill="#e4c278"
      fillOpacity="0.72"
    />
    <circle cx="36" cy="18" r="1.7" fill="#f2d896" />
    <circle cx="18" cy="36" r="1.7" fill="#f2d896" />
  </svg>
);

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; return?: string }>;
}) {
  const params = await searchParams;
  if (await isAdminSessionValid()) redirect("/angga-isra");

  return (
    <main className="admin-shell relative flex min-h-dvh w-full items-center justify-center overflow-x-hidden overflow-y-auto bg-[#1a0e07] px-4 py-12 sm:px-8 sm:py-10 text-[#f3dfad]">
      {/* Warm volumetric rays background */}
      <img
        src="/assets/akad/bg.jpg"
        alt=""
        aria-hidden
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-80"
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 65% at 50% 8%, rgba(255,214,132,0.16) 0%, rgba(36,22,11,0.55) 48%, rgba(16,9,4,0.88) 100%)",
        }}
      />

      {/* Double-line outer ornate gold frame with corner scrolls */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-2.5 sm:inset-5 border border-[#d6b066]/30"
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-1 sm:inset-2.5"
        style={{
          borderStyle: "solid",
          borderWidth: "clamp(48px, 6.2vw, 84px)",
          borderColor: "transparent",
          borderImageSource: "url('/assets/profile_frame.webp')",
          borderImageSlice: 190,
          borderImageRepeat: "stretch",
          opacity: 0.9,
          filter: "brightness(1.16) drop-shadow(0 0 8px rgba(235,192,108,0.22))",
        }}
      />

      {/* Centered 2-column Royal Dashboard Login layout */}
      <div className="relative z-10 grid w-full max-w-[1040px] items-center gap-8 md:grid-cols-[minmax(300px,420px)_1fr] lg:gap-14 px-2 sm:px-6">
        {/* Left: Arched golden-framed couple portrait */}
        <div className="relative mx-auto w-[235px] sm:w-[290px] md:w-full max-w-[390px]">
          <ArchCornerFlourish className="pointer-events-none absolute -left-3 -top-3 z-20 h-14 w-14 sm:-left-4 sm:-top-4 sm:h-20 sm:w-20" />
          <ArchCornerFlourish className="pointer-events-none absolute -right-3 -top-3 z-20 h-14 w-14 -scale-x-100 sm:-right-4 sm:-top-4 sm:h-20 sm:w-20" />

          {/* Warm gold rim shadow under arch */}
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-3 inset-x-6 h-8 rounded-full blur-xl"
            style={{ background: "radial-gradient(ellipse, rgba(244,198,108,0.38) 0%, transparent 72%)" }}
          />

          {/* Outer double gold arch border */}
          <div
            className="relative p-1.5 sm:p-2 rounded-t-[999px] rounded-b-sm"
            style={{
              background:
                "linear-gradient(180deg, #f3d796 0%, #b9893e 42%, #f0cf87 72%, #8e6426 100%)",
              boxShadow: "0 20px 55px rgba(0,0,0,0.68), 0 0 26px rgba(235,190,104,0.2)",
            }}
          >
            <div className="relative aspect-[3/3.9] w-full overflow-hidden rounded-t-[999px] rounded-b-[2px] border border-[#2c190b]/80 bg-[#cdb391]">
              {/* Soft warm draped backdrop */}
              <div
                aria-hidden
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse 80% 70% at 48% 35%, #e6d5bc 0%, #c8ad89 65%, #9a7d5a 100%)",
                }}
              />
              <img
                src="/assets/couple_mobile.webp"
                alt="Angga & Isra"
                className="absolute w-auto max-w-none object-contain"
                style={{
                  left: "56%",
                  bottom: "-8%",
                  height: "96%",
                  transform: "translateX(-50%)",
                  filter: "drop-shadow(0 12px 24px rgba(34,18,6,0.38))",
                }}
              />
            </div>
          </div>
        </div>

        {/* Right: Smoked-bronze glowing Dashboard Login plaque */}
        <div className="relative mx-auto w-full max-w-[490px] overflow-hidden rounded-2xl border border-[#e0be76]/45 shadow-[0_28px_80px_rgba(0,0,0,0.72),0_0_28px_rgba(235,192,108,0.12)]">
          <img
            src="/assets/akad/card_venue.webp"
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full object-fill"
            style={{ filter: "brightness(0.68) contrast(1.12) saturate(1.1)" }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 86% 78% at 50% 48%, rgba(28,17,8,0.42) 0%, rgba(16,9,4,0.22) 100%)",
            }}
          />

          <form
            action={login}
            className="relative z-10 px-8 py-9 sm:px-11 sm:py-12"
          >
            <h1
              className="text-center font-serif-display text-[28px] sm:text-[36px] font-semibold tracking-[0.04em] gold-text leading-tight"
              style={{ filter: "drop-shadow(0 2px 10px rgba(0,0,0,0.85))" }}
            >
              Dashboard Login
            </h1>
            <TitleFlourish />

            {params.error && (
              <p className="mt-5 rounded-lg border border-red-400/35 bg-red-950/65 px-4 py-2.5 text-center font-serif-text text-[15px] text-red-100">
                Username atau password salah.
              </p>
            )}

            <div className="mt-7 space-y-5">
              <label className="block">
                <span
                  className="font-serif-text text-[16px] sm:text-[17px] tracking-[0.04em] text-[#f2dfb4]"
                  style={{ textShadow: "0 1px 6px rgba(0,0,0,0.8)" }}
                >
                  Username
                </span>
                <input
                  name="username"
                  autoComplete="username"
                  required
                  className="mt-2 h-12 w-full rounded-lg border border-[#e0be76]/45 bg-[#3e2e1e]/68 px-4 font-serif-text text-[17px] text-[#fff2d4] placeholder-[#cbb07b]/50 shadow-[inset_0_2px_8px_rgba(0,0,0,0.35)] backdrop-blur-sm transition focus:border-[#f4d996] focus:bg-[#4a3724]/80 focus:outline-none"
                />
              </label>

              <label className="block">
                <span
                  className="font-serif-text text-[16px] sm:text-[17px] tracking-[0.04em] text-[#f2dfb4]"
                  style={{ textShadow: "0 1px 6px rgba(0,0,0,0.8)" }}
                >
                  Password
                </span>
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="mt-2 h-12 w-full rounded-lg border border-[#e0be76]/45 bg-[#3e2e1e]/68 px-4 font-serif-text text-[17px] text-[#fff2d4] placeholder-[#cbb07b]/50 shadow-[inset_0_2px_8px_rgba(0,0,0,0.35)] backdrop-blur-sm transition focus:border-[#f4d996] focus:bg-[#4a3724]/80 focus:outline-none"
                />
              </label>
            </div>

            <div className="mt-8 flex justify-center">
              <button
                type="submit"
                className="group relative inline-flex cursor-pointer items-center justify-center rounded-full p-[4px] transition hover:-translate-y-0.5 hover:scale-[1.03] active:scale-[0.99]"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(246,216,144,0.92) 0%, rgba(196,152,74,0.78) 50%, rgba(238,202,124,0.88) 100%)",
                  boxShadow: "0 10px 28px rgba(0,0,0,0.52), 0 0 22px rgba(242,198,108,0.28)",
                }}
              >
                <span
                  className="inline-flex min-h-[42px] min-w-[176px] items-center justify-center rounded-full border border-[#523410]/55 px-10 font-serif-display text-[14px] font-semibold tracking-[0.12em] text-[#2c1a08]"
                  style={{
                    background: "linear-gradient(180deg, #f3dc9e 0%, #dfc078 46%, #c69a4a 100%)",
                  }}
                >
                  Masuk
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <form action={logout} className="hidden">
        <button>Keluar</button>
      </form>
    </main>
  );
}
