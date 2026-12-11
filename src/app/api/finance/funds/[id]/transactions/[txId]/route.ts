export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withUser } from "@/lib/api";
import { deleteFundTransaction } from "@/lib/data/finance/funds";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; txId: string }> }) {
  return withUser(async (user) => {
    const { id, txId } = await params;
    return deleteFundTransaction(id, user.id, txId);
  });
}
