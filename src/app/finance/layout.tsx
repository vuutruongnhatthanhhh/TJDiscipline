import type { Metadata } from "next";
import NavBar, { type NavTab } from "@/components/NavBar";

export const metadata: Metadata = {
  title: "Chi tiêu | TJDiscipline",
};

// Các trang mặc định theo tháng hiện tại nên không được dựng sẵn lúc build.
export const dynamic = "force-dynamic";

const TABS: NavTab[] = [
  { href: "/", label: "Trang chủ", icon: "🏡" },
  { href: "/finance", label: "Tổng quan", icon: "💰", exact: true },
  { href: "/finance/expenses", label: "Chi tiêu", icon: "💸" },
  { href: "/finance/stats", label: "Thống kê", icon: "📊" },
  { href: "/finance/investments", label: "Đầu tư", icon: "📈" },
  { href: "/finance/funds", label: "Quỹ chung", icon: "🤝" },
  { href: "/finance/categories", label: "Danh mục", icon: "🗂️" },
];

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={[
        "relative mx-auto flex h-screen w-full max-w-md flex-col overflow-hidden bg-background-soft shadow-2xl shadow-black/40",
        "sm:my-4 sm:h-[calc(100vh-2rem)] sm:rounded-[2.5rem] sm:border sm:border-border",
        "md:my-0 md:h-screen md:max-w-none md:flex-row md:rounded-none md:border-0 md:shadow-none",
      ].join(" ")}
    >
      <NavBar tabs={TABS} icon="💰" subtitle="Chi tiêu & đầu tư" />
      <main className="flex-1 overflow-y-auto scrollbar-none pb-6">{children}</main>
    </div>
  );
}
