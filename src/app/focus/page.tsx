import type { Metadata } from "next";
import { connection } from "next/server";
import { AppPage } from "@/components/AppPage";
import { vnTodayISO } from "@/lib/date";
import Checklist from "./checklist";

export const metadata: Metadata = {
  title: "To Do List | Focus | TJDiscipline",
};

export default async function ChecklistPage() {
  await connection();

  return (
    <AppPage width="full">
      <Checklist today={vnTodayISO()} />
    </AppPage>
  );
}
