import AppShell from "@/components/AppShell";

const TABS = [
  { href: "/check-in", label: "Điểm danh", icon: "☀️" },
  { href: "/goals", label: "Điểm danh chung", icon: "👥" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell name="Điểm danh" icon="☀️" tabs={TABS}>
      {children}
    </AppShell>
  );
}
