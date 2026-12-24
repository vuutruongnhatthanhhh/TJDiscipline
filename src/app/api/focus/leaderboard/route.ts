export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { withUser } from "@/lib/api";
import { userNames } from "@/lib/data/membership";
import { periodRange, type LeaderboardEntry, type LeaderboardPeriod } from "@/lib/focus";
import { vnTodayISO } from "@/lib/date";
import { createAdminClient } from "@/lib/supabase/admin";

const periods: LeaderboardPeriod[] = ["week", "month", "all"];

export async function GET(req: Request) {
  return withUser(async (user) => {
    const param = new URL(req.url).searchParams.get("period") as LeaderboardPeriod;
    const period = periods.includes(param) ? param : "week";
    const { from, to } = periodRange(period, vnTodayISO());

    const [{ data, error }, names] = await Promise.all([
      createAdminClient().rpc("get_focus_leaderboard", { from_date: from, to_date: to }),
      userNames(),
    ]);
    if (error) throw error;

    const rows = (data ?? []) as {
      user_id: string;
      focus_seconds: number;
      streak_current: number;
      streak_best: number;
    }[];
    // Người đã bị chặn / không còn tồn tại không có tên nên bị loại khỏi bảng.
    const entries: LeaderboardEntry[] = rows
      .filter((r) => names.has(r.user_id) && (r.focus_seconds > 0 || r.streak_current > 0))
      .map((r) => ({
        userId: r.user_id,
        name: names.get(r.user_id)!,
        focusSeconds: r.focus_seconds,
        streak: r.streak_current,
        bestStreak: r.streak_best,
      }));

    return NextResponse.json({ entries, me: user.id });
  });
}
