"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FundForm from "@/components/finance/FundForm";
import { PlayerPicker } from "@/components/InviteForm";
import Modal from "@/components/Modal";
import Skeleton from "@/components/Skeleton";
import { messageOf, sendJson, trySend } from "@/lib/api-client";
import { formatCurrency } from "@/lib/finance/utils";
import type { Fund, FundFields } from "@/lib/finance/types";

export default function FundsPage() {
  const router = useRouter();
  const [myId, setMyId] = useState("");
  const [funds, setFunds] = useState<Fund[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  async function load() {
    try {
      const data = await sendJson("/api/finance/funds", "GET");
      setMyId(data.myId);
      setFunds(data.funds);
    } catch (err) {
      setError(messageOf(err));
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const refresh = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  function openCreate() {
    setPicked([]);
    setModalOpen(true);
  }

  async function handleCreate(fields: FundFields): Promise<string | null> {
    try {
      const { id } = await sendJson("/api/finance/funds", "POST", { ...fields, inviteIds: picked });
      router.push(`/finance/funds/${id}`);
      return null;
    } catch (err) {
      return messageOf(err);
    }
  }

  async function respond(fund: Fund, accept: boolean) {
    if (busy) return;
    setBusy(true);
    setError(await trySend(`/api/finance/funds/${fund.id}/respond`, "POST", { accept }));
    await load();
    setBusy(false);
  }

  const statusOf = (fund: Fund) => fund.members.find((m) => m.userId === myId)?.status;
  const invites = funds?.filter((f) => statusOf(f) === "pending") ?? [];
  const joined = funds?.filter((f) => statusOf(f) === "accepted") ?? [];

  return (
    <div className="flex flex-col gap-6 px-5 pt-6 md:mx-auto md:max-w-3xl md:px-10 md:pt-10">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-text">Quỹ chung</h1>
        <button
          onClick={openCreate}
          className="shrink-0 rounded-2xl bg-linear-to-br from-primary to-primary-dark px-4 py-2.5 text-sm font-display font-bold text-[#2a1a14] shadow-lg shadow-primary/30"
        >
          + Tạo quỹ
        </button>
      </header>

      {error && <p className="rounded-2xl bg-expense/15 px-4 py-3 text-sm text-expense-soft">{error}</p>}

      {invites.map((fund) => (
        <div
          key={fund.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/25 bg-gold/10 p-4"
        >
          <p className="min-w-0 text-sm wrap-anywhere text-gold-soft">
            💌 <b>{fund.members.find((m) => m.userId === fund.ownerId)?.name}</b> mời bạn dùng chung quỹ <b>{fund.name}</b>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => respond(fund, false)}
              className="rounded-xl px-4 py-2 text-sm font-bold text-text-muted ring-1 ring-border hover:bg-surface-elevated disabled:opacity-50"
            >
              Từ chối
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => respond(fund, true)}
              className="rounded-xl bg-gold px-4 py-2 text-sm font-bold text-[#2a1f0a] hover:bg-gold-soft disabled:opacity-50"
            >
              Tham gia
            </button>
          </div>
        </div>
      ))}

      {!funds ? (
        !error && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Skeleton className="h-28 rounded-3xl" />
            <Skeleton className="h-28 rounded-3xl" />
          </div>
        )
      ) : joined.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl bg-surface p-8 text-center ring-1 ring-border">
          <p className="text-3xl">🤝</p>
          <p className="font-display font-bold text-text">Chưa có quỹ chung nào</p>
          <p className="text-sm text-text-muted">Tạo quỹ và mời người khác cùng nạp, cùng chi.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {joined.map((fund) => (
            <Link
              key={fund.id}
              href={`/finance/funds/${fund.id}`}
              className="flex min-w-0 flex-col gap-2 rounded-3xl bg-surface p-5 ring-1 ring-border transition-colors hover:bg-surface-elevated"
            >
              <p className="truncate font-display text-base font-bold text-text">{fund.name}</p>
              <p className="font-display text-lg font-bold text-primary-soft">
                {formatCurrency(fund.totalDeposit - fund.totalWithdraw)}
              </p>
              <p className="truncate text-sm text-text-muted">
                👥{" "}
                {fund.members
                  .filter((m) => m.status === "accepted")
                  .map((m) => (m.userId === myId ? "Bạn" : m.name))
                  .join(", ")}
              </p>
            </Link>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tạo quỹ chung">
        <FundForm submitLabel="Tạo quỹ" onCancel={() => setModalOpen(false)} onSubmit={handleCreate}>
          <PlayerPicker legend="Mời ai dùng chung? (có thể mời sau)" picked={picked} onChange={setPicked} />
        </FundForm>
      </Modal>
    </div>
  );
}
