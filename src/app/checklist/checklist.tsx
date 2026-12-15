"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import clsx from "clsx";
import { AppPageHeader } from "@/components/AppPage";
import { fetchRows } from "@/lib/data/finance/fetch-rows";
import { formatFriendlyDate } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";

type ChecklistTask = { id: string; title: string; completed: boolean };
type ChecklistData = { tasks: ChecklistTask[]; reward: number | null; dayReward: number; total: number };
type WeekTask = ChecklistTask & { checklist_date: string };
type ChecklistResult<T> = { key: string; data: T | null; error: string | null };
type Save = (
  change: () => PromiseLike<{ error: unknown }>,
  onSaved?: () => void,
) => Promise<void>;

const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const maxReward = 2_147_483_647;
const minDate = "0001-01-01";
const maxDate = "9999-12-31";
const weekdays = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"];
const inputClass =
  "w-full min-w-0 rounded-xl border border-border bg-background-soft px-3 py-2.5 text-base text-text placeholder:text-text-muted focus-visible:border-mint focus-visible:outline-none disabled:opacity-60";
const buttonClass =
  "app-action bg-mint text-[#12271e] hover:bg-mint-soft focus-visible:outline-mint";
const dateButtonClass =
  "grid size-10 shrink-0 place-items-center rounded-xl border border-border text-lg text-text hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none disabled:opacity-40";
const shortcutClass =
  "rounded-md text-sm font-bold text-mint hover:text-mint-soft focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none disabled:opacity-50";

function offsetDate(date: string, days: number) {
  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  if (shifted.getUTCFullYear() < 1 || shifted.getUTCFullYear() > 9999) return null;
  return shifted.toISOString().slice(0, 10);
}

function startOfWeek(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return offsetDate(date, -((weekday + 6) % 7)) ?? minDate;
}

function displayDate(date: string) {
  return date.split("-").reverse().join("/");
}

function openCalendar(input: HTMLInputElement) {
  try {
    input.showPicker?.();
  } catch {
    // Leave the native control available in embedded browsers.
  }
}

async function readDay(date: string, signal?: AbortSignal): Promise<ChecklistData> {
  const query = createClient().rpc("get_checklist_day", { day: date });
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error || !data) throw error ?? new Error("Missing checklist data");
  return data;
}

async function readWeek(weekStart: string, signal?: AbortSignal): Promise<WeekTask[]> {
  const supabase = createClient();
  const weekEnd = offsetDate(weekStart, 6) ?? maxDate;
  return fetchRows<WeekTask>((from, to) => {
    const query = supabase
      .from("checklist_tasks")
      .select("id, title, completed, checklist_date")
      .gte("checklist_date", weekStart)
      .lte("checklist_date", weekEnd)
      .order("checklist_date")
      .order("created_at")
      .order("id")
      .range(from, to);
    return signal ? query.abortSignal(signal) : query;
  });
}

function useChecklistData<T>(
  key: string,
  read: (key: string, signal?: AbortSignal) => Promise<T>,
  setSaving: (saving: boolean) => void,
) {
  const [result, setResult] = useState<ChecklistResult<T> | null>(null);
  const [reload, setReload] = useState(0);
  const pending = useRef(false);
  const current = result?.key === key ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    read(key, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ key, data, error: null });
      },
      () => {
        if (!controller.signal.aborted) {
          setResult({ key, data: null, error: "Không tải được danh sách việc cần làm. Bạn thử lại nhé." });
        }
      },
    );
    return () => controller.abort();
  }, [key, read, reload]);

  const save: Save = async (change, onSaved) => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setResult((previous) => previous && { ...previous, error: null });
    try {
      const { error } = await change();
      if (error) throw error;
      onSaved?.();
      try {
        setResult({ key, data: await read(key), error: null });
      } catch {
        setResult({ key, data: null, error: "Đã lưu thay đổi. Bạn tải lại danh sách để xem kết quả." });
      }
    } catch {
      setResult((previous) => ({
        key,
        data: previous?.key === key ? previous.data : null,
        error: "Không lưu được thay đổi. Bạn thử lại nhé.",
      }));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  function clear() {
    setResult(null);
  }

  function retry() {
    clear();
    setReload((count) => count + 1);
  }

  return { data: current?.data ?? null, error: current?.error ?? null, save, clear, retry };
}

