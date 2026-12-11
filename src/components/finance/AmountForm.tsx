"use client";

import { useState } from "react";
import { formatCurrency } from "@/lib/finance/utils";

const inputClass =
  "rounded-xl bg-background px-4 py-3 text-base text-text ring-1 ring-border placeholder:text-text-faint";

// onSubmit trả về thông báo lỗi để hiện ngay trong form, null nếu thành công.
export default function AmountForm({
  initial,
  withNote = false,
  allowZero = false,
  onSubmit,
}: {
  initial?: number;
  withNote?: boolean;
  allowZero?: boolean;
  onSubmit: (amount: number, note: string | null) => Promise<string | null>;
}) {
  const [amount, setAmount] = useState(initial === undefined ? "" : String(initial));
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const value = Number(amount);
    if (amount === "" || !Number.isFinite(value) || value < 0 || (value === 0 && !allowZero)) {
      setError("Vui lòng nhập số tiền hợp lệ");
      return;
    }
    setSubmitting(true);
    setError(await onSubmit(value, note.trim() || null));
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {error && <div className="rounded-xl bg-expense/15 px-3 py-2 text-sm text-expense-soft">{error}</div>}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        step="any"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        aria-label="Số tiền (₫)"
        placeholder="Số tiền (₫)"
        required
        className={inputClass}
      />
      {amount !== "" && Number.isFinite(Number(amount)) && (
        <p className="text-sm text-text-muted">{formatCurrency(Number(amount))}</p>
      )}
      {withNote && (
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-label="Ghi chú"
          placeholder="Ghi chú (không bắt buộc)"
          className={inputClass}
        />
      )}
      <button
        type="submit"
        disabled={submitting}
        className="rounded-2xl bg-linear-to-br from-invest to-invest-dark py-3 font-display font-bold text-[#2a1a00] disabled:opacity-60"
      >
        {submitting ? "Đang lưu..." : "Lưu"}
      </button>
    </form>
  );
}
