export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { adminUpdateTask } from "@/lib/data/goals";

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string; taskId: string }> }) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }

  const { taskId } = await params;
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const title = body.title !== undefined ? String(body.title).trim() : undefined;
  const checkTime = body.checkTime !== undefined ? String(body.checkTime) : undefined;
  const windowMinutes = body.windowMinutes !== undefined ? Number(body.windowMinutes) : undefined;
  const checkDays: unknown = body.checkDays;

  if (title !== undefined && !title) {
    return NextResponse.json({ error: "Tên việc không được để trống" }, { status: 400 });
  }
  if (checkTime !== undefined && !/^\d{2}:\d{2}$/.test(checkTime)) {
    return NextResponse.json({ error: "Giờ không hợp lệ" }, { status: 400 });
  }
  if (windowMinutes !== undefined && (!Number.isFinite(windowMinutes) || windowMinutes <= 0)) {
    return NextResponse.json({ error: "Thời gian linh hoạt không hợp lệ" }, { status: 400 });
  }
  if (
    checkDays !== undefined &&
    (!Array.isArray(checkDays) || checkDays.length === 0 || checkDays.some((d) => typeof d !== "number" || d < 0 || d > 6))
  ) {
    return NextResponse.json({ error: "Ngày trong tuần không hợp lệ" }, { status: 400 });
  }

  try {
    await adminUpdateTask(taskId, {
      title,
      checkTime,
      windowMinutes,
      checkDays: checkDays as number[] | undefined,
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Cập nhật việc (admin) thất bại:", err);
    return NextResponse.json({ error: "Cập nhật thất bại" }, { status: 500 });
  }
}
