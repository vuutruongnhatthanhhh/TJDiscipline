import { createAdminClient } from "@/lib/supabase/admin";
import { fetchRows } from "@/lib/data/finance/fetch-rows";
import type { Investment, InvestmentKind, InvestmentTransaction } from "@/lib/finance/types";

interface InvestmentRow {
  id: string;
  kind: InvestmentKind;
  name: string;
  note: string | null;
  current_value: number | null;
  current_value_at: string | null;
  created_at: string;
}

interface TransactionRow {
  id: string;
  investment_id: string;
  type: "deposit" | "withdraw";
  amount: number;
  note: string | null;
  created_at: string;
}

function mapTransaction(row: TransactionRow): InvestmentTransaction {
  return {
    id: row.id,
    investmentId: row.investment_id,
    type: row.type,
    amount: Number(row.amount),
    note: row.note,
    createdAt: row.created_at,
  };
}

function sumOf(transactions: TransactionRow[], type: TransactionRow["type"]): number {
  return transactions.filter((t) => t.type === type).reduce((sum, t) => sum + Number(t.amount), 0);
}

// Số tiền hiện tại = số người dùng nhập lần cuối, cộng/trừ các lần nạp/rút sau
// đó. Nhờ vậy nạp thêm tiền không bị hiểu nhầm thành lỗ.
function currentValueOf(row: InvestmentRow, transactions: TransactionRow[]): number | null {
  if (row.kind !== "invest" || row.current_value === null || row.current_value_at === null) return null;
  const enteredAt = new Date(row.current_value_at).getTime();
  const later = transactions.filter((t) => new Date(t.created_at).getTime() > enteredAt);
  return Math.max(0, Number(row.current_value) + sumOf(later, "deposit") - sumOf(later, "withdraw"));
}

function mapInvestment(row: InvestmentRow, transactions: TransactionRow[]): Investment {
  const totalDeposit = sumOf(transactions, "deposit");
  const totalWithdraw = sumOf(transactions, "withdraw");
  const currentValue = currentValueOf(row, transactions);
  let profit: number | null = null;
  if (row.kind === "startup") profit = totalWithdraw - totalDeposit;
  else if (currentValue !== null) profit = currentValue + totalWithdraw - totalDeposit;

  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    note: row.note,
    totalDeposit,
    totalWithdraw,
    currentValue,
    currentValueAt: row.current_value_at,
    profit,
    createdAt: row.created_at,
  };
}

export async function listInvestments(userId: string): Promise<Investment[]> {
  const admin = createAdminClient();
  const [investmentRows, transactionRows] = await Promise.all([
    fetchRows<InvestmentRow>((from, to) =>
      admin
        .from("investments")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
    ),
    fetchRows<TransactionRow>((from, to) =>
      admin.from("investment_transactions").select("*").eq("user_id", userId).order("id").range(from, to)
    ),
  ]);

  const byInvestment = new Map<string, TransactionRow[]>();
  for (const tx of transactionRows) {
    const list = byInvestment.get(tx.investment_id) ?? [];
    list.push(tx);
    byInvestment.set(tx.investment_id, list);
  }

  return investmentRows.map((row) => mapInvestment(row, byInvestment.get(row.id) ?? []));
}

export interface InvestmentInput {
  kind: InvestmentKind;
  name: string;
  note: string | null;
}

export async function createInvestment(userId: string, input: InvestmentInput): Promise<string> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("investments")
    .insert({ user_id: userId, kind: input.kind, name: input.name, note: input.note })
    .select("id")
    .single();
  if (error || !data) throw error ?? new Error("Tạo khoản đầu tư thất bại");
  return data.id as string;
}

export async function updateInvestment(userId: string, id: string, input: InvestmentInput): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("investments")
    .update({ kind: input.kind, name: input.name, note: input.note })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function setInvestmentValue(userId: string, id: string, value: number): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("investments")
    .update({ current_value: value, current_value_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("kind", "invest")
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

export async function deleteInvestment(userId: string, id: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from("investments").delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
}

export interface InvestmentDetail {
  investment: Investment;
  transactions: InvestmentTransaction[];
}

export async function getInvestmentDetail(userId: string, id: string): Promise<InvestmentDetail | null> {
  const admin = createAdminClient();
  const { data: investmentRow } = await admin
    .from("investments")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!investmentRow) return null;

  const transactions = await fetchRows<TransactionRow>((from, to) =>
    admin
      .from("investment_transactions")
      .select("*")
      .eq("investment_id", id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  );
  return {
    investment: mapInvestment(investmentRow as InvestmentRow, transactions),
    transactions: transactions.map(mapTransaction),
  };
}

export async function addInvestmentTransaction(
  userId: string,
  investmentId: string,
  type: "deposit" | "withdraw",
  amount: number,
  note: string | null
): Promise<void> {
  const admin = createAdminClient();
  const detail = await getInvestmentDetail(userId, investmentId);
  if (!detail) throw new Error("Không tìm thấy khoản đầu tư này");

  // Startup thì tiền về bao nhiêu cũng được, có thể nhiều hơn vốn.
  if (type === "withdraw" && detail.investment.kind === "invest") {
    const { currentValue, totalDeposit, totalWithdraw } = detail.investment;
    if (amount > (currentValue ?? totalDeposit - totalWithdraw)) {
      throw new Error("Số tiền rút vượt quá số tiền hiện tại. Hãy cập nhật số tiền hiện tại trước.");
    }
  }

  const { error } = await admin.from("investment_transactions").insert({
    investment_id: investmentId,
    user_id: userId,
    type,
    amount,
    note,
  });
  if (error) throw error;
}

export async function deleteInvestmentTransaction(userId: string, transactionId: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("investment_transactions")
    .delete()
    .eq("id", transactionId)
    .eq("user_id", userId);
  if (error) throw error;
}
