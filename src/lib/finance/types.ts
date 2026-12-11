export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string;
  createdAt: string;
}

export interface IncomeCategory {
  id: string;
  name: string;
  icon: string;
  createdAt: string;
}

export interface ExpenseEntry {
  id: string;
  categoryId: string | null;
  categoryName: string;
  categoryIcon: string;
  description: string | null;
  amount: number;
  createdAt: string;
}

export interface IncomeEntry {
  id: string;
  categoryId: string | null;
  categoryName: string;
  categoryIcon: string;
  description: string | null;
  amount: number;
  createdAt: string;
}

export type InvestmentKind = "invest" | "startup";

export interface Investment {
  id: string;
  kind: InvestmentKind;
  name: string;
  note: string | null;
  totalDeposit: number; // đầu tư: đã nạp, startup: vốn đã góp
  totalWithdraw: number; // đầu tư: đã rút, startup: tiền về
  currentValue: number | null; // chỉ cho đầu tư, null khi chưa nhập
  currentValueAt: string | null;
  profit: number | null; // null khi chưa đủ dữ liệu để tính
  createdAt: string;
}

export interface InvestmentTransaction {
  id: string;
  investmentId: string;
  type: "deposit" | "withdraw";
  amount: number;
  note: string | null;
  createdAt: string;
}

export interface CategoryBreakdown {
  categoryId: string | null;
  name: string;
  icon: string;
  total: number;
}

export interface StatsSummary {
  totalIncome: number;
  totalExpense: number;
  remaining: number;
  expenseByCategory: CategoryBreakdown[];
  incomeByCategory: CategoryBreakdown[];
}

export type TransactionKind = "expense" | "income";

export interface Transaction extends ExpenseEntry {
  kind: TransactionKind;
}

export interface TransactionPage {
  items: Transaction[];
  page: number;
  totalPages: number;
}

export interface FundFields {
  name: string;
  note: string | null;
}

export interface FundMember {
  userId: string;
  name: string;
  status: "pending" | "accepted";
}

export interface Fund extends FundFields {
  id: string;
  ownerId: string;
  totalDeposit: number;
  totalWithdraw: number;
  members: FundMember[];
}

export interface FundTransaction {
  id: string;
  userId: string | null; // null khi tài khoản đã bị xoá
  userName: string;
  type: "deposit" | "withdraw";
  amount: number;
  note: string | null;
  createdAt: string;
}
