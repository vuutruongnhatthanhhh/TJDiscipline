import AppShell from "@/components/AppShell";

const TABS = [
  { href: "/focus", label: "To Do List", icon: "✅", exact: true },
  { href: "/focus/pomodoro", label: "Pomodoro", icon: "🍅" },
  { href: "/focus/leaderboard", label: "Bảng xếp hạng", icon: "🏆" },
];

export default function FocusLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell name="Focus" icon="🎯" tabs={TABS}>
      {children}
    </AppShell>
  );
}
