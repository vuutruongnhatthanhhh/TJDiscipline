export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { badRequest, parseTaskFields, readBody, withUser } from "@/lib/api";
import { deleteSharedTask, updateSharedTask } from "@/lib/data/shared-tasks";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const fields = parseTaskFields(await readBody(req));
    if (!fields) return badRequest("Vui lòng nhập tên, giờ và thời gian linh hoạt hợp lệ");
    return updateSharedTask(id, user.id, fields);
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => deleteSharedTask((await params).id, user.id));
}