export default function Checklist({ today }: { today: string }) {
  const [view, setView] = useState<"day" | "week">("day");
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const viewProps = { today, date, setDate, saving, setSaving };

  return (
    <>
      <AppPageHeader title="To Do List">
        <div role="group" aria-label="Chế độ xem" className="inline-flex gap-1 rounded-xl border border-border bg-surface p-1">
          {(["day", "week"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              disabled={saving}
              onClick={() => setView(option)}
              className={clsx(
                "min-h-9 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-mint disabled:opacity-50",
                view === option ? "bg-mint/15 text-mint-soft" : "text-text-muted hover:bg-surface-elevated hover:text-text",
              )}
            >
              {option === "day" ? "Ngày" : "Tuần"}
            </button>
          ))}
        </div>
      </AppPageHeader>
      {view === "day" ? (
        <DayView {...viewProps} />
      ) : (
        <WeekView {...viewProps} openDay={(nextDate) => { setDate(nextDate); setView("day"); }} />
      )}
    </>
  );
}

type ChecklistViewProps = {
  today: string;
  date: string;
  setDate: (date: string) => void;
  saving: boolean;
  setSaving: (saving: boolean) => void;
};

function DayView({ today, date, setDate, saving, setSaving }: ChecklistViewProps) {
  const [dateDraft, setDateDraft] = useState<string | null>(null);
  const [invalidDate, setInvalidDate] = useState(false);
  const [rewardDraft, setRewardDraft] = useState<string | null>(null);
  const { data, error, save, clear, retry } = useChecklistData(date, readDay, setSaving);
  const reward = data?.reward ?? null;
  const amount = Number(rewardDraft ?? reward ?? 0);
  const dayReward = data?.dayReward ?? 0;
  const allFinished = !!data?.tasks.length && data.tasks.every((task) => task.completed);

  function selectDate(nextDate: string | null) {
    setDateDraft(null);
    setInvalidDate(false);
    if (!nextDate || nextDate === date || nextDate < minDate || nextDate > maxDate || !/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    clear();
    setDate(nextDate);
  }

  function commitDate() {
    if (dateDraft === null) return;
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateDraft.trim());
    const nextDate = match ? `${match[3]}-${match[2]}-${match[1]}` : "";
    if (nextDate >= minDate && nextDate <= maxDate &&
        new Date(`${nextDate}T00:00:00Z`).toJSON()?.slice(0, 10) === nextDate) {
      selectDate(nextDate);
      return;
    }
    setDateDraft(null);
    setInvalidDate(true);
  }

  function saveReward(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!Number.isInteger(amount) || amount < 0 || amount > maxReward) return;
    void save(
      () => createClient().from("checklist_reward_settings").upsert({ amount }),
      () => setRewardDraft(null),
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 @xl/page:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
        <section className="app-panel p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <label htmlFor="checklist-date" className="text-sm font-bold text-text-muted">Ngày thực hiện</label>
            <button
              type="button"
              disabled={saving || date === today}
              onClick={() => selectDate(today)}
              className={shortcutClass}
            >
              Hôm nay
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Ngày trước" disabled={saving || date === minDate} onClick={() => selectDate(offsetDate(date, -1))} className={dateButtonClass}>
              <span aria-hidden="true">‹</span>
            </button>
            <div className="relative min-w-0 flex-1">
              <input
                id="checklist-date"
                type="text"
                value={dateDraft ?? displayDate(date)}
                placeholder="dd/mm/yyyy"
                autoComplete="off"
                maxLength={10}
                disabled={saving}
                onChange={(event) => {
                  setDateDraft(event.target.value);
                  setInvalidDate(false);
                }}
                onBlur={commitDate}
                onKeyDown={(event) => {
                  if (event.key === "Enter") commitDate();
                  if (event.key === "Escape") setDateDraft(null);
                }}
                className={clsx(inputClass, "pr-11 tabular-nums")}
              />
              <div className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-text-muted focus-within:ring-2 focus-within:ring-inset focus-within:ring-mint">
                <span aria-hidden="true">🗓︎</span>
                <input
                  type="date"
                  aria-label="Mở lịch chọn ngày"
                  min={minDate}
                  max={maxDate}
                  value={date}
                  disabled={saving}
                  onChange={(event) => selectDate(event.target.value)}
                  onClick={(event) => openCalendar(event.currentTarget)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openCalendar(event.currentTarget);
                    }
                  }}
                  className="absolute inset-0 size-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:m-0 [&::-webkit-calendar-picker-indicator]:size-full"
                />
              </div>
            </div>
            <button type="button" aria-label="Ngày sau" disabled={saving || date === maxDate} onClick={() => selectDate(offsetDate(date, 1))} className={dateButtonClass}>
              <span aria-hidden="true">›</span>
            </button>
          </div>
          {invalidDate && (
            <p role="alert" className="mt-2 text-sm text-sad-soft">Nhập ngày hợp lệ theo dạng dd/mm/yyyy.</p>
          )}
        </section>
        <section className="app-panel flex flex-col justify-center border-mint/20 bg-mint/10 p-4 sm:p-5">
          <h2 className="text-sm font-bold text-mint-soft">Tổng tiền thưởng đã nhận</h2>
          <p className="mt-1 font-display text-3xl leading-tight font-extrabold wrap-anywhere text-mint tabular-nums" aria-live="polite">
            {data ? currency.format(data.total) : "—"}
          </p>
        </section>
      </div>

      {error && <ChecklistError message={error} retry={data ? undefined : retry} />}
      {data ? (
        <fieldset disabled={saving} aria-busy={saving} className="grid min-w-0 items-start gap-4 @xl/page:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
          <DayEditor key={date} date={date} tasks={data.tasks} save={save} />
          <section className="app-panel p-4 sm:p-5">
            <h2 className="font-display text-xl font-bold text-text">Mức thưởng chung</h2>
            <p className="mt-1 text-sm text-text-muted">Áp dụng cho mỗi ngày hoàn thành. Đổi mức thưởng sẽ tính lại tổng.</p>
            <form onSubmit={saveReward} className="mt-4 flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 basis-32">
                <span className="mb-1.5 block text-sm font-bold text-text-muted">Số tiền mỗi ngày (VNĐ)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max={maxReward}
                  step="1"
                  required
                  value={rewardDraft ?? (reward === null ? "" : String(reward))}
                  onChange={(event) => setRewardDraft(event.target.value)}
                  className={inputClass}
                />
              </label>
              <button
                type="submit"
                disabled={!rewardDraft || amount === reward}
                className={buttonClass}
              >
                Lưu
              </button>
            </form>
            <p aria-live="polite" className={clsx("mt-4 rounded-xl px-3 py-2.5 text-sm font-bold", allFinished && dayReward > 0 ? "bg-mint/10 text-mint-soft" : "bg-surface-elevated text-text-muted")}>
              {allFinished && dayReward > 0
                ? `Đã nhận ${currency.format(dayReward)}`
                : dayReward > 0
                ? `Chờ hoàn thành · ${currency.format(dayReward)}`
                : "Ngày này chưa có tiền thưởng"}
            </p>
          </section>
        </fieldset>
      ) : !error && (
        <p role="status" className="app-panel p-5 text-sm text-text-muted">
          Đang tải danh sách việc cần làm…
        </p>
      )}
    </div>
  );
}

