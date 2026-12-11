export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { badRequest, readBody, withUser } from "@/lib/api";
import { setSharedCheckin } from "@/lib/data/shared-tasks";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const { checked } = await readBody(req);
    if (typeof checked !== "boolean") return badRequest("Dữ liệu không hợp lệ");
    const result = await setSharedCheckin(id, user.id, checked);
    return result === "closed" ? badRequest("Đã quá giờ điểm danh hôm nay") : result;
  });
}
