"use client";

import { useEffect, useState } from "react";
import { primaryClass } from "@/components/habits/styles";
import Skeleton from "@/components/Skeleton";
import { messageOf, sendJson } from "@/lib/api-client";
import type { Player } from "@/lib/habits";

export default function InviteForm({
  busy,
  excludeIds,
  onSubmit,
}: {
  busy: boolean;
  excludeIds: string[];
  onSubmit: (userIds: string[]) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (picked.length > 0 && !busy) onSubmit(picked);
      }}
      className="flex flex-col gap-4"
    >
      <PlayerPicker legend="Chọn người để mời" excludeIds={excludeIds} picked={picked} onChange={setPicked} />
      <button type="submit" disabled={picked.length === 0 || busy} className={primaryClass}>
        {busy ? "Đang gửi..." : "Gửi lời mời"}
      </button>
    </form>
  );
}

export function PlayerPicker({
  legend,
  excludeIds = [],
  picked,
  onChange,
}: {
  legend: string;
  excludeIds?: string[];
  picked: string[];
  onChange: (ids: string[]) => void;
}) {
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    sendJson("/api/goals/players", "GET")
      .then((data) => setPlayers(data.players))
      .catch((err) => setLoadError(messageOf(err)));
  }, []);

  const choices = players?.filter((p) => !excludeIds.includes(p.id));

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-sm font-bold text-text">{legend}</legend>
      {loadError ? (
        <p className="text-sm text-sad-soft">{loadError}</p>
      ) : !choices ? (
        <Skeleton className="h-24 rounded-2xl" />
      ) : choices.length === 0 ? (
        <p className="text-sm text-text-muted">Không còn ai để mời.</p>
      ) : (
        <div className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
          {choices.map((player) => (
            <label
              key={player.id}
              className="flex cursor-pointer items-center gap-3 rounded-xl bg-background-soft px-4 py-3 ring-1 ring-border hover:bg-surface-elevated has-checked:bg-primary/15 has-checked:ring-primary"
            >
              <input
                type="checkbox"
                checked={picked.includes(player.id)}
                onChange={(e) =>
                  onChange(e.target.checked ? [...picked, player.id] : picked.filter((id) => id !== player.id))
                }
                className="size-5 shrink-0 accent-primary"
              />
              <span className="min-w-0 truncate text-sm font-semibold text-text">{player.name}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