function ChecklistError({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sad/30 bg-sad/10 p-4 text-sm text-sad-soft">
      <p role="alert">{message}</p>
      {retry && (
        <button
          type="button"
          className="rounded-md font-bold underline focus-visible:ring-2 focus-visible:ring-sad focus-visible:outline-none"
          onClick={retry}
        >
          Tải lại
        </button>
      )}
    </div>
  );
}

function WeekView({ today, date, setDate, saving, setSaving, openDay }: ChecklistViewProps & {
  openDay: (date: string) => void;
}) {
  const weekStart = startOfWeek(date);
  const weekEnd = offsetDate(weekStart, 6) ?? maxDate;
  const previousWeek = offsetDate(weekStart, -7);
  const nextWeek = offsetDate(weekStart, 7);
  const { data, error, save, clear, retry } = useChecklistData(weekStart, readWeek, setSaving);

  function goToWeek(nextDate: string | null) {
    if (!nextDate || startOfWeek(nextDate) === weekStart) return;
    clear();
    setDate(nextDate);
  }

  return (
    <div className="space-y-5">
      <div className="app-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-bold text-text">Lịch tuần</h2>
          <p aria-live="polite" className="text-sm text-text-muted tabular-nums">
            <time dateTime={weekStart}>{displayDate(weekStart)}</time>
            {" – "}
            <time dateTime={weekEnd}>{displayDate(weekEnd)}</time>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Tuần trước" disabled={saving || previousWeek === null} onClick={() => goToWeek(previousWeek)} className={dateButtonClass}>
            <span aria-hidden="true">‹</span>
          </button>
          <button type="button" disabled={saving || weekStart === startOfWeek(today)} onClick={() => goToWeek(today)} className={clsx(shortcutClass, "min-h-10 px-2")}>
            Tuần này
          </button>
          <button type="button" aria-label="Tuần sau" disabled={saving || nextWeek === null} onClick={() => goToWeek(nextWeek)} className={dateButtonClass}>
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>

      {error && <ChecklistError message={error} retry={data ? undefined : retry} />}
      {!data && !error && (
        <p role="status" className="app-panel p-4 text-sm text-text-muted">Đang tải việc trong tuần…</p>
      )}
      <div
        role="region"
        aria-label="Công việc theo tuần"
        tabIndex={0}
        className="overflow-x-auto rounded-lg pb-2 focus-visible:outline-2 focus-visible:outline-mint"
      >
        <fieldset
          key={weekStart}
          disabled={saving || !data}
          aria-busy={saving || (!data && !error)}
          className="grid min-w-0 grid-cols-[repeat(7,minmax(9.25rem,1fr))] gap-2 @4xl/page:grid-cols-[repeat(7,minmax(8.25rem,1fr))]"
        >
          {weekdays.map((weekday, index) => {
            const day = offsetDate(weekStart, index);
            const isToday = day === today;
            const tasks = data?.filter((task) => task.checklist_date === day);
            return (
              <section key={weekday} className="app-panel flex flex-col gap-2 p-2" aria-label={day ? `${weekday}, ${displayDate(day)}` : weekday}>
                <h3 className={clsx("rounded-lg text-sm font-bold", isToday ? "bg-mint/15 text-mint-soft" : "bg-surface-elevated text-text")}>
                  {day ? (
                    <button
                      type="button"
                      aria-label={`Mở ngày ${displayDate(day)}`}
                      onClick={() => openDay(day)}
                      className="flex w-full flex-wrap items-center justify-between gap-x-1 rounded-lg px-2 py-2 text-left hover:bg-mint/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mint"
                    >
                      {weekday}
                      <time dateTime={day} aria-current={isToday ? "date" : undefined} className="text-xs font-medium tabular-nums">
                        {day.slice(5).split("-").reverse().join("/")}
                      </time>
                    </button>
                  ) : (
                    <span className="block px-2 py-2">{weekday}</span>
                  )}
                </h3>
                {day && tasks && <TaskEditor date={day} tasks={tasks} save={save} compact />}
              </section>
            );
          })}
        </fieldset>
      </div>
    </div>
  );
}

