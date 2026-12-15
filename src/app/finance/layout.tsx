import type { Metadata } from "next";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Chi tiêu | TJDiscipline",
};

// Các trang mặc định theo tháng hiện tại nên không được dựng sẵn lúc build.
export const dynamic = "force-dynamic";

const TABS = [
  { href: "/finance", label: "Tổng quan", icon: "💰", exact: true },
  { href: "/finance/expenses", label: "Chi tiêu", icon: "💸" },
  { href: "/finance/stats", label: "Thống kê", icon: "📊" },
  { href: "/finance/investments", label: "Đầu tư", icon: "📈" },
  { href: "/finance/funds", label: "Quỹ chung", icon: "🤝" },
  { href: "/finance/categories", label: "Danh mục", icon: "🗂️" },
];

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell name="Chi tiêu" icon="💰" tabs={TABS}>
      {children}
    </AppShell>
  );
}
