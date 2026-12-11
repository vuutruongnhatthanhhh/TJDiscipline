"use client";

import clsx from "clsx";

export default function HabitRow({
  title,
  note,
  checked,
  closed,
  streak,
  selected,
  removeLabel,
  onSelect,
  onToggle,
  onRemove,
}: {
  title: string;
  note: string;
  checked: boolean;
  closed: boolean; // đã quá hạn điểm danh hôm nay
  streak: number;
  selected: boolean;
  removeLabel: string;
  onSelect: () => void;
  onToggle: (checked: boolean) => void;
  onRemove: () => void;
}) {
  return (
    <div
      className={clsx(
        "flex items-center gap-1 rounded-2xl bg-surface pl-3 ring-1 transition-colors",
        selected ? "ring-primary/60" : "ring-border"
      )}
    >
      <button
        type="button"
        aria-pressed={checked}
        disabled={closed}
        aria-label={`Điểm danh hôm nay: ${title}`}
        title={closed && !checked ? "Đã quá giờ điểm danh hôm nay" : undefined}
        onClick={() => {
          onSelect();
          onToggle(!checked);
        }}
        className={clsx(
          "grid size-11 shrink-0 place-items-center rounded-full text-lg font-bold transition-all focus-visible:outline-2 focus-visible:outline-text enabled:active:scale-90",
          checked
            ? "bg-linear-to-br from-primary-soft to-primary text-[#2a1a14]"
            : closed
              ? "cursor-not-allowed bg-sad/15 text-sad-soft"
              : "text-transparent ring-2 ring-border hover:text-primary hover:ring-primary"
        )}
      >
        {closed && !checked ? "✕" : "✓"}
      </button>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl px-3 py-4 text-left focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        <span className="min-w-0">
          <span className="block font-semibold wrap-anywhere text-text">{title}</span>
          <span className="block text-xs text-text-muted">{note}</span>
        </span>
        <span className={clsx("shrink-0 text-sm font-bold tabular-nums", streak > 0 ? "text-gold" : "text-text-faint")}>
          🔥 {streak}
        </span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${removeLabel}: ${title}`}
        title={removeLabel}
        className="mr-2 grid size-10 shrink-0 place-items-center rounded-full text-xl text-text-faint transition-colors hover:bg-sad/15 hover:text-sad-soft focus-visible:ring-2 focus-visible:ring-sad focus-visible:outline-none"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
