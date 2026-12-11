import { NextResponse } from "next/server";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import type { FundFields } from "@/lib/finance/types";
import type { TaskFields } from "@/lib/habits";

// Khung chung cho API: bắt buộc đăng nhập và gom xử lý lỗi. Handler trả về
// false nghĩa là không tìm thấy hoặc không có quyền.
export async function withUser(
  handler: (user: CurrentUser) => Promise<NextResponse | boolean>
): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 401 });
  try {
    const result = await handler(user);
    if (result instanceof NextResponse) return result;
    return result
      ? NextResponse.json({ success: true })
      : NextResponse.json({ error: "Không tìm thấy hoặc bạn không có quyền" }, { status: 404 });
  } catch (err) {
    console.error("API lỗi:", err);
    return NextResponse.json({ error: "Có lỗi xảy ra, vui lòng thử lại" }, { status: 500 });
  }
}

export function badRequest(error: string): NextResponse {
  return NextResponse.json({ error }, { status: 400 });
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  return body && typeof body === "object" ? body : {};
}

export function parseTaskFields(body: Record<string, unknown>): TaskFields | null {
  const title = parseTitle(body.title);
  const { checkTime, windowMinutes } = body;
  if (!title) return null;
  if (typeof checkTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(checkTime)) return null;
  if (typeof windowMinutes !== "number" || !Number.isInteger(windowMinutes) || windowMinutes < 0 || windowMinutes > 720) {
    return null;
  }
  return { title, checkTime, windowMinutes };
}

export function parseFundFields(body: Record<string, unknown>): FundFields | null {
  const name = parseTitle(body.name);
  if (!name) return null;
  return { name, note: typeof body.note === "string" ? body.note.trim().slice(0, 500) || null : null };
}

function parseTitle(value: unknown): string | null {
  const title = typeof value === "string" ? value.trim() : "";
  return title && title.length <= 100 ? title : null;
}

export function parseIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string"))] : [];
}
