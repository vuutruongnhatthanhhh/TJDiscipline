"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import clsx from "clsx";
import AmountForm from "@/components/finance/AmountForm";
import FundForm from "@/components/finance/FundForm";
import Pagination from "@/components/finance/Pagination";
import ConfirmModal from "@/components/habits/ConfirmModal";
import InviteForm from "@/components/InviteForm";
import Modal from "@/components/Modal";
import Skeleton from "@/components/Skeleton";
import { messageOf, sendJson, trySend } from "@/lib/api-client";
import { PAGE_SIZE } from "@/lib/finance/pagination";
import { formatCurrency, formatDateTime } from "@/lib/finance/utils";
import type { Fund, FundMember, FundTransaction } from "@/lib/finance/types";

const LABELS = { deposit: "Nạp quỹ", withdraw: "Chi quỹ" } as const;
const smallButtonClass =
  "shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-text-muted ring-1 ring-border hover:bg-surface-elevated";

interface Detail {
  myId: string;
  fund: Fund;
  transactions: FundTransaction[];
}

type Dialog =
  | { type: "deposit" | "withdraw" | "edit" | "invite" }
  | { type: "deleteFund" | "leave" }
  | { type: "removeMember"; member: FundMember }
  | { type: "deleteTransaction"; transaction: FundTransaction };

