"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

export interface NavTab {
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
}

const iconButtonClass =
  "grid size-10 shrink-0 place-items-center rounded-xl border border-border text-xl leading-none text-text-muted transition-colors hover:bg-surface-elevated hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export default function NavBar({ name, icon, tabs }: {
  name: string;
  icon: string;
  tabs: NavTab[];
}) {
  const pathname = usePathname();
  const menuId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const hasMenu = tabs.length > 1;

  useEffect(() => {
    if (isMenuOpen) closeButton.current?.focus();
  }, [isMenuOpen]);

  function closeMenu() {
    setMenuOpen(false);
    menuButton.current?.focus();
  }

  const homeLink = (
    <Link href="/" aria-label="Quay về trang chủ" title="Quay về trang chủ" className={iconButtonClass}>
      <span aria-hidden="true">←</span>
    </Link>
  );

  const identity = (
    <div className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-surface-elevated text-lg">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold leading-tight text-text-muted">TJDiscipline</p>
        <p className="font-display text-base leading-tight font-extrabold text-text">{name}</p>
      </div>
    </div>
  );

  const navigation = (
    <nav aria-label={`Điều hướng ${name}`} className="flex min-h-0 flex-col gap-1 overflow-y-auto p-4">
      {tabs.map((tab) => {
        const active = pathname === tab.href || (!tab.exact && pathname.startsWith(`${tab.href}/`));
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            onClick={() => setMenuOpen(false)}
            className={clsx(
              "flex min-h-11 shrink-0 items-center gap-3 rounded-xl border px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
              active
                ? "border-primary/20 bg-primary/10 text-primary-soft"
                : "border-transparent text-text-muted hover:bg-surface-elevated hover:text-text",
            )}
          >
            <span aria-hidden="true" className="grid w-5 shrink-0 place-items-center text-base leading-none">{tab.icon}</span>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <header className="flex shrink-0 items-center gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6 md:hidden">
        {homeLink}
        {identity}
        {hasMenu && (
          <button
            ref={menuButton}
            type="button"
            aria-label="Mở menu"
            aria-controls={menuId}
            aria-expanded={isMenuOpen}
            onClick={() => setMenuOpen(true)}
            className={clsx(iconButtonClass, "ml-auto")}
          >
            <span aria-hidden="true">☰</span>
          </button>
        )}
      </header>

      {hasMenu && (
        <>
          {isMenuOpen && (
            <div className="absolute inset-0 z-40 bg-black/50 md:hidden" onClick={closeMenu} />
          )}
          <div
            id={menuId}
            inert={!isMenuOpen}
            onKeyDown={(event) => { if (event.key === "Escape") closeMenu(); }}
            className={clsx(
              "absolute inset-y-0 right-0 z-50 flex w-[min(85%,20rem)] flex-col border-l border-border bg-surface shadow-xl transition-transform duration-200 motion-reduce:transition-none md:hidden",
              isMenuOpen ? "translate-x-0" : "translate-x-full",
            )}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
              {identity}
              <button ref={closeButton} type="button" onClick={closeMenu} aria-label="Đóng menu" className={iconButtonClass}>
                <span aria-hidden="true">×</span>
              </button>
            </div>
            {navigation}
          </div>
        </>
      )}

      <aside className="hidden w-56 shrink-0 flex-col border-r border-border bg-surface md:flex">
        <div className="flex shrink-0 flex-col items-start gap-4 border-b border-border p-4">
          {homeLink}
          {identity}
        </div>
        {navigation}
      </aside>
    </>
  );
}