function DayEditor({ date, tasks, save }: {
  date: string;
  tasks: ChecklistTask[];
  save: Save;
}) {
  const finished = tasks.filter((task) => task.completed).length;

  return (
    <section className="app-panel p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-text">Việc cần làm</h2>
          <p className="text-sm text-text-muted">
            <time dateTime={date}>{formatFriendlyDate(new Date(`${date}T00:00:00`))}/{date.slice(0, 4)}</time>
          </p>
        </div>
        <p className="shrink-0 rounded-full bg-surface-elevated px-2.5 py-1 text-xs font-bold text-text-muted tabular-nums" aria-live="polite">
          {finished}/{tasks.length}<span className="sr-only"> việc đã xong</span>
        </p>
      </div>
      <TaskEditor date={date} tasks={tasks} save={save} />
    </section>
  );
}

function TaskEditor({ date, tasks, save, compact = false }: {
  date: string;
  tasks: ChecklistTask[];
  save: Save;
  compact?: boolean;
}) {
  const [title, setTitle] = useState("");
  // Reuse the ID when retrying an add whose response was lost.
  const taskId = useRef<string | null>(null);

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    const id = taskId.current ??= crypto.randomUUID();
    void save(
      () => createClient().from("checklist_tasks").upsert(
        { id, checklist_date: date, title: trimmedTitle },
        { onConflict: "id", ignoreDuplicates: true },
      ),
      () => {
        taskId.current = null;
        setTitle("");
      },
    );
  }

  return (
    <>
      {tasks.length === 0 ? (
        !compact && <p className="mb-4 rounded-2xl border border-dashed border-border px-4 py-5 text-sm text-text-muted">
          Ngày này chưa có việc nào.
        </p>
      ) : (
        <ul className={compact ? "space-y-0.5" : "mb-4 space-y-2"}>
          {tasks.map((task) => (
            <li key={task.id} className={clsx(
              "flex",
              compact ? "items-start gap-0.5" : "items-center gap-2 rounded-xl border border-border bg-background-soft pr-2",
            )}>
              <label className={clsx(
                "flex min-w-0 flex-1 cursor-pointer",
                compact ? "items-start gap-1.5 py-1" : "items-center gap-3 px-3 py-2.5",
              )}>
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={(event) => {
                    const completed = event.target.checked;
                    void save(() => createClient().from("checklist_tasks").update({ completed }).eq("id", task.id));
                  }}
                  className={clsx(
                    "shrink-0 accent-mint focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none",
                    compact ? "mt-0.5 size-4" : "size-5",
                  )}
                />
                <span className={clsx("text-sm wrap-anywhere", task.completed ? "text-text-muted line-through" : "text-text")}>
                  {task.title}
                </span>
              </label>
              <button
                type="button"
                aria-label={`Xóa việc: ${task.title}`}
                onClick={() => void save(() => createClient().from("checklist_tasks").delete().eq("id", task.id))}
                className={clsx(
                  "grid shrink-0 place-items-center rounded-lg text-text-muted hover:bg-sad/15 hover:text-sad-soft focus-visible:ring-2 focus-visible:ring-sad focus-visible:outline-none disabled:opacity-50",
                  compact ? "size-6 text-base" : "size-9 text-xl",
                )}
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={addTask} className={compact ? "flex items-center gap-1" : "flex flex-wrap items-end gap-2"}>
        <label className={clsx("min-w-0 flex-1", !compact && "basis-32")}>
          <span className="sr-only">{compact ? `Tên việc ngày ${displayDate(date)}` : "Tên việc cần làm"}</span>
          <input
            value={title}
            onChange={(event) => { taskId.current = null; setTitle(event.target.value); }}
            required
            maxLength={200}
            placeholder={compact ? "Thêm việc" : "Nhập việc cần làm"}
            className={compact
              ? "min-h-9 w-full min-w-0 rounded-lg border border-border bg-background-soft px-2 text-sm text-text placeholder:text-text-muted focus-visible:border-mint focus-visible:outline-none"
              : inputClass}
          />
        </label>
        <button
          type="submit"
          disabled={!title.trim()}
          aria-label={compact ? `Thêm việc ngày ${displayDate(date)}` : undefined}
          className={compact
            ? "grid size-9 shrink-0 place-items-center rounded-lg bg-mint/15 text-lg font-bold text-mint-soft hover:bg-mint/25 focus-visible:outline-2 focus-visible:outline-mint disabled:opacity-40"
            : buttonClass}
        >
          {compact ? "+" : "Thêm việc"}
        </button>
      </form>
    </>
  );
}
