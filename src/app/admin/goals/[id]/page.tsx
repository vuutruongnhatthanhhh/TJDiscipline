import Link from "next/link";
import { adminGetGoalDetail } from "@/lib/data/goals";
import { GoalAdminEditor } from "./goal-admin-editor";

export default async function AdminGoalEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await adminGetGoalDetail(id);

  if (!detail) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-surface p-10 text-center ring-1 ring-border">
        <p className="text-3xl">🙈</p>
        <p className="text-text-muted">Không tìm thấy mục tiêu này.</p>
        <Link href="/admin/goals" className="text-sm font-bold text-primary-soft">
          ← Về danh sách
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/goals" className="text-sm font-bold text-text-muted">
        ← Danh sách mục tiêu
      </Link>
      <GoalAdminEditor goalId={id} initial={detail} />
    </div>
  );
}
