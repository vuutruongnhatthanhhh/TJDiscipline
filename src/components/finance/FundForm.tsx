"use client";

import { useState } from "react";
import { inputClass, primaryClass, quietClass } from "@/components/habits/styles";
import type { FundFields } from "@/lib/finance/types";

// onSubmit trả về thông báo lỗi để hiện ngay trong form, null nếu thành công.
export default function FundForm({
  initial = { name: "", note: null },
  submitLabel,
  onCancel,
  onSubmit,
  children,
}: {
  initial?: FundFields;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (fields: FundFields) => Promise<string | null>;
  children?: React.ReactNode;
}) {
  const [name, setName] = useState(initial.name);
  const [note, setNote] = useState(initial.note ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(await onSubmit({ name: name.trim(), note: note.trim() || null }));
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && <p className="rounded-xl bg-expense/15 px-3 py-2 text-sm text-expense-soft">{error}</p>}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold text-text">Tên quỹ</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          placeholder="Ví dụ: Quỹ du lịch"
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold text-text">Ghi chú (không bắt buộc)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={inputClass} />
      </label>
      {children}
      <div className="flex gap-2">
        <button type="submit" disabled={!name.trim() || submitting} className={`flex-1 ${primaryClass}`}>
          {submitting ? "Đang lưu..." : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className={quietClass}>
          Huỷ
        </button>
      </div>
    </form>
  );
}
