"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import ConfirmModal from "@/components/habits/ConfirmModal";
import HabitCalendar from "@/components/habits/HabitCalendar";
import HabitRow from "@/components/habits/HabitRow";
import HabitStats from "@/components/habits/HabitStats";
import { primaryClass } from "@/components/habits/styles";
import TaskForm from "@/components/habits/TaskForm";
import Modal from "@/components/Modal";
import Skeleton from "@/components/Skeleton";
import { formatFriendlyDate, vnTodayISO } from "@/lib/date";
import {
  computeHabitStats,
  formatDeadline,
  isClosed,
  openDayOf,
  withDate,
  type Habit,
  type TaskFields,
} from "@/lib/habits";
import { createClient } from "@/lib/supabase/client";
import { useNow } from "@/lib/use-now";

export default function CheckInBoard({ initialNow }: { initialNow: number }) {
  const now = useNow(initialNow);
  const today = vnTodayISO(now);
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<"create" | Habit | null>(null); // hộp thoại đang mở: tạo mới hoặc sửa task
  const [deleting, setDeleting] = useState<Habit | null>(null); // task đang chờ xác nhận xoá
  const pending = useRef(new Set<string>());

  useEffect(() => {
    let stale = false;
    createClient()
      .rpc("get_habits")
      .then(({ data, error: loadError }) => {
        if (stale) return;
        if (loadError || !data) {
          setError("Không tải được danh sách điểm danh. Bạn thử lại nhé.");
          return;
        }
        setHabits(data as Habit[]);
        setError(null);
      });
    return () => {
      stale = true;
    };
  }, [reload]);

  const selected = habits?.find((h) => h.id === selectedId) ?? habits?.[0] ?? null;
  const doneToday = habits?.filter((h) => h.dates.includes(today)).length ?? 0;

  function applyDate(habitId: string, date: string, checked: boolean) {
    setHabits((prev) => prev?.map((h) => (h.id === habitId ? { ...h, dates: withDate(h.dates, date, checked) } : h)) ?? null);
  }

  // Chỉ điểm danh được cho hôm nay, trước hạn. Cập nhật giao diện ngay, lưu lỗi thì trả lại như cũ.
  async function setCheckedToday(habitId: string, checked: boolean) {
    const date = vnTodayISO();
    const key = `${habitId}:${date}`;
    if (pending.current.has(key)) return;
    pending.current.add(key);
    setError(null);
    applyDate(habitId, date, checked);
    try {
      const { error: saveError } = await createClient().rpc("set_habit_checkin", { target_id: habitId, checked });
      if (saveError) throw saveError;
    } catch (err) {
      applyDate(habitId, date, !checked);
      const tooLate = (err as { message?: string }).message === "too_late";
      setError(tooLate ? "Đã quá giờ điểm danh hôm nay." : "Không lưu được điểm danh. Bạn thử lại nhé.");
    } finally {
      pending.current.delete(key);
    }
  }

  async function saveHabit(fields: TaskFields) {
    if (!form || saving) return;
    setSaving(true);
    setError(null);
    const row = { title: fields.title, check_time: fields.checkTime, window_minutes: fields.windowMinutes };
    const table = createClient().from("habits");
    const { data, error: saveError } = await (form === "create" ? table.insert(row) : table.update(row).eq("id", form.id))
      .select("id")
      .single();
    setSaving(false);
    setForm(null);
    if (saveError || !data) {
      setError("Không lưu được task. Bạn thử lại nhé.");
      return;
    }
    if (form === "create") {
      const habit: Habit = { ...fields, id: data.id, createdOn: vnTodayISO(), dates: [] };
      setHabits((prev) => [...(prev ?? []), habit]);
      setSelectedId(data.id);
    } else {
      setHabits((prev) => prev?.map((h) => (h.id === form.id ? { ...h, ...fields } : h)) ?? null);
    }
  }

  async function deleteHabit() {
    if (!deleting || saving) return;
    setSaving(true);
    setError(null);
    const { error: saveError } = await createClient().from("habits").delete().eq("id", deleting.id);
    setSaving(false);
    setDeleting(null);
    if (saveError) {
      setError("Không xoá được task. Bạn thử lại nhé.");
      return;
    }
    setHabits((prev) => prev?.filter((h) => h.id !== deleting.id) ?? null);
  }

  return (
    <div className="flex flex-col gap-5 px-5 pt-6 md:mx-auto md:max-w-5xl md:px-10 md:py-10">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-text-muted">{formatFriendlyDate(new Date(`${today}T00:00:00`))}</p>
          <h1 className="font-display text-2xl font-bold text-text">Điểm danh</h1>
        </div>
        {!!habits?.length && (
          <p
            aria-live="polite"
            className={clsx(
              "rounded-full px-3 py-1.5 text-sm font-bold tabular-nums ring-1",
              doneToday === habits.length ? "bg-mint/15 text-mint ring-mint/30" : "bg-surface text-text-muted ring-border"
            )}
          >
            Hôm nay {doneToday}/{habits.length}
          </p>
        )}
      </header>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-sad/15 px-4 py-3 text-sm text-sad-soft">
          <p role="alert">{error}</p>
          {!habits && (
            <button type="button" onClick={() => setReload((n) => n + 1)} className="shrink-0 font-bold underline">
              Tải lại
            </button>
          )}
        </div>
      )}

      {!habits ? (
        !error && (
          <div className="grid gap-5 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
            <Skeleton className="h-64 rounded-3xl" />
            <Skeleton className="h-120 rounded-3xl" />
          </div>
        )
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          <section className="flex min-w-0 flex-col gap-3">
            {habits.map((habit) => (
              <HabitRow
                key={habit.id}
                title={habit.title}
                note={`Trước ${formatDeadline(habit)}`}
                checked={habit.dates.includes(today)}
                closed={isClosed(habit, now)}
                streak={computeHabitStats(habit.dates, openDayOf(habit, now)).streak}
                selected={habit.id === selected?.id}
                onSelect={() => setSelectedId(habit.id)}
                removeLabel="Xoá task"
                onRemove={() => setDeleting(habit)}
                onToggle={(checked) => setCheckedToday(habit.id, checked)}
              />
            ))}
            <button type="button" onClick={() => setForm("create")} className={primaryClass}>
              + Tạo task
            </button>
          </section>

          {selected ? (
            <HabitDetail
              key={selected.id}
              habit={selected}
              now={now}
              onEdit={() => setForm(selected)}
              onToggleToday={(checked) => setCheckedToday(selected.id, checked)}
            />
          ) : (
            <div className="rounded-3xl border border-dashed border-border p-10 text-center">
              <p className="text-4xl">🗓️</p>
              <p className="mt-3 font-display text-lg font-bold text-text">Chưa có task nào</p>
              <p className="mt-1 text-sm text-text-muted">Thêm task đầu tiên để bắt đầu điểm danh mỗi ngày.</p>
            </div>
          )}
        </div>
      )}

      <Modal open={form !== null} onClose={() => setForm(null)} title={form === "create" ? "Tạo task" : "Sửa task"}>
        {form && (
          <TaskForm
            initial={form === "create" ? undefined : form}
            submitLabel={form === "create" ? "Tạo task" : "Lưu"}
            busy={saving}
            onCancel={() => setForm(null)}
            onSubmit={saveHabit}
          />
        )}
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        title="Xoá task?"
        confirmLabel="Xoá task"
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={deleteHabit}
      >
        Task <b className="text-text">{deleting?.title}</b> cùng toàn bộ lịch sử điểm danh và streak sẽ bị xoá, không khôi phục
        được.
      </ConfirmModal>
    </div>
  );
}

function HabitDetail({
  habit,
  now,
  onEdit,
  onToggleToday,
}: {
  habit: Habit;
  now: Date;
  onEdit: () => void;
  onToggleToday: (checked: boolean) => void;
}) {
  const openDay = openDayOf(habit, now);

  return (
    <section className="min-w-0 rounded-3xl bg-surface p-4 ring-1 ring-border sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold wrap-anywhere text-text">{habit.title}</h2>
          <p className="text-sm text-text-muted">
            ⏰ {habit.checkTime} + {habit.windowMinutes} phút · hạn {formatDeadline(habit)}
          </p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-text-muted ring-1 ring-border hover:bg-surface-elevated"
        >
          Sửa
        </button>
      </div>

      <HabitStats dates={habit.dates} startDate={habit.createdOn} openDay={openDay} />

      <HabitCalendar
        dates={habit.dates}
        today={vnTodayISO(now)}
        startDate={habit.createdOn}
        openDay={openDay}
        onToggleToday={isClosed(habit, now) ? undefined : onToggleToday}
      />
    </section>
  );
}
