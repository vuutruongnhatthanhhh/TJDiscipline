import type { ReactNode } from "react";
import clsx from "clsx";

const pageWidths = {
  full: "max-w-[110rem]",
  wide: "max-w-6xl",
  standard: "max-w-4xl",
  narrow: "max-w-3xl",
};

export function AppPage({ width = "wide", children }: {
  width?: keyof typeof pageWidths;
  children: ReactNode;
}) {
  return (
    <div className={clsx("@container/page mx-auto flex w-full min-w-0 flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 lg:px-10 lg:py-9", pageWidths[width])}>
      {children}
    </div>
  );
}

export function AppPageHeader({ title, context, children }: {
  title: ReactNode;
  context?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4 sm:pb-5">
      <div className="min-w-0">
        <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight wrap-anywhere text-text sm:text-4xl">
          {title}
        </h1>
        {context && <p className="mt-1 text-sm wrap-anywhere text-text-muted">{context}</p>}
      </div>
      {children}
    </header>
  );
}
