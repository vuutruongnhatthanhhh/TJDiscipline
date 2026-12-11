import type { Metadata } from "next";
import { connection } from "next/server";
import { currentTime } from "@/lib/date";
import CheckInBoard from "./check-in-board";

export const metadata: Metadata = {
  title: "Điểm danh | TJDiscipline",
};

export default async function CheckInPage() {
  await connection();
  return <CheckInBoard initialNow={currentTime()} />;
}
