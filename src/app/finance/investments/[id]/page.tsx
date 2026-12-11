"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import clsx from "clsx";
import Modal from "@/components/Modal";
import AmountForm from "@/components/finance/AmountForm";
import InvestmentForm, { type InvestmentFields } from "@/components/finance/InvestmentForm";
import Pagination from "@/components/finance/Pagination";
import ProfitText from "@/components/finance/ProfitText";
import Skeleton from "@/components/Skeleton";
import { trySend } from "@/lib/api-client";
import { PAGE_SIZE } from "@/lib/finance/pagination";
import { fetchJson, formatCurrency, formatDateTime } from "@/lib/finance/utils";
import type { Investment, InvestmentKind, InvestmentTransaction } from "@/lib/finance/types";

type TxType = InvestmentTransaction["type"];
type Dialog = TxType | "value" | "edit";

const LABELS: Record<InvestmentKind, Record<TxType, string>> = {
  invest: { deposit: "Nạp tiền", withdraw: "Rút tiền" },
  startup: { deposit: "Góp vốn", withdraw: "Tiền về" },
};
export default function InvestmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const api = `/api/finance/investments/${id}`;

  const [investment, setInvestment] = useState<Investment | null>(null);
  const [transactions, setTransactions] = useState<InvestmentTransaction[] | null>(null);
  const [page, setPage] = useState(1);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  async function load() {
    try {
      const res = await fetchJson(api);
      setInvestment(res.investment);
      setTransactions(res.transactions ?? []);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Lưu từ hộp thoại: thành công thì đóng và tải lại, lỗi thì trả về để hiện trong form.
  async function save(url: string, method: string, body: unknown): Promise<string | null> {
    const error = await trySend(url, method, body);
    if (error) return error;
    setDialog(null);
    setPage(1);
    load();
    return null;
  }

  if (loadError) {
    return (
      <div className="flex flex-col gap-4 px-5 pt-6 md:mx-auto md:max-w-2xl md:px-10 md:pt-10">
        <p className="rounded-2xl bg-expense/15 px-4 py-3 text-sm text-expense-soft">Không tải được khoản đầu tư này.</p>
        <Link href="/finance/investments" className="text-sm font-bold text-primary-soft">
          ← Quay lại danh sách
        </Link>
      </div>
    );
  }

  if (!investment || !transactions) {
    return (
      <div className="flex flex-col gap-4 px-5 pt-6 md:mx-auto md:max-w-2xl md:px-10 md:pt-10">
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-48 rounded-3xl" />
      </div>
    );
  }

  const isStartup = investment.kind === "startup";
  const labels = LABELS[investment.kind];
  const listHref = isStartup ? "/finance/investments?tab=startup" : "/finance/investments";
  const totalPages = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  // Xoá giao dịch cuối của trang cuối thì lùi về trang còn dữ liệu.
  const currentPage = Math.min(page, totalPages);
  const pageTransactions = transactions.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  async function handleDeleteTransaction(tx: InvestmentTransaction) {
    if (!confirm(`Xoá giao dịch ${labels[tx.type]} ${formatCurrency(tx.amount)}?`)) return;
    setActionError(await trySend(`${api}/transactions/${tx.id}`, "DELETE"));
    load();
  }

  async function handleDelete() {
    if (!confirm(`Xoá "${investment?.name}"? Toàn bộ lịch sử giao dịch sẽ bị xoá.`)) return;
    const error = await trySend(api, "DELETE");
    if (error) setActionError(error);
    else router.push(listHref);
  }

  return (
    <div className="flex flex-col gap-6 px-5 pt-6 md:mx-auto md:max-w-2xl md:px-10 md:pt-10">
      <Link href={listHref} className="text-sm font-bold text-primary-soft">
        ← {isStartup ? "Danh sách startup" : "Danh sách khoản đầu tư"}
      </Link>

      {actionError && <p className="rounded-2xl bg-expense/15 px-4 py-3 text-sm text-expense-soft">{actionError}</p>}

      <div className="flex flex-col gap-4 rounded-3xl bg-surface p-5 ring-1 ring-border">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold wrap-anywhere text-text">
              {isStartup ? "🚀" : "📈"} {investment.name}
            </h1>
            {investment.note && <p className="mt-1 text-sm wrap-anywhere text-text-muted">{investment.note}</p>}
          </div>
          <div className="flex shrink-0 gap-3 text-lg">
            <button onClick={() => setDialog("edit")} aria-label="Sửa">
              ✏️
            </button>
            <button onClick={handleDelete} aria-label="Xoá">
              🗑️
            </button>
          </div>
        </div>

        {isStartup ? <StartupSummary investment={investment} /> : <InvestSummary investment={investment} />}

        {!isStartup && (
          <button
            onClick={() => setDialog("value")}
            className="rounded-2xl bg-linear-to-br from-invest to-invest-dark py-3 font-display font-bold text-[#2a1a00]"
          >
            Cập nhật số tiền hiện tại
          </button>
        )}
        {/* Startup: góp vốn là tiền ra, tiền về là tiền vào. */}
        <div className="flex gap-2">
          {(["deposit", "withdraw"] as const).map((type) => (
            <button
              key={type}
              onClick={() => setDialog(type)}
              className={clsx(
                "flex-1 rounded-2xl py-3 font-display font-bold",
                (type === "withdraw") === isStartup
                  ? "bg-linear-to-br from-income to-income-dark text-[#06231f]"
                  : "bg-linear-to-br from-expense to-expense-dark text-[#2a0a10]"
              )}
            >
              + {labels[type]}
            </button>
          ))}
        </div>
      </div>

      <Modal open={dialog === "deposit" || dialog === "withdraw"} onClose={() => setDialog(null)} title={dialog === "withdraw" ? labels.withdraw : labels.deposit}>
        <AmountForm
          withNote
          onSubmit={(amount, note) => save(`${api}/transactions`, "POST", { type: dialog, amount, note })}
        />
      </Modal>

      <Modal open={dialog === "value"} onClose={() => setDialog(null)} title="Số tiền hiện tại">
        <AmountForm
          allowZero
          initial={investment.currentValue ?? undefined}
          onSubmit={(value) => save(`${api}/value`, "PUT", { value })}
        />
      </Modal>

      <Modal open={dialog === "edit"} onClose={() => setDialog(null)} title="Sửa">
        <InvestmentForm
          initial={{ kind: investment.kind, name: investment.name, note: investment.note }}
          submitLabel="Lưu"
          onCancel={() => setDialog(null)}
          onSubmit={(fields: InvestmentFields) => save(api, "PATCH", fields)}
        />
      </Modal>

      <section className="flex flex-col gap-3">
        <p className="font-display text-sm font-bold text-text-muted">
          {isStartup ? "Lịch sử vốn và tiền về" : "Lịch sử nạp / rút tiền"}
        </p>
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-3xl bg-surface p-8 text-center ring-1 ring-border">
            <p className="text-3xl">🧾</p>
            <p className="font-display font-bold text-text">Chưa có giao dịch nào</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2 rounded-3xl bg-surface p-2 ring-1 ring-border">
            {pageTransactions.map((tx) => {
              const positive = (tx.type === "withdraw") === isStartup;
              return (
                <div key={tx.id} className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-lg">
                    {tx.type === "deposit" ? "⬆️" : "⬇️"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-text">
                      {labels[tx.type]}
                      {tx.note ? ` · ${tx.note}` : ""}
                    </p>
                    <p className="text-xs text-text-faint">{formatDateTime(tx.createdAt)}</p>
                  </div>
                  <p className={clsx("shrink-0 text-sm font-bold", positive ? "text-income-soft" : "text-expense-soft")}>
                    {positive ? "+" : "-"}
                    {formatCurrency(tx.amount)}
                  </p>
                  <button
                    onClick={() => handleDeleteTransaction(tx)}
                    aria-label="Xoá giao dịch"
                    className="shrink-0 text-sm text-text-faint hover:text-expense-soft"
                  >
                    🗑️
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <Pagination page={currentPage} totalPages={totalPages} onChange={setPage} />
      </section>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="font-display text-lg font-bold text-text tabular-nums">{value}</dd>
    </div>
  );
}

function InvestSummary({ investment }: { investment: Investment }) {
  const { currentValue, currentValueAt, profit, totalDeposit, totalWithdraw } = investment;

  return (
    <>
      <div>
        <p className="text-sm text-text-muted">Số tiền hiện tại</p>
        {currentValue === null || profit === null ? (
          <p className="mt-1 text-sm text-text-faint">Chưa nhập. Cập nhật số tiền hiện tại để biết lãi hay lỗ.</p>
        ) : (
          <>
            <p className="font-display text-2xl font-bold text-invest-soft">{formatCurrency(currentValue)}</p>
            <ProfitText profit={profit} capital={totalDeposit} />
            {currentValueAt && (
              <p className="mt-1 text-xs text-text-faint">Cập nhật lúc {formatDateTime(currentValueAt)}</p>
            )}
          </>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-4 border-t border-border pt-4">
        <Figure label="Đã nạp" value={formatCurrency(totalDeposit)} />
        <Figure label="Đã rút" value={formatCurrency(totalWithdraw)} />
      </dl>
    </>
  );
}

function StartupSummary({ investment }: { investment: Investment }) {
  const { totalDeposit, totalWithdraw } = investment;
  const profit = totalWithdraw - totalDeposit;
  const recovered = totalDeposit > 0 ? Math.floor((totalWithdraw / totalDeposit) * 100) : 0;

  return (
    <>
      <dl className="grid grid-cols-2 gap-4">
        <Figure label="Vốn" value={formatCurrency(totalDeposit)} />
        <Figure label="Tiền về" value={formatCurrency(totalWithdraw)} />
      </dl>
      <div className="border-t border-border pt-4">
        <ProfitText profit={profit} capital={totalDeposit} className="font-display text-xl" />
        {totalDeposit > 0 && (
          <>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-background">
              <div
                className={clsx("h-full rounded-full", profit >= 0 ? "bg-income" : "bg-invest")}
                style={{ width: `${Math.min(100, recovered)}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-text-muted">
              {profit >= 0 ? `Đã hoàn vốn (${recovered}%)` : `Đã thu hồi ${recovered}% vốn, còn ${formatCurrency(-profit)} nữa là hoà vốn`}
            </p>
          </>
        )}
      </div>
    </>
  );
}
