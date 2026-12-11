import { createAdminClient } from "@/lib/supabase/admin";
import { fetchRows } from "@/lib/data/finance/fetch-rows";
import { membershipOf, userNames } from "@/lib/data/membership";
import type { Fund, FundFields, FundMember, FundTransaction } from "@/lib/finance/types";

const membership = membershipOf({
  table: "shared_funds",
  memberTable: "shared_fund_members",
  idColumn: "fund_id",
});

export const deleteFund = membership.remove;
export const inviteToFund = membership.invite;
export const removeFundMember = membership.removeMember;
export const respondToFundInvite = membership.respond;

interface FundRow extends Omit<Fund, "members"> {
  members: Omit<FundMember, "name">[];
}

interface TransactionRow {
  id: string;
  user_id: string | null;
  type: "deposit" | "withdraw";
  amount: number;
  note: string | null;
  created_at: string;
}

function isJoined(fund: FundRow, userId: string): boolean {
  return fund.members.some((m) => m.userId === userId && m.status === "accepted");
}

async function loadFundRows(userId: string): Promise<FundRow[]> {
  const { data, error } = await createAdminClient().rpc("get_shared_funds", { viewer: userId });
  if (error) throw error;
  return data as FundRow[];
}

function mapFund(fund: FundRow, userId: string, names: Map<string, string>): Fund {
  // Chưa nhận lời mời thì chưa xem được số tiền trong quỹ.
  const joined = isJoined(fund, userId);
  return {
    ...fund,
    totalDeposit: joined ? Number(fund.totalDeposit) : 0,
    totalWithdraw: joined ? Number(fund.totalWithdraw) : 0,
    members: fund.members.map((m) => ({ ...m, name: names.get(m.userId) ?? "Người dùng" })),
  };
}

export async function listFunds(userId: string): Promise<Fund[]> {
  const [rows, names] = await Promise.all([loadFundRows(userId), userNames()]);
  return rows.map((fund) => mapFund(fund, userId, names));
}

export async function getFundDetail(
  fundId: string,
  userId: string
): Promise<{ fund: Fund; transactions: FundTransaction[] } | null> {
  const [rows, names] = await Promise.all([loadFundRows(userId), userNames()]);
  const row = rows.find((f) => f.id === fundId);
  if (!row || !isJoined(row, userId)) return null;

  const admin = createAdminClient();
  const transactions = await fetchRows<TransactionRow>((from, to) =>
    admin
      .from("shared_fund_transactions")
      .select("id, user_id, type, amount, note, created_at")
      .eq("fund_id", fundId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  );

  return {
    fund: mapFund(row, userId, names),
    transactions: transactions.map((t) => ({
      id: t.id,
      userId: t.user_id,
      userName: (t.user_id && names.get(t.user_id)) || "Người dùng đã xoá",
      type: t.type,
      amount: Number(t.amount),
      note: t.note,
      createdAt: t.created_at,
    })),
  };
}

export async function createFund(ownerId: string, { name, note }: FundFields, inviteIds: string[]): Promise<string> {
  return membership.create(ownerId, { name, note }, inviteIds);
}

export async function updateFund(fundId: string, userId: string, { name, note }: FundFields): Promise<boolean> {
  return membership.update(fundId, userId, { name, note });
}

export async function addFundTransaction(
  fundId: string,
  userId: string,
  input: { type: "deposit" | "withdraw"; amount: number; note: string | null }
): Promise<"ok" | "not_found" | "insufficient"> {
  const { data, error } = await createAdminClient().rpc("add_fund_transaction", {
    target_fund: fundId,
    actor: userId,
    entry_type: input.type,
    entry_amount: input.amount,
    entry_note: input.note,
  });
  if (error) throw error;
  return data as "ok" | "not_found" | "insufficient";
}

// Ai ghi giao dịch nào thì chỉ người đó xoá được, khi vẫn còn trong quỹ.
export async function deleteFundTransaction(fundId: string, userId: string, transactionId: string): Promise<boolean> {
  const rows = await loadFundRows(userId);
  const fund = rows.find((f) => f.id === fundId);
  if (!fund || !isJoined(fund, userId)) return false;

  const { data, error } = await createAdminClient()
    .from("shared_fund_transactions")
    .delete()
    .eq("id", transactionId)
    .eq("fund_id", fundId)
    .eq("user_id", userId)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}
