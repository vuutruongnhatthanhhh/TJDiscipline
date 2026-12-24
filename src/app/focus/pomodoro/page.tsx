import type { Metadata } from "next";
import { connection } from "next/server";
import { AppPage } from "@/components/AppPage";
import { vnTodayISO } from "@/lib/date";
import Pomodoro from "./pomodoro";

export const metadata: Metadata = {
  title: "Pomodoro | Focus | TJDiscipline",
};

export default async function PomodoroPage() {
  await connection();

  return (
    <AppPage width="standard">
      <Pomodoro today={vnTodayISO()} />
    </AppPage>
  );
}
