import Link from "next/link";
import { adminListGoals } from "@/lib/data/goals";
import { isGoalDurationOver } from "@/lib/goals";

const STATUS_LABEL: Record<string, string> = {
  pending: "Đang chờ",
  active: "Đang diễn ra",
  declined: "Đã từ chối",
};

export default async function AdminGoalsPage() {
  const goals = await adminListGoals();

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-2xl bg-surface p-3 text-xs text-text-muted ring-1 ring-border">
        Sửa thông tin mục tiêu chung của người dùng — tên, số ngày, mức phạt, khung giờ từng việc, hoặc tick lại các
        lần lỡ thành đã điểm danh.
      </p>

      {goals.length === 0 ? (
        <p className="rounded-2xl bg-surface p-4 text-sm text-text-faint ring-1 ring-border">Chưa có mục tiêu nào.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {goals.map((g) => {
            const finished = g.status === "active" && g.startDate && isGoalDurationOver(g.startDate, g.durationDays);
            return (
              <Link
                key={g.id}
                href={`/admin/goals/${g.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 ring-1 ring-border transition-colors hover:bg-surface-elevated"
              >
                <div className="min-w-0">
                  <p className="truncate font-display font-bold text-text">{g.name}</p>
                  <p className="truncate text-xs text-text-muted">
                    {g.creatorName} &amp; {g.partnerName} • {g.durationDays} ngày •{" "}
                    {finished ? "Đã kết thúc" : STATUS_LABEL[g.status]}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-bold text-text-faint">Sửa →</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