export default function FundDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const api = `/api/finance/funds/${id}`;

  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    try {
      setDetail(await sendJson(api, "GET"));
    } catch (err) {
      setError(messageOf(err));
    }
  }, [api]);

  // Tải lại định kỳ để thấy giao dịch người khác vừa ghi.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const refresh = () => {
      if (!document.hidden) void load();
    };
    const timer = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  // Lưu từ form: thành công thì đóng và tải lại, lỗi thì trả về để hiện trong form.
  async function save(url: string, method: string, body: unknown): Promise<string | null> {
    const message = await trySend(url, method, body);
    if (message) return message;
    setDialog(null);
    setError(null);
    await load();
    return null;
  }

  // Thao tác không có form (xoá, rời, mời): lỗi hiện ở đầu trang.
  async function run(url: string, method: string, options: { body?: unknown; leavesPage?: boolean } = {}) {
    if (busy) return;
    setBusy(true);
    const message = await trySend(url, method, options.body);
    setBusy(false);
    setDialog(null);
    setError(message);
    if (message === null && options.leavesPage) router.push("/finance/funds");
    else await load();
  }

  if (!detail) {
    return (
      <div className="flex flex-col gap-4 px-5 pt-6 md:mx-auto md:max-w-2xl md:px-10 md:pt-10">
        <Link href="/finance/funds" className="text-sm font-bold text-primary-soft">
          ← Quỹ chung
        </Link>
        {error ? (
          <p className="rounded-2xl bg-expense/15 px-4 py-3 text-sm text-expense-soft">{error}</p>
        ) : (
          <>
            <Skeleton className="h-48 rounded-3xl" />
            <Skeleton className="h-48 rounded-3xl" />
          </>
        )}
      </div>
    );
  }

  const { myId, fund, transactions } = detail;
  const isOwner = fund.ownerId === myId;
  const totalPages = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageTransactions = transactions.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6 px-5 pt-6 md:mx-auto md:max-w-2xl md:px-10 md:pt-10">
      <Link href="/finance/funds" className="text-sm font-bold text-primary-soft">
        ← Quỹ chung
      </Link>

      {error && <p className="rounded-2xl bg-expense/15 px-4 py-3 text-sm text-expense-soft">{error}</p>}

      <section className="flex flex-col gap-4 rounded-3xl bg-surface p-5 ring-1 ring-border">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold wrap-anywhere text-text">🤝 {fund.name}</h1>
            {fund.note && <p className="mt-1 text-sm wrap-anywhere text-text-muted">{fund.note}</p>}
          </div>
          {isOwner ? (
            <div className="flex shrink-0 gap-3 text-lg">
              <button onClick={() => setDialog({ type: "edit" })} aria-label="Sửa quỹ">
                ✏️
              </button>
              <button onClick={() => setDialog({ type: "deleteFund" })} aria-label="Xoá quỹ">
                🗑️
              </button>
            </div>
          ) : (
            <button onClick={() => setDialog({ type: "leave" })} className={smallButtonClass}>
              Rời quỹ
            </button>
          )}
        </div>

        <div>
          <p className="text-sm text-text-muted">Số dư quỹ</p>
          <p className="font-display text-3xl font-bold text-primary-soft tabular-nums">
            {formatCurrency(fund.totalDeposit - fund.totalWithdraw)}
          </p>
          <p className="mt-1 text-sm text-text-muted">
            Đã nạp {formatCurrency(fund.totalDeposit)} · Đã chi {formatCurrency(fund.totalWithdraw)}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setDialog({ type: "deposit" })}
            className="flex-1 rounded-2xl bg-linear-to-br from-income to-income-dark py-3 font-display font-bold text-[#06231f]"
          >
            + Nạp quỹ
          </button>
          <button
            onClick={() => setDialog({ type: "withdraw" })}
            className="flex-1 rounded-2xl bg-linear-to-br from-expense to-expense-dark py-3 font-display font-bold text-[#2a0a10]"
          >
            − Chi quỹ
          </button>
        </div>
      </section>

      <section className="rounded-3xl bg-surface p-5 ring-1 ring-border">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-text">Thành viên</h2>
          {isOwner && (
            <button onClick={() => setDialog({ type: "invite" })} className={smallButtonClass}>
              + Mời
            </button>
          )}
        </div>
        <MemberList
          fund={fund}
          transactions={transactions}
          myId={myId}
          onRemove={isOwner ? (member) => setDialog({ type: "removeMember", member }) : undefined}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-sm font-bold text-text-muted">Lịch sử giao dịch chung</h2>
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-3xl bg-surface p-8 text-center ring-1 ring-border">
            <p className="text-3xl">🧾</p>
            <p className="font-display font-bold text-text">Chưa có giao dịch nào</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2 rounded-3xl bg-surface p-2 ring-1 ring-border">
            {pageTransactions.map((tx) => (
              <li key={tx.id} className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
                <span
                  aria-hidden="true"
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-background text-sm font-bold text-text-muted"
                >
                  {tx.userName.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold wrap-anywhere text-text">{tx.note || LABELS[tx.type]}</p>
                  <p className="text-xs text-text-muted">
                    {tx.userId === myId ? "Bạn" : tx.userName} {tx.type === "deposit" ? "nạp" : "chi"} ·{" "}
                    {formatDateTime(tx.createdAt)}
                  </p>
                </div>
                <p
                  className={clsx(
                    "shrink-0 text-sm font-bold tabular-nums",
                    tx.type === "deposit" ? "text-income-soft" : "text-expense-soft"
                  )}
                >
                  {tx.type === "deposit" ? "+" : "-"}
                  {formatCurrency(tx.amount)}
                </p>
                {/* Giữ chỗ để số tiền các dòng thẳng hàng. */}
                <span className="w-5 shrink-0">
                  {tx.userId === myId && (
                    <button
                      onClick={() => setDialog({ type: "deleteTransaction", transaction: tx })}
                      aria-label="Xoá giao dịch"
                      className="text-sm"
                    >
                      🗑️
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={currentPage} totalPages={totalPages} onChange={setPage} />
      </section>

      <Modal
        open={dialog?.type === "deposit" || dialog?.type === "withdraw"}
        onClose={() => setDialog(null)}
        title={dialog?.type === "withdraw" ? LABELS.withdraw : LABELS.deposit}
      >
        <AmountForm
          withNote
          onSubmit={(amount, note) => save(`${api}/transactions`, "POST", { type: dialog?.type, amount, note })}
        />
      </Modal>

      <Modal open={dialog?.type === "edit"} onClose={() => setDialog(null)} title="Sửa quỹ">
        <FundForm
          initial={fund}
          submitLabel="Lưu"
          onCancel={() => setDialog(null)}
          onSubmit={(fields) => save(api, "PATCH", fields)}
        />
      </Modal>

      <Modal open={dialog?.type === "invite"} onClose={() => setDialog(null)} title="Mời dùng chung quỹ">
        <InviteForm
          busy={busy}
          excludeIds={fund.members.map((m) => m.userId)}
          onSubmit={(userIds) => run(`${api}/members`, "POST", { body: { userIds } })}
        />
      </Modal>

      <ConfirmModal
        open={dialog?.type === "deleteFund"}
        title="Xoá quỹ?"
        confirmLabel="Xoá quỹ"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() => run(api, "DELETE", { leavesPage: true })}
      >
        Quỹ <b className="text-text">{fund.name}</b> cùng toàn bộ lịch sử giao dịch của{" "}
        <b className="text-text">tất cả mọi người</b> sẽ bị xoá, không khôi phục được.
      </ConfirmModal>

      <ConfirmModal
        open={dialog?.type === "leave"}
        title="Rời quỹ?"
        confirmLabel="Rời quỹ"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() => run(`${api}/members/${myId}`, "DELETE", { leavesPage: true })}
      >
        Bạn sẽ không xem được quỹ <b className="text-text">{fund.name}</b> nữa. Các giao dịch bạn đã ghi vẫn được giữ trong
        quỹ.
      </ConfirmModal>

      <ConfirmModal
        open={dialog?.type === "removeMember"}
        title="Bỏ người này khỏi quỹ?"
        confirmLabel="Bỏ khỏi quỹ"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() =>
          dialog?.type === "removeMember" && run(`${api}/members/${dialog.member.userId}`, "DELETE")
        }
      >
        <b className="text-text">{dialog?.type === "removeMember" && dialog.member.name}</b> sẽ không xem và dùng quỹ này được
        nữa. Các giao dịch họ đã ghi vẫn được giữ lại.
      </ConfirmModal>

      <ConfirmModal
        open={dialog?.type === "deleteTransaction"}
        title="Xoá giao dịch?"
        confirmLabel="Xoá giao dịch"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() =>
          dialog?.type === "deleteTransaction" && run(`${api}/transactions/${dialog.transaction.id}`, "DELETE")
        }
      >
        {dialog?.type === "deleteTransaction" && (
          <>
            {LABELS[dialog.transaction.type]} <b className="text-text">{formatCurrency(dialog.transaction.amount)}</b> sẽ bị
            xoá và số dư quỹ được tính lại.
          </>
        )}
      </ConfirmModal>
    </div>
  );
}

