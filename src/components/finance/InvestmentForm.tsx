"use client";

import { useState } from "react";
import clsx from "clsx";
import type { InvestmentKind } from "@/lib/finance/types";

export interface InvestmentFields {
  kind: InvestmentKind;
  name: string;
  note: string | null;
}

const KINDS: { value: InvestmentKind; label: string; hint: string }[] = [
  { value: "invest", label: "📈 Đầu tư", hint: "Nạp tiền và cập nhật số tiền hiện tại để biết lãi lỗ." },
  { value: "startup", label: "🚀 Startup", hint: "Góp vốn và ghi tiền về, lãi lỗ tính so với vốn." },
];
const inputClass =
  "rounded-xl bg-background px-4 py-3 text-base text-text ring-1 ring-border placeholder:text-text-faint";

// Trả về thông báo lỗi từ onSubmit để hiện ngay trong form.
export default function InvestmentForm({
  initial,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  initial: InvestmentFields;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (fields: InvestmentFields) => Promise<string | null>;
}) {
  const [kind, setKind] = useState(initial.kind);
  const [name, setName] = useState(initial.name);
  const [note, setNote] = useState(initial.note ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(await onSubmit({ kind, name: name.trim(), note: note.trim() || null }));
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {error && <div className="rounded-xl bg-expense/15 px-3 py-2 text-sm text-expense-soft">{error}</div>}
      <div className="flex gap-2">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            aria-pressed={kind === k.value}
            onClick={() => setKind(k.value)}
            className={clsx(
              "flex-1 rounded-xl py-2.5 text-sm font-bold transition-colors",
              kind === k.value ? "bg-invest/20 text-invest-soft" : "bg-background text-text-faint"
            )}
          >
            {k.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-text-muted">{KINDS.find((k) => k.value === kind)?.hint}</p>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold text-text">Tên</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={kind === "startup" ? "Ví dụ: Quán cà phê" : "Ví dụ: Quỹ ETF VN30"}
          required
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold text-text">Ghi chú (không bắt buộc)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
      </label>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting || !name.trim()}
          className="flex-1 rounded-2xl bg-linear-to-br from-invest to-invest-dark py-3 font-display font-bold text-[#2a1a00] shadow-lg shadow-invest/30 disabled:opacity-60"
        >
          {submitting ? "Đang lưu..." : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="shrink-0 rounded-2xl bg-background px-4 py-3 text-sm font-bold text-text-muted ring-1 ring-border"
        >
          Hủy
        </button>
      </div>
    </form>
  );
}
