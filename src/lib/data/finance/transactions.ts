import { createAdminClient } from "@/lib/supabase/admin";
import { listExpenses } from "@/lib/data/finance/expenses";
import { listIncomes } from "@/lib/data/finance/incomes";
import type { DateRange } from "@/lib/finance/date";
import { PAGE_SIZE } from "@/lib/finance/pagination";
import type { Transaction, TransactionKind, TransactionPage } from "@/lib/finance/types";

async function countRows(table: "expenses" | "incomes", userId: string, range?: DateRange): Promise<number> {
  let query = createAdminClient()
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (range) {
    query = query.gte("created_at", range.from.toISOString()).lt("created_at", range.to.toISOString());
  }

  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

function newestFirst(a: Transaction, b: Transaction): number {
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

export async function listTransactionPage(
  userId: string,
  kind: "all" | TransactionKind,
  requestedPage: number,
  range?: DateRange
): Promise<TransactionPage> {
  const [expenseCount, incomeCount] = await Promise.all([
    kind === "income" ? 0 : countRows("expenses", userId, range),
    kind === "expense" ? 0 : countRows("incomes", userId, range),
  ]);
  const totalPages = Math.max(1, Math.ceil((expenseCount + incomeCount) / PAGE_SIZE));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const start = (page - 1) * PAGE_SIZE;

  // Chỉ một loại thì đọc đúng trang cần xem. Xem tất cả thì phải trộn hai bảng
  // theo thời gian, nên đọc từ đầu mỗi bảng tới hết trang này rồi mới cắt.
  const rowWindow = kind === "all" ? { offset: 0, limit: start + PAGE_SIZE } : { offset: start, limit: PAGE_SIZE };
  const [expenses, incomes] = await Promise.all([
    kind === "income" ? [] : listExpenses(userId, range, rowWindow),
    kind === "expense" ? [] : listIncomes(userId, range, rowWindow),
  ]);
  const merged: Transaction[] = [
    ...expenses.map((e) => ({ ...e, kind: "expense" as const })),
    ...incomes.map((i) => ({ ...i, kind: "income" as const })),
  ].sort(newestFirst);

  return {
    items: kind === "all" ? merged.slice(start, start + PAGE_SIZE) : merged,
    page,
    totalPages,
  };
}
