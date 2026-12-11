export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { badRequest, parseIds, parseTaskFields, readBody, withUser } from "@/lib/api";
import { createSharedTask, listSharedTasks } from "@/lib/data/shared-tasks";

export async function GET() {
  return withUser(async (user) => NextResponse.json({ myId: user.id, tasks: await listSharedTasks(user.id) }));
}

export async function POST(req: NextRequest) {
  return withUser(async (user) => {
    const body = await readBody(req);
    const fields = parseTaskFields(body);
    if (!fields) return badRequest("Vui lòng nhập tên, giờ và thời gian linh hoạt hợp lệ");
    const inviteIds = parseIds(body.inviteIds).filter((id) => id !== user.id);
    return NextResponse.json({ id: await createSharedTask(user.id, fields, inviteIds) });
  });
}