function MemberList({
  fund,
  transactions,
  myId,
  onRemove,
}: {
  fund: Fund;
  transactions: FundTransaction[];
  myId: string;
  onRemove?: (member: FundMember) => void;
}) {
  const totals = new Map<string, { deposit: number; withdraw: number }>();
  for (const tx of transactions) {
    if (!tx.userId) continue;
    const entry = totals.get(tx.userId) ?? { deposit: 0, withdraw: 0 };
    entry[tx.type] += tx.amount;
    totals.set(tx.userId, entry);
  }

  return (
    <ul className="flex flex-col gap-2">
      {fund.members.map((member) => {
        const total = totals.get(member.userId);
        return (
          <li key={member.userId} className="flex items-center gap-3 rounded-xl bg-background-soft px-3 py-2.5">
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-elevated text-sm font-bold text-text-muted"
            >
              {member.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-text">
                {member.name}
                {member.userId === myId && " (bạn)"}
              </p>
              <p className="text-xs text-text-muted">
                {member.status === "pending"
                  ? "Đang chờ nhận lời"
                  : `Đã nạp ${formatCurrency(total?.deposit ?? 0)} · Đã chi ${formatCurrency(total?.withdraw ?? 0)}`}
              </p>
            </div>
            {onRemove && member.userId !== myId && (
              <button
                type="button"
                onClick={() => onRemove(member)}
                aria-label={`Bỏ ${member.name} khỏi quỹ`}
                title="Bỏ khỏi quỹ"
                className="grid size-9 shrink-0 place-items-center rounded-full text-lg text-text-faint hover:bg-sad/15 hover:text-sad-soft"
              >
                <span aria-hidden="true">×</span>
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
