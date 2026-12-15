import type { Metadata } from "next";
import { connection } from "next/server";
import { currentTime } from "@/lib/date";
import GoalsBoard from "./goals-board";

export const metadata: Metadata = {
  title: "Điểm danh chung | TJDiscipline",
};

export default async function GoalsPage() {
  await connection();
  return <GoalsBoard initialNow={currentTime()} />;
}
