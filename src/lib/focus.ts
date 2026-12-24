// Dùng chung cho Pomodoro và bảng xếp hạng của app Focus.

export type LeaderboardPeriod = "week" | "month" | "all";

export interface LeaderboardEntry {
  userId: string;
  name: string;
  focusSeconds: number;
  streak: number;
  bestStreak: number;
}

export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const sec = totalSeconds % 60;
  if (h > 0) return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`;
  if (m > 0) return sec === 0 ? `${m} phút` : `${m} phút ${sec} giây`;
  return `${sec} giây`;
}

export function offsetDay(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekStart(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return offsetDay(date, -((weekday + 6) % 7));
}

// month: "YYYY-MM" → ngày đầu và cuối tháng.
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export function periodRange(period: LeaderboardPeriod, today: string): { from: string; to: string } {
  if (period === "week") {
    const from = weekStart(today);
    return { from, to: offsetDay(from, 6) };
  }
  if (period === "month") return monthRange(today.slice(0, 7));
  return { from: "0001-01-01", to: "9999-12-31" };
}
