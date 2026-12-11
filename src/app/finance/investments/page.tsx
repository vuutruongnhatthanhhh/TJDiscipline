"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import Modal from "@/components/Modal";
import InvestmentForm, { type InvestmentFields } from "@/components/finance/InvestmentForm";
import ProfitText from "@/components/finance/ProfitText";
import Skeleton from "@/components/Skeleton";
import { fetchJson, formatCurrency } from "@/lib/finance/utils";
import type { Investment, InvestmentKind } from "@/lib/finance/types";

const TABS: { kind: InvestmentKind; label: string }[] = [
  { kind: "invest", label: "📈 Đầu tư" },
  { kind: "startup", label: "🚀 Startup" },
];

// Chưa nhập số tiền hiện tại thì tạm coi bằng số tiền còn trong khoản.
function valueOf(inv: Investment): number {
  return inv.currentValue ?? inv.totalDeposit - inv.totalWithdraw;
}

function sum(items: Investment[], pick: (inv: Investment) => number): number {
  return items.reduce((total, inv) => total + pick(inv), 0);
}

export default function InvestmentsPage() {
  const router = useRouter();
  const kind: InvestmentKind = useSearchParams().get("tab") === "startup" ? "startup" : "invest";
  const [investments, setInvestments] = useState<Investment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  async function load() {
    try {
      const res = await fetchJson("/api/finance/investments");
      setInvestments(res.investments ?? []);
      setError(null);
    } catch {
      setError("Không tải được danh sách khoản đầu tư.");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  function showTab(next: InvestmentKind) {
    router.replace(next === "startup" ? "/finance/investments?tab=startup" : "/finance/investments");
  }

  async function handleCreate(fields: InvestmentFields): Promise<string | null> {
    const res = await fetch("/api/finance/investments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return data.error ?? "Có lỗi xảy ra, vui lòng thử lại";
    }
    setModalOpen(false);
    showTab(fields.kind);
    load();
    return null;
  }

  const items = investments?.filter((inv) => inv.kind === kind) ?? null;

  return (
    <div className="flex flex-col gap-6 px-5 pt-6 md:mx-auto md:max-w-3xl md:px-10 md:pt-10">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-text">Đầu tư</h1>
        <button
          onClick={() => setModalOpen(true)}
          className="shrink-0 rounded-2xl bg-linear-to-br from-invest to-invest-dark px-4 py-2.5 text-sm font-display font-bold text-[#2a1a00] shadow-lg shadow-invest/30"
        >
          + Tạo mới
        </button>
      </header>

      <div className="flex gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            aria-pressed={kind === tab.kind}
            onClick={() => showTab(tab.kind)}
            className={clsx(
              "flex-1 rounded-xl py-2.5 text-sm font-bold transition-colors",
              kind === tab.kind ? "bg-invest/20 text-invest-soft" : "bg-surface text-text-faint ring-1 ring-border"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <p className="rounded-2xl bg-expense/15 px-4 py-3 text-sm text-expense-soft">{error}</p>}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={kind === "startup" ? "Tạo startup" : "Tạo khoản đầu tư"}
      >
        <InvestmentForm
          initial={{ kind, name: "", note: null }}
          submitLabel="Tạo mới"
          onCancel={() => setModalOpen(false)}
          onSubmit={handleCreate}
        />
      </Modal>

      {!items ? (
        !error && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Skeleton className="h-28 rounded-3xl" />
            <Skeleton className="h-28 rounded-3xl" />
          </div>
        )
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl bg-surface p-8 text-center ring-1 ring-border">
          <p className="text-3xl">{kind === "startup" ? "🚀" : "📈"}</p>
          <p className="font-display font-bold text-text">
            {kind === "startup" ? "Chưa có startup nào" : "Chưa có khoản đầu tư nào"}
          </p>
          <p className="text-sm text-text-muted">Bấm &quot;Tạo mới&quot; để bắt đầu theo dõi.</p>
        </div>
      ) : (
        <>
          <Summary kind={kind} items={items} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {items.map((inv) => (
              <Link
                key={inv.id}
                href={`/finance/investments/${inv.id}`}
                className="flex min-w-0 flex-col gap-2 rounded-3xl bg-surface p-5 ring-1 ring-border transition-colors hover:bg-surface-elevated"
              >
                <p className="truncate font-display text-base font-bold text-text">{inv.name}</p>
                {kind === "startup" ? (
                  <p className="text-sm text-text-muted">
                    Vốn {formatCurrency(inv.totalDeposit)} · Về {formatCurrency(inv.totalWithdraw)}
                  </p>
                ) : (
                  <>
                    <p className="font-display text-lg font-bold text-invest-soft">{formatCurrency(valueOf(inv))}</p>
                    <p className="text-sm text-text-muted">Đã nạp {formatCurrency(inv.totalDeposit)}</p>
                  </>
                )}
                {inv.profit === null ? (
                  <p className="text-sm text-text-faint">Chưa nhập số tiền hiện tại</p>
                ) : (
                  <ProfitText profit={inv.profit} capital={inv.totalDeposit} className="text-sm" />
                )}
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Summary({ kind, items }: { kind: InvestmentKind; items: Investment[] }) {
  // Chỉ cộng các khoản đã tính được lãi lỗ, để tỉ lệ so với vốn không bị lệch.
  const known = items.filter((inv) => inv.profit !== null);
  const unknown = items.length - known.length;
  const capital = sum(items, (inv) => inv.totalDeposit);

  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-surface p-5 ring-1 ring-border">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm text-text-muted">{kind === "startup" ? "Tổng vốn" : "Tổng đã nạp"}</p>
          <p className="font-display text-xl font-bold text-text">{formatCurrency(capital)}</p>
        </div>
        <div>
          <p className="text-sm text-text-muted">{kind === "startup" ? "Tổng tiền về" : "Giá trị hiện tại"}</p>
          <p className="font-display text-xl font-bold text-invest-soft">
            {formatCurrency(sum(items, kind === "startup" ? (inv) => inv.totalWithdraw : valueOf))}
          </p>
        </div>
      </div>
      {known.length > 0 && (
        <div className="border-t border-border pt-4">
          <ProfitText
            profit={sum(known, (inv) => inv.profit ?? 0)}
            capital={sum(known, (inv) => inv.totalDeposit)}
            className="font-display text-lg"
          />
          {unknown > 0 && (
            <p className="mt-1 text-xs text-text-faint">Chưa gồm {unknown} khoản chưa nhập số tiền hiện tại.</p>
          )}
        </div>
      )}
    </div>
  );
}
