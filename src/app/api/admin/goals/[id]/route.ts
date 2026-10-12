export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { adminGetGoalDetail, adminUpdateGoal } from "@/lib/data/goals";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }

  const { id } = await params;
  const detail = await adminGetGoalDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "Không tìm thấy mục tiêu này" }, { status: 404 });
  }
  return NextResponse.json(detail);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const name = body.name !== undefined ? String(body.name).trim() : undefined;
  const durationDays = body.durationDays !== undefined ? Number(body.durationDays) : undefined;
  const penaltyAmount = body.penaltyAmount !== undefined ? Number(body.penaltyAmount) : undefined;

  if (name !== undefined && !name) {
    return NextResponse.json({ error: "Tên không được để trống" }, { status: 400 });
  }
  if (durationDays !== undefined && (!Number.isFinite(durationDays) || durationDays <= 0)) {
    return NextResponse.json({ error: "Số ngày phải lớn hơn 0" }, { status: 400 });
  }
  if (penaltyAmount !== undefined && (!Number.isFinite(penaltyAmount) || penaltyAmount < 0)) {
    return NextResponse.json({ error: "Mức phạt không hợp lệ" }, { status: 400 });
  }

  try {
    await adminUpdateGoal(id, { name, durationDays, penaltyAmount });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Cập nhật mục tiêu (admin) thất bại:", err);
    return NextResponse.json({ error: "Cập nhật thất bại" }, { status: 500 });
  }
}
