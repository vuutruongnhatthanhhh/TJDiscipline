import type { ReactNode } from "react";
import NavBar, { type NavTab } from "./NavBar";

export default function AppShell({ name, icon, tabs, children }: {
  name: string;
  icon: string;
  tabs: NavTab[];
  children: ReactNode;
}) {
  return (
    <div className="relative isolate flex h-dvh min-w-0 flex-col overflow-hidden bg-background-soft md:flex-row">
      <NavBar name={name} icon={icon} tabs={tabs} />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
      </main>
    </div>
  );
}
