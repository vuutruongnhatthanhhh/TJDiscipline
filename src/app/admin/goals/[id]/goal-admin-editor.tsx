"use client";

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  computeGoalStats,
  enumerateGoalDates,
  formatMoney,
  type Goal,
  type GoalTask,
  type GoalTaskCheckin,
} from "@/lib/goals";
import { WEEKDAY_SHORT_VI, weekdayShort } from "@/lib/date";

interface GoalDetail {
  goal: Goal;
  creatorTasks: GoalTask[];
  partnerTasks: GoalTask[];
  creatorCheckins: GoalTaskCheckin[];
  partnerCheckins: GoalTaskCheckin[];
}

const WINDOW_OPTIONS = [15, 30, 45, 60, 90];

export function GoalAdminEditor({ goalId, initial }: { goalId: string; initial: GoalDetail }) {
  const [detail, setDetail] = useState(initial);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function reload() {
    const res = await fetch(`/api/admin/goals/${goalId}`);
    if (res.ok) setDetail(await res.json());
  }

  const { goal, creatorTasks, partnerTasks, creatorCheckins, partnerCheckins } = detail;
  const stats = goal.startDate
    ? computeGoalStats(goal, creatorTasks, partnerTasks, creatorCheckins, partnerCheckins, new Date())
    : null;

  return (
    <div className="flex flex-col gap-5">
      {toast && (
        <div className="rounded-xl bg-surface-elevated px-3 py-2 text-sm font-semibold text-text ring-1 ring-border">
          {toast}
        </div>
      )}

      <GoalInfoForm
        goal={goal}
        onSaved={(g) => {
          setDetail((d) => ({ ...d, goal: g }));
          showToast("Đã lưu thông tin mục tiêu");
        }}
        onToast={showToast}
      />

      {!goal.startDate && (
        <p className="rounded-2xl bg-surface p-3 text-xs text-text-faint ring-1 ring-border">
          Mục tiêu đang chờ đối tác chấp nhận — chưa có ngày bắt đầu nên chưa có lịch điểm danh để chỉnh.
        </p>
      )}

      {stats && (
        <div className="rounded-2xl bg-surface p-3 text-xs ring-1 ring-border">
          <p className="font-bold text-text">Phạt hiện tại (tính theo dữ liệu bên dưới)</p>
          <p className="mt-1 text-text-muted">
            {goal.creatorName}: <b className="text-sad-soft">{formatMoney(stats.creator.penalty)}</b> (
            {stats.creator.missedCount} lần lỡ) · {goal.partnerName}:{" "}
            <b className="text-sad-soft">{formatMoney(stats.partner.penalty)}</b> ({stats.partner.missedCount} lần lỡ)
          </p>
        </div>
      )}

      <TaskGroup
        title={`Việc của ${goal.creatorName}`}
        tasks={creatorTasks}
        checkins={creatorCheckins}
        goal={goal}
        goalId={goalId}
        onToast={showToast}
        onReload={reload}
      />
      <TaskGroup
        title={`Việc của ${goal.partnerName}`}
        tasks={partnerTasks}
        checkins={partnerCheckins}
        goal={goal}
        goalId={goalId}
        onToast={showToast}
        onReload={reload}
      />
    </div>
  );
}

