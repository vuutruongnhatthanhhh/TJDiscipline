"use client";

const buttonClass =
  "rounded-xl bg-surface px-4 py-2 text-sm font-bold text-text-muted ring-1 ring-border transition-colors hover:bg-surface-elevated disabled:opacity-40";

export default function Pagination({
  page,
  totalPages,
  onChange,
  disabled = false,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  disabled?: boolean;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Phân trang" className="flex items-center justify-between gap-3">
      <button type="button" disabled={disabled || page <= 1} onClick={() => onChange(page - 1)} className={buttonClass}>
        ← Trước
      </button>
      <p aria-live="polite" className="text-sm text-text-muted tabular-nums">
        Trang {page}/{totalPages}
      </p>
      <button
        type="button"
        disabled={disabled || page >= totalPages}
        onClick={() => onChange(page + 1)}
        className={buttonClass}
      >
        Sau →
      </button>
    </nav>
  );
}
