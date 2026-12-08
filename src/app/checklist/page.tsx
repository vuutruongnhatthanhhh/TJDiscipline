import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { vnTodayISO } from "@/lib/date";
import Checklist from "./checklist";

export const metadata: Metadata = {
  title: "Checklist | TJDiscipline",
};

export default async function ChecklistPage() {
  await connection();

  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
      <header className="mb-7 sm:mb-9">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-md text-sm font-bold text-text-muted hover:text-text focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none"
        >
          <span aria-hidden="true">←</span> Trang chủ
        </Link>
        <h1 className="mt-4 font-display text-4xl leading-tight font-extrabold tracking-tight text-text sm:text-5xl">
          Checklist
        </h1>
      </header>
      <Checklist today={vnTodayISO()} />
    </main>
  );
}
