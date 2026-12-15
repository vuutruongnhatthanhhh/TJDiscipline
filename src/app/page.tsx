import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { SignOutButton } from "./sign-out-button";

const apps = [
  {
    href: "/check-in",
    name: "Điểm danh",
    description: "Tạo task, điểm danh mỗi ngày và giữ streak trên lịch.",
    icon: "☀️",
    accent: "border-primary/20 bg-primary/10 text-primary-soft",
    hover: "hover:border-primary/60",
  },
  {
    href: "/checklist",
    name: "To Do List",
    description: "Lên danh sách việc theo ngày và tích lũy tiền thưởng khi hoàn thành.",
    icon: "✅",
    accent: "border-mint/20 bg-mint/10 text-mint-soft",
    hover: "hover:border-mint/60",
  },
  {
    href: "/finance",
    name: "Chi tiêu",
    description: "Ghi lại thu chi, theo dõi đầu tư và xem thống kê theo danh mục.",
    icon: "💰",
    accent: "border-gold/20 bg-gold/10 text-gold-soft",
    hover: "hover:border-gold/60",
  },
];

export default async function HomePage() {
  const user = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ? await getCurrentUser()
    : null;

  return (
    <main className="mx-auto min-h-dvh max-w-4xl px-5 py-12 sm:px-8 sm:py-20">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 sm:mb-10">
        <h1 className="font-display text-4xl leading-tight font-extrabold tracking-tight text-text sm:text-6xl">
          TJDiscipline
        </h1>
        {user && (
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <div className="min-w-0 text-sm wrap-anywhere">
              <p className="font-bold text-text">{user.name}</p>
              {user.email && user.email !== user.name && (
                <p className="text-xs text-text-muted">{user.email}</p>
              )}
            </div>
            {user.isAdmin && (
              <Link href="/admin" className="rounded-full bg-primary/15 px-4 py-2 text-sm font-bold text-primary-soft ring-1 ring-primary/30">
                Quản trị
              </Link>
            )}
            <SignOutButton />
          </div>
        )}
      </header>

      <nav aria-label="Ứng dụng" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {apps.map((app) => (
          <Link
            key={app.href}
            href={app.href}
            className={`group flex flex-col items-start rounded-3xl border border-border bg-surface p-6 shadow-lg shadow-black/15 transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none sm:p-8 ${app.hover}`}
          >
            <span aria-hidden="true" className={`grid size-14 place-items-center rounded-2xl border text-2xl ${app.accent}`}>
              {app.icon}
            </span>
            <div className="mt-6 flex w-full items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-text">{app.name}</h2>
              <span aria-hidden="true" className="text-xl text-text-muted transition-colors group-hover:text-text">→</span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-text-muted">{app.description}</p>
          </Link>
        ))}
      </nav>
    </main>
  );
}
