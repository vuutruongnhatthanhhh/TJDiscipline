import AppShell from "@/components/AppShell";

const TABS = [{ href: "/checklist", label: "To Do List", icon: "✅" }];

export default function ChecklistLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell name="To Do List" icon="✅" tabs={TABS}>
      {children}
    </AppShell>
  );
}
