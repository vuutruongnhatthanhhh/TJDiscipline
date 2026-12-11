export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withUser } from "@/lib/api";
import { removeSharedTaskMember } from "@/lib/data/shared-tasks";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; userId: string }> }) {
  return withUser(async (user) => {
    const { id, userId } = await params;
    return removeSharedTaskMember(id, user.id, userId);
  });
}
