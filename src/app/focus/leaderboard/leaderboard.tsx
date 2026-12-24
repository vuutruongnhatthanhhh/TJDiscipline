"use client";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { AppPageHeader } from "@/components/AppPage";
import { formatDuration, type LeaderboardEntry, type LeaderboardPeriod } from "@/lib/focus";

type SortBy = "time" | "streak";
type Result = { period: LeaderboardPeriod; entries: LeaderboardEntry[] | null; me: string };

const periods: { value: LeaderboardPeriod; label: string }[] = [
  { value: "week", label: "Tuần này" },
  { value: "month", label: "Tháng này" },
  { value: "all", label: "Tất cả" },
];
const sorts: { value: SortBy; label: string }[] = [
  { value: "time", label: "Thời gian focus" },
  { value: "streak", label: "Streak" },
];
const medals = ["🥇", "🥈", "🥉"];

function Toggle<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-1 rounded-xl border border-border bg-surface p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={clsx(
            "min-h-9 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-mint",
            value === option.value ? "bg-mint/15 text-mint-soft" : "text-text-muted hover:bg-surface-elevated hover:text-text",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default function Leaderboard({ today }: { today: string }) {
  void today;
  const [period, setPeriod] = useState<LeaderboardPeriod>("week");
  const [sortBy, setSortBy] = useState<SortBy>("time");
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/focus/leaderboard?period=${period}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { entries: LeaderboardEntry[]; me: string }) => setResult({ period, entries: body.entries, me: body.me }))
      .catch(() => { if (!controller.signal.aborted) setResult({ period, entries: null, me: "" }); });
    return () => controller.abort();
  }, [period]);

  const loading = result?.period !== period;
  const entries = useMemo(() => {
    const list = [...(loading ? [] : result?.entries ?? [])];
    const primary: keyof LeaderboardEntry = sortBy === "time" ? "focusSeconds" : "streak";
    const secondary: keyof LeaderboardEntry = sortBy === "time" ? "streak" : "focusSeconds";
    return list.sort(
      (a, b) =>
        (b[primary] as number) - (a[primary] as number) ||
        (b[secondary] as number) - (a[secondary] as number) ||
        a.name.localeCompare(b.name, "vi"),
    );
  }, [loading, result, sortBy]);

  return (
    <>
      <AppPageHeader title="Bảng xếp hạng" context="Xếp theo thời gian tập trung Pomodoro và streak To Do List.">
        <div className="flex flex-wrap items-center gap-2">
          <Toggle label="Khoảng thời gian" options={periods} value={period} onChange={setPeriod} />
          <Toggle label="Xếp theo" options={sorts} value={sortBy} onChange={setSortBy} />
        </div>
      </AppPageHeader>

      {!loading && result?.entries === null ? (
        <p role="alert" className="text-sm text-expense-soft">Không tải được bảng xếp hạng.</p>
      ) : loading ? (
        <p className="text-sm text-text-muted">Đang tải…</p>
      ) : entries.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-text-muted">
          Chưa có ai trong bảng. Hãy hoàn thành một phiên Pomodoro hoặc hết việc trong ngày!
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {entries.map((entry, index) => {
            const mine = entry.userId === result?.me;
            return (
              <li
                key={entry.userId}
                aria-current={mine ? "true" : undefined}
                className={clsx(
                  "flex items-center gap-3 rounded-2xl border p-3 sm:gap-4 sm:p-4",
                  mine ? "border-mint/40 bg-mint/10" : "border-border bg-surface",
                )}
              >
                <span className="grid w-9 shrink-0 place-items-center font-display text-xl font-extrabold text-text-muted">
                  {medals[index] ?? index + 1}
                </span>
                <p className="min-w-0 flex-1 truncate font-bold text-text">
                  {entry.name}
                  {mine && <span className="ml-2 text-xs font-semibold text-mint-soft">(Bạn)</span>}
                </p>
                <div className="flex shrink-0 flex-col items-end gap-0.5 text-sm sm:flex-row sm:gap-5">
                  <span className={clsx("font-bold tabular-nums", sortBy === "time" ? "text-mint-soft" : "text-text-muted")}>
                    🍅 {formatDuration(entry.focusSeconds)}
                  </span>
                  <span className={clsx("font-bold tabular-nums", sortBy === "streak" ? "text-gold" : "text-text-muted")}>
                    🔥 {entry.streak} ngày
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
