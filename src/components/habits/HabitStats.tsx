import clsx from "clsx";
import { computeHabitStats, countMissedDays } from "@/lib/habits";

export default function HabitStats({
  dates,
  startDate,
  openDay,
}: {
  dates: string[];
  startDate: string;
  openDay: string;
}) {
  const { streak, best, total } = computeHabitStats(dates, openDay);
  const missed = countMissedDays(dates, startDate, openDay);

  return (
    <dl className="mt-4 mb-5 grid grid-cols-4 divide-x divide-border rounded-2xl bg-background-soft py-3 text-center">
      <Stat label="Streak" value={`🔥 ${streak}`} className={streak > 0 ? "text-gold" : "text-text"} />
      <Stat label="Kỷ lục" value={String(best)} />
      <Stat label="Tổng ngày" value={String(total)} />
      <Stat label="Đã lỡ" value={String(missed)} className={missed > 0 ? "text-sad-soft" : "text-text"} />
    </dl>
  );
}

function Stat({ label, value, className = "text-text" }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className={clsx("font-display text-xl font-bold tabular-nums", className)}>{value}</dd>
    </div>
  );
}
