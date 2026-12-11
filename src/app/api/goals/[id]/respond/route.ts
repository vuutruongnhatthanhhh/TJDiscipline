export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { badRequest, readBody, withUser } from "@/lib/api";
import { respondToInvite } from "@/lib/data/shared-tasks";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const { accept } = await readBody(req);
    if (typeof accept !== "boolean") return badRequest("Dữ liệu không hợp lệ");
    return respondToInvite(id, user.id, accept);
  });
}
