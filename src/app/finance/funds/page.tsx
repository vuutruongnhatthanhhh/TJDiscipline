"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppPage, AppPageHeader } from "@/components/AppPage";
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
    <AppPage width="standard">
      <AppPageHeader title="Quỹ chung">
        <button
          onClick={openCreate}
          className="app-action bg-primary text-[#2a1a14] hover:bg-primary-soft focus-visible:outline-primary"
        >
          + Tạo quỹ
        </button>
      </AppPageHeader>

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
          <div className="grid gap-3 @lg/page:grid-cols-2">
            <Skeleton className="h-28 rounded-3xl" />
            <Skeleton className="h-28 rounded-3xl" />
          </div>
        )
      ) : joined.length === 0 ? (
        <div className="app-panel flex flex-col items-center gap-2 border-dashed p-8 text-center">
          <p className="text-3xl">🤝</p>
          <p className="font-display font-bold text-text">Chưa có quỹ chung nào</p>
          <p className="text-sm text-text-muted">Tạo quỹ và mời người khác cùng nạp, cùng chi.</p>
        </div>
      ) : (
        <div className="grid gap-3 @lg/page:grid-cols-2">
          {joined.map((fund) => (
            <Link
              key={fund.id}
              href={`/finance/funds/${fund.id}`}
              className="app-panel flex flex-col gap-2 p-5 transition-colors hover:bg-surface-elevated"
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
    </AppPage>
  );
}
