"use client";

import { useState, type FormEvent } from "react";
import { formatDeadline, type TaskFields } from "@/lib/habits";
import { inputClass, primaryClass, quietClass, TITLE_MAX } from "./styles";

const WINDOW_OPTIONS = [0, 5, 10, 15, 30, 45, 60, 90, 120, 180];
const NEW_TASK: TaskFields = { title: "", checkTime: "06:00", windowMinutes: 30 };

export default function TaskForm({
  initial = NEW_TASK,
  submitLabel,
  busy,
  onCancel,
  onSubmit,
  children,
}: {
  initial?: TaskFields;
  submitLabel: string;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (fields: TaskFields) => void;
  children?: React.ReactNode;
}) {
  const [title, setTitle] = useState(initial.title);
  const [checkTime, setCheckTime] = useState(initial.checkTime);
  const [windowMinutes, setWindowMinutes] = useState(initial.windowMinutes);
  const canSubmit = !!title.trim() && !!checkTime && !busy;
  const options = [...new Set([...WINDOW_OPTIONS, initial.windowMinutes])].sort((a, b) => a - b);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (canSubmit) onSubmit({ title: title.trim(), checkTime, windowMinutes });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold text-text">Tên task</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={TITLE_MAX}
          placeholder="Ví dụ: Tập thể dục"
          className={inputClass}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-bold text-text">Giờ điểm danh</span>
          <input
            type="time"
            required
            value={checkTime}
            onChange={(e) => setCheckTime(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-bold text-text">Linh hoạt thêm</span>
          <select value={windowMinutes} onChange={(e) => setWindowMinutes(Number(e.target.value))} className={inputClass}>
            {options.map((m) => (
              <option key={m} value={m}>
                {m} phút
              </option>
            ))}
          </select>
        </label>
      </div>
      {checkTime && (
        <p className="text-sm text-text-muted">
          Điểm danh trước <b className="text-text">{formatDeadline({ checkTime, windowMinutes })}</b>, quá giờ này là lỡ.
        </p>
      )}

      {children}

      <div className="flex gap-2">
        <button type="submit" disabled={!canSubmit} className={`flex-1 ${primaryClass}`}>
          {busy ? "Đang lưu..." : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className={quietClass}>
          Huỷ
        </button>
      </div>
    </form>
  );
}
