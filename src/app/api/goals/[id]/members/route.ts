export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { badRequest, parseIds, readBody, withUser } from "@/lib/api";
import { inviteToSharedTask } from "@/lib/data/shared-tasks";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const userIds = parseIds((await readBody(req)).userIds);
    if (userIds.length === 0) return badRequest("Vui lòng chọn người để mời");
    return inviteToSharedTask(id, user.id, userIds);
  });
}