function GoalInfoForm({
  goal,
  onSaved,
  onToast,
}: {
  goal: Goal;
  onSaved: (g: Goal) => void;
  onToast: (msg: string) => void;
}) {
  const [name, setName] = useState(goal.name);
  const [durationDays, setDurationDays] = useState(goal.durationDays);
  const [penaltyAmount, setPenaltyAmount] = useState(goal.penaltyAmount);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const res = await fetch(`/api/admin/goals/${goal.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, durationDays, penaltyAmount }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      onToast(data.error ?? "Có lỗi xảy ra");
      return;
    }
    onSaved({ ...goal, name, durationDays, penaltyAmount });
  }

  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-surface p-5 ring-1 ring-border">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-text">Thông tin mục tiêu</p>
        <Link href={`/goals/${goal.id}`} className="text-xs font-bold text-primary-soft">
          Xem như người chơi →
        </Link>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-text-muted">Tên</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-xl bg-background px-3 py-2 text-sm text-text ring-1 ring-border"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-text-muted">Số ngày</span>
          <input
            type="number"
            min={1}
            value={durationDays}
            onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value) || 1))}
            className="rounded-xl bg-background px-3 py-2 text-sm text-text ring-1 ring-border"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-text-muted">Mức phạt/việc lỡ (đ)</span>
          <input
            type="number"
            min={0}
            step={1000}
            value={penaltyAmount}
            onChange={(e) => setPenaltyAmount(Math.max(0, Number(e.target.value) || 0))}
            className="rounded-xl bg-background px-3 py-2 text-sm text-text ring-1 ring-border"
          />
        </label>
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="rounded-xl bg-linear-to-br from-primary to-primary-dark py-2 text-sm font-display font-bold text-[#2a1a14] shadow-lg shadow-primary/30 disabled:opacity-60"
      >
        {saving ? "Đang lưu..." : "Lưu thông tin"}
      </button>
    </div>
  );
}

function TaskGroup({
  title,
  tasks,
  checkins,
  goal,
  goalId,
  onToast,
  onReload,
}: {
  title: string;
  tasks: GoalTask[];
  checkins: GoalTaskCheckin[];
  goal: Goal;
  goalId: string;
  onToast: (msg: string) => void;
  onReload: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="font-display text-sm font-bold text-text-muted">{title}</p>
      {tasks.length === 0 && <p className="text-xs text-text-faint">Chưa có việc nào.</p>}
      {tasks.map((task) => (
        <TaskAdminCard
          key={task.id}
          task={task}
          checkedDates={new Set(checkins.filter((c) => c.taskId === task.id).map((c) => c.checkDate))}
          goal={goal}
          goalId={goalId}
          onToast={onToast}
          onReload={onReload}
        />
      ))}
    </div>
  );
}

function TaskAdminCard({
  task,
  checkedDates,
  goal,
  goalId,
  onToast,
  onReload,
}: {
  task: GoalTask;
  checkedDates: Set<string>;
  goal: Goal;
  goalId: string;
  onToast: (msg: string) => void;
  onReload: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [checkTime, setCheckTime] = useState(task.checkTime);
  const [windowMinutes, setWindowMinutes] = useState(task.windowMinutes);
  const [checkDays, setCheckDays] = useState<number[]>(task.checkDays);
  const [saving, setSaving] = useState(false);
  const [togglingDate, setTogglingDate] = useState<string | null>(null);

  function toggleDay(day: number) {
    setCheckDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)));
  }

  async function saveTask() {
    setSaving(true);
    const res = await fetch(`/api/admin/goals/${goalId}/tasks/${task.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, checkTime, windowMinutes, checkDays }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      onToast(data.error ?? "Có lỗi xảy ra");
      return;
    }
    onToast("Đã lưu việc");
    setEditing(false);
    onReload();
  }

  async function toggleCheckin(date: string, checked: boolean) {
    setTogglingDate(date);
    const res = await fetch(`/api/admin/goals/${goalId}/tasks/${task.id}/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, checked }),
    });
    setTogglingDate(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      onToast(data.error ?? "Có lỗi xảy ra");
      return;
    }
    onReload();
  }

  const dates = goal.startDate ? enumerateGoalDates(goal.startDate, goal.durationDays) : [];

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-border">
      {editing ? (
        <div className="flex flex-col gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg bg-background px-3 py-2 text-sm text-text ring-1 ring-border"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="time"
              value={checkTime}
              onChange={(e) => setCheckTime(e.target.value)}
              className="rounded-lg bg-background px-3 py-2 text-sm font-bold text-text ring-1 ring-border"
            />
            {WINDOW_OPTIONS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setWindowMinutes(m)}
                className={clsx(
                  "rounded-full px-2.5 py-1 text-xs font-bold ring-1",
                  windowMinutes === m ? "bg-primary text-[#2a1a14] ring-primary" : "bg-background text-text-muted ring-border"
                )}
              >
                +{m}p
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAY_SHORT_VI.map((label, i) => (
              <button
                key={i}
                type="button"
                onClick={() => toggleDay(i)}
                className={clsx(
                  "rounded-full px-2.5 py-1 text-xs font-bold ring-1",
                  checkDays.includes(i) ? "bg-primary text-[#2a1a14] ring-primary" : "bg-background text-text-muted ring-border"
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={saveTask}
              disabled={saving}
              className="flex-1 rounded-lg bg-linear-to-br from-primary to-primary-dark py-1.5 text-xs font-bold text-[#2a1a14] disabled:opacity-60"
            >
              {saving ? "Đang lưu..." : "Lưu"}
            </button>
            <button
              onClick={() => {
                setTitle(task.title);
                setCheckTime(task.checkTime);
                setWindowMinutes(task.windowMinutes);
                setCheckDays(task.checkDays);
                setEditing(false);
              }}
              className="rounded-lg bg-background px-3 py-1.5 text-xs font-bold text-text-muted ring-1 ring-border"
            >
              Huỷ
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-text">{task.title}</p>
            <p className="text-xs text-text-faint">
              {task.checkTime} (+{task.windowMinutes} phút) •{" "}
              {task.checkDays
                .slice()
                .sort((a, b) => a - b)
                .map((d) => WEEKDAY_SHORT_VI[d])
                .join(", ")}
            </p>
          </div>
          <button
            onClick={() => setEditing(true)}
            className="shrink-0 rounded-full bg-background px-3 py-1 text-xs font-bold text-text-muted ring-1 ring-border"
          >
            Sửa
          </button>
        </div>
      )}

      {dates.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {dates.map((date) => {
            const checked = checkedDates.has(date);
            const isToggling = togglingDate === date;
            return (
              <button
                key={date}
                disabled={isToggling}
                onClick={() => toggleCheckin(date, !checked)}
                title={`${weekdayShort(date)} ${date.slice(8, 10)}/${date.slice(5, 7)} — bấm để ${checked ? "bỏ" : "đánh dấu"} điểm danh`}
                className={clsx(
                  "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ring-1 transition-colors",
                  checked ? "bg-mint/20 text-mint ring-mint/40" : "bg-background text-text-faint ring-border",
                  isToggling && "opacity-50"
                )}
              >
                {checked ? "✓" : "✕"}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
