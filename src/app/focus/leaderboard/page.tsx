import type { Metadata } from "next";
import { connection } from "next/server";
import { AppPage } from "@/components/AppPage";
import { vnTodayISO } from "@/lib/date";
import Leaderboard from "./leaderboard";

export const metadata: Metadata = {
  title: "Bảng xếp hạng | Focus | TJDiscipline",
};

export default async function LeaderboardPage() {
  await connection();

  return (
    <AppPage width="standard">
      <Leaderboard today={vnTodayISO()} />
    </AppPage>
  );
}
