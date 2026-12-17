"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import clsx from "clsx";
import { AppPageHeader } from "@/components/AppPage";
import Modal from "@/components/Modal";
import ConfirmModal from "@/components/habits/ConfirmModal";
import { fetchRows } from "@/lib/data/finance/fetch-rows";
import { formatFriendlyDate } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";

type ChecklistTask = { id: string; title: string; completed: boolean };
type DayReview = { achieved: string; improve: string };
type ChecklistData = {
  tasks: ChecklistTask[];
  reward: number | null;
  dayReward: number;
  total: number;
  review: DayReview | null;
};
type ReviewEntry = DayReview & { checklist_date: string };
type View = "day" | "week" | "review";
type Streak = { current: number; best: number; todayDone: boolean };
type WeekTask = ChecklistTask & { checklist_date: string };
type WeekData = { tasks: WeekTask[]; reviews: ReviewEntry[] };
type ChecklistResult<T> = { key: string; data: T | null; error: string | null };
type Save = (
  change: () => PromiseLike<{ error: unknown }>,
  onSaved?: () => void,
) => Promise<void>;

const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const maxReward = 2_147_483_647;
const minDate = "0001-01-01";
const maxDate = "9999-12-31";
const reviewMax = 2000;
const reviewPageSize = 20;
const views: { value: View; label: string }[] = [
  { value: "day", label: "Ngày" },
  { value: "week", label: "Tuần" },
  { value: "review", label: "Đánh giá" },
];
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
  const supabase = createClient();
  const dayQuery = supabase.rpc("get_checklist_day", { day: date });
  const reviewQuery = supabase
    .from("checklist_reviews")
    .select("achieved, improve")
    .eq("checklist_date", date);
  const [day, review] = await Promise.all([
    signal ? dayQuery.abortSignal(signal) : dayQuery,
    (signal ? reviewQuery.abortSignal(signal) : reviewQuery).maybeSingle<DayReview>(),
  ]);
  if (day.error || !day.data) throw day.error ?? new Error("Missing checklist data");
  if (review.error) throw review.error;
  return { ...day.data, review: review.data };
}

async function readReviews(offset: number, signal?: AbortSignal): Promise<ReviewEntry[]> {
  const query = createClient()
    .from("checklist_reviews")
    .select("checklist_date, achieved, improve")
    .order("checklist_date", { ascending: false })
    .range(offset, offset + reviewPageSize - 1);
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error) throw error;
  return data ?? [];
}

async function readWeek(weekStart: string, signal?: AbortSignal): Promise<WeekData> {
  const supabase = createClient();
  const weekEnd = offsetDate(weekStart, 6) ?? maxDate;
  const reviewQuery = supabase
    .from("checklist_reviews")
    .select("checklist_date, achieved, improve")
    .gte("checklist_date", weekStart)
    .lte("checklist_date", weekEnd);
  const [tasks, reviews] = await Promise.all([readWeekTasks(weekStart, weekEnd, signal), signal ? reviewQuery.abortSignal(signal) : reviewQuery]);
  if (reviews.error) throw reviews.error;
  return { tasks, reviews: reviews.data ?? [] };
}

function readWeekTasks(weekStart: string, weekEnd: string, signal?: AbortSignal) {
  const supabase = createClient();
  return fetchRows<WeekTask>((from, to) => {
    const query = supabase
      .from("checklist_tasks")
      .select("id, title, completed, checklist_date")
      .gte("checklist_date", weekStart)
      .lte("checklist_date", weekEnd)
      .order("checklist_date")
      .order("position")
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
  const [view, setView] = useState<View>("day");
  const [date, setDate] = useState(today);
  const [saving, setSavingState] = useState(false);
  // Mỗi lần lưu xong thì tải lại streak, vì đánh dấu / thêm / xóa việc đều có thể đổi streak.
  const [streakVersion, setStreakVersion] = useState(0);
  const setSaving = (next: boolean) => {
    setSavingState(next);
    if (!next) setStreakVersion((version) => version + 1);
  };
  const viewProps = { today, date, setDate, saving, setSaving };

  function openDay(nextDate: string) {
    setDate(nextDate);
    setView("day");
  }

  return (
    <>
      <AppPageHeader title="To Do List">
        <div className="flex flex-wrap items-center gap-2">
          <StreakBadge version={streakVersion} />
          <div role="group" aria-label="Chế độ xem" className="inline-flex gap-1 rounded-xl border border-border bg-surface p-1">
            {views.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={view === option.value}
                disabled={saving}
                onClick={() => setView(option.value)}
                className={clsx(
                  "min-h-9 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-mint disabled:opacity-50",
                  view === option.value ? "bg-mint/15 text-mint-soft" : "text-text-muted hover:bg-surface-elevated hover:text-text",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </AppPageHeader>
      {view === "day" ? (
        <DayView {...viewProps} />
      ) : view === "week" ? (
        <WeekView {...viewProps} openDay={openDay} />
      ) : (
        <ReviewHistory openDay={openDay} />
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
          <DayReviewEditor key={date} date={date} review={data.review} save={save} />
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
  const [reviewDate, setReviewDate] = useState<string | null>(null);
  const reviewOf = (day: string) => data?.reviews.find((review) => review.checklist_date === day) ?? null;

  function goToWeek(nextDate: string | null) {
    if (!nextDate || startOfWeek(nextDate) === weekStart) return;
    setReviewDate(null);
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
          className="grid min-w-0 grid-cols-[repeat(7,minmax(11rem,1fr))] gap-2"
        >
          {weekdays.map((weekday, index) => {
            const day = offsetDate(weekStart, index);
            const isToday = day === today;
            const tasks = data?.tasks.filter((task) => task.checklist_date === day);
            const review = day ? reviewOf(day) : null;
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
                {day && data && (
                  <button
                    type="button"
                    aria-label={`${review ? "Xem đánh giá" : "Thêm đánh giá"} ngày ${displayDate(day)}`}
                    onClick={() => setReviewDate(day)}
                    className={clsx(
                      "mt-auto flex min-h-9 items-center justify-center gap-1 rounded-lg px-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-mint",
                      review
                        ? "bg-gold/10 text-gold-soft hover:bg-gold/20"
                        : "border border-dashed border-border text-text-muted hover:bg-surface-elevated hover:text-text",
                    )}
                  >
                    <span aria-hidden="true">{review ? "📝" : "+"}</span>
                    {review ? "Đã đánh giá" : "Đánh giá"}
                  </button>
                )}
              </section>
            );
          })}
        </fieldset>
      </div>

      <Modal
        open={reviewDate !== null && data !== null}
        onClose={() => { if (!saving) setReviewDate(null); }}
        title={reviewDate ? `Đánh giá ${formatFriendlyDate(new Date(`${reviewDate}T00:00:00`))}/${reviewDate.slice(0, 4)}` : "Đánh giá ngày"}
      >
        {reviewDate && (
          <fieldset disabled={saving} aria-busy={saving} className="min-w-0">
            <ReviewForm
              key={reviewDate}
              date={reviewDate}
              review={reviewOf(reviewDate)}
              save={save}
              onSaved={() => setReviewDate(null)}
              stacked
            />
          </fieldset>
        )}
      </Modal>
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
  // Thứ tự tạm thời khi đang kéo thả / chờ lưu, để danh sách không nhảy về thứ tự cũ.
  const [order, setOrder] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChecklistTask | null>(null);
  const [deleting, setDeleting] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  const byId = new Map(tasks.map((task) => [task.id, task]));
  const shown = order && order.length === tasks.length && order.every((id) => byId.has(id))
    ? order.map((id) => byId.get(id)!)
    : tasks;
  const canReorder = tasks.length > 1;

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

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const nextTitle = editing.title.trim();
    if (!nextTitle) return;
    if (nextTitle === byId.get(editing.id)?.title) {
      setEditing(null);
      return;
    }
    void save(
      () => createClient().from("checklist_tasks").update({ title: nextTitle }).eq("id", editing.id),
      () => setEditing(null),
    );
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    await save(() => createClient().from("checklist_tasks").delete().eq("id", deleteTarget.id));
    setDeleting(false);
    setDeleteTarget(null);
  }

  async function commitOrder(ids: string[]) {
    if (ids.join() === tasks.map((task) => task.id).join()) {
      setOrder(null);
      return;
    }
    setOrder(ids);
    await save(() => createClient().rpc("reorder_checklist_tasks", { day: date, task_ids: ids }));
    setOrder(null);
  }

  function moveBy(id: string, step: number) {
    const ids = shown.map((task) => task.id);
    const from = ids.indexOf(id);
    const to = from + step;
    if (from < 0 || to < 0 || to >= ids.length) return;
    ids.splice(to, 0, ...ids.splice(from, 1));
    void commitOrder(ids);
  }

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, id: string) {
    if (event.button !== 0 || !canReorder) return;
    event.preventDefault();
    // Nghe trên window chứ không dùng pointer capture trên tay cầm: khi kéo xuống,
    // React di chuyển chính dòng đang kéo trong DOM nên tay cầm mất capture và
    // có lúc không nhận được pointerup, khiến thứ tự không được lưu.
    const pointerId = event.pointerId;
    let ids = shown.map((task) => task.id);
    setDragging(id);
    setOrder(ids);

    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const others = Array.from(listRef.current?.children ?? [])
        .filter((element): element is HTMLElement => element instanceof HTMLElement && element.dataset.id !== id);
      let index = others.findIndex((element) => {
        const rect = element.getBoundingClientRect();
        return moveEvent.clientY < rect.top + rect.height / 2;
      });
      if (index < 0) index = others.length;
      const next = ids.filter((taskId) => taskId !== id);
      next.splice(index, 0, id);
      if (next.join() !== ids.join()) {
        ids = next;
        setOrder(next);
      }
    };
    const stop = (cancelled: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", cancel);
      setDragging(null);
      if (cancelled) setOrder(null);
      else void commitOrder(ids);
    };
    const drop = (upEvent: PointerEvent) => {
      if (upEvent.pointerId === pointerId) stop(false);
    };
    const cancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId === pointerId) stop(true);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", cancel);
  }

  const iconButtonClass = clsx(
    "grid shrink-0 place-items-center rounded-lg text-text-muted focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50",
    compact ? "size-6 text-sm" : "size-9 text-base",
  );

  return (
    <>
      {tasks.length === 0 ? (
        !compact && <p className="mb-4 rounded-2xl border border-dashed border-border px-4 py-5 text-sm text-text-muted">
          Ngày này chưa có việc nào.
        </p>
      ) : (
        <ul ref={listRef} className={compact ? "space-y-0.5" : "mb-4 space-y-2"}>
          {shown.map((task, index) => (
            <li key={task.id} data-id={task.id} className={clsx(
              "flex",
              compact ? "items-start gap-0.5 rounded-lg" : "items-center gap-1 rounded-xl border border-border bg-background-soft pr-1.5",
              dragging === task.id && "relative z-10 bg-surface-elevated opacity-80 shadow-lg ring-1 ring-mint",
            )}>
              {canReorder && (
                <button
                  type="button"
                  aria-label={`Kéo để sắp xếp: ${task.title}. Dùng phím mũi tên lên/xuống để di chuyển`}
                  title="Kéo để sắp xếp"
                  onPointerDown={(event) => startDrag(event, task.id)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowUp" && index > 0) {
                      event.preventDefault();
                      moveBy(task.id, -1);
                    }
                    if (event.key === "ArrowDown" && index < shown.length - 1) {
                      event.preventDefault();
                      moveBy(task.id, 1);
                    }
                  }}
                  className={clsx(
                    "grid shrink-0 cursor-grab touch-none place-items-center rounded-lg text-text-faint select-none hover:text-text focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none active:cursor-grabbing disabled:opacity-50",
                    compact ? "mt-0.5 h-6 w-4 text-xs" : "ml-1 h-9 w-6 text-base",
                  )}
                >
                  <span aria-hidden="true">⠿</span>
                </button>
              )}
              {editing?.id === task.id ? (
                <form onSubmit={saveEdit} className={clsx("flex min-w-0 flex-1 items-center", compact ? "gap-0.5 py-0.5" : "gap-1.5 py-1.5", !canReorder && !compact && "pl-2")}>
                  <label className="min-w-0 flex-1">
                    <span className="sr-only">Sửa tên việc</span>
                    <input
                      value={editing.title}
                      onChange={(event) => setEditing({ id: task.id, title: event.target.value })}
                      onKeyDown={(event) => { if (event.key === "Escape") setEditing(null); }}
                      required
                      maxLength={200}
                      autoFocus
                      className={compact
                        ? "min-h-7 w-full min-w-0 rounded-md border border-mint bg-background-soft px-1.5 text-sm text-text focus-visible:outline-none"
                        : clsx(inputClass, "py-1.5")}
                    />
                  </label>
                  <button
                    type="submit"
                    aria-label="Lưu tên việc"
                    disabled={!editing.title.trim()}
                    className={clsx(iconButtonClass, "text-mint-soft hover:bg-mint/15 focus-visible:ring-mint")}
                  >
                    <span aria-hidden="true">✓</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Hủy sửa"
                    onClick={() => setEditing(null)}
                    className={clsx(iconButtonClass, "hover:bg-surface-elevated hover:text-text focus-visible:ring-mint")}
                  >
                    <span aria-hidden="true">↺</span>
                  </button>
                </form>
              ) : (
                <>
                  <label className={clsx(
                    "flex min-w-0 flex-1 cursor-pointer",
                    compact ? "items-start gap-1.5 py-1" : "items-center gap-3 py-2.5",
                    !compact && (canReorder ? "pl-1" : "pl-3"),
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
                    aria-label={`Sửa việc: ${task.title}`}
                    title="Sửa"
                    onClick={() => setEditing({ id: task.id, title: task.title })}
                    className={clsx(iconButtonClass, "hover:bg-mint/15 hover:text-mint-soft focus-visible:ring-mint")}
                  >
                    <span aria-hidden="true">✎</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Xóa việc: ${task.title}`}
                    title="Xóa"
                    onClick={() => setDeleteTarget(task)}
                    className={clsx(iconButtonClass, "hover:bg-sad/15 hover:text-sad-soft focus-visible:ring-sad", compact ? "text-base" : "text-xl")}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </>
              )}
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

      <ConfirmModal
        open={deleteTarget !== null}
        title="Xóa việc này?"
        confirmLabel="Xóa"
        busy={deleting}
        onCancel={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={() => void confirmDelete()}
      >
        Việc <strong className="text-text">“{deleteTarget?.title}”</strong> sẽ bị xóa khỏi ngày {displayDate(date)}. Không thể hoàn tác.
      </ConfirmModal>
    </>
  );
}

function DayReviewEditor({ date, review, save }: {
  date: string;
  review: DayReview | null;
  save: Save;
}) {
  return (
    <section className="app-panel p-4 sm:p-5 @xl/page:col-span-2">
      <h2 className="font-display text-xl font-bold text-text">Đánh giá ngày</h2>
      <p className="mt-1 text-sm text-text-muted">Nhìn lại ngày này để ngày mai làm tốt hơn.</p>
      <div className="mt-4">
        <ReviewForm date={date} review={review} save={save} />
      </div>
    </section>
  );
}

function ReviewForm({ date, review, save, onSaved, stacked = false }: {
  date: string;
  review: DayReview | null;
  save: Save;
  onSaved?: () => void;
  stacked?: boolean;
}) {
  const [achievedDraft, setAchievedDraft] = useState<string | null>(null);
  const [improveDraft, setImproveDraft] = useState<string | null>(null);
  const achieved = achievedDraft ?? review?.achieved ?? "";
  const improve = improveDraft ?? review?.improve ?? "";
  const changed =
    achieved.trim() !== (review?.achieved ?? "") || improve.trim() !== (review?.improve ?? "");

  function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changed) return;
    const nextAchieved = achieved.trim();
    const nextImprove = improve.trim();
    const supabase = createClient();
    void save(
      () => nextAchieved || nextImprove
        ? supabase.from("checklist_reviews").upsert(
            { checklist_date: date, achieved: nextAchieved, improve: nextImprove, updated_at: new Date().toISOString() },
            { onConflict: "user_id,checklist_date" },
          )
        : supabase.from("checklist_reviews").delete().eq("checklist_date", date),
      () => {
        setAchievedDraft(null);
        setImproveDraft(null);
        onSaved?.();
      },
    );
  }

  return (
    <form onSubmit={saveReview} className="space-y-3">
      <div className={clsx("grid gap-3", !stacked && "@xl/page:grid-cols-2")}>
        <ReviewField
          label="Những gì đã đạt được"
          tone="mint"
          value={achieved}
          placeholder="Hôm nay mình đã làm tốt điều gì?"
          onChange={setAchievedDraft}
        />
        <ReviewField
          label="Những gì cần khắc phục"
          tone="gold"
          value={improve}
          placeholder="Điều gì cần làm tốt hơn vào ngày mai?"
          onChange={setImproveDraft}
        />
      </div>
      <div className="flex justify-end">
        <button type="submit" disabled={!changed} className={buttonClass}>
          Lưu đánh giá
        </button>
      </div>
    </form>
  );
}

function ReviewField({ label, tone, value, placeholder, onChange }: {
  label: string;
  tone: "mint" | "gold";
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className={clsx("mb-1.5 block text-sm font-bold", tone === "mint" ? "text-mint-soft" : "text-gold-soft")}>
        {label}
      </span>
      <textarea
        value={value}
        rows={5}
        maxLength={reviewMax}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={clsx(inputClass, "resize-y leading-relaxed")}
      />
    </label>
  );
}

function ReviewHistory({ openDay }: { openDay: (date: string) => void }) {
  const [entries, setEntries] = useState<ReviewEntry[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    readReviews(0, controller.signal).then(
      (page) => {
        if (controller.signal.aborted) return;
        setEntries(page);
        setHasMore(page.length === reviewPageSize);
        setError(null);
      },
      () => {
        if (!controller.signal.aborted) setError("Không tải được các đánh giá. Bạn thử lại nhé.");
      },
    );
    return () => controller.abort();
  }, [reload]);

  async function loadMore() {
    if (!entries || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await readReviews(entries.length);
      const seen = new Set(entries.map((entry) => entry.checklist_date));
      setEntries([...entries, ...page.filter((entry) => !seen.has(entry.checklist_date))]);
      setHasMore(page.length === reviewPageSize);
    } catch {
      setError("Không tải thêm được đánh giá. Bạn thử lại nhé.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <ChecklistError
          message={error}
          retry={entries ? undefined : () => { setError(null); setReload((count) => count + 1); }}
        />
      )}
      {!entries ? (
        !error && <p role="status" className="app-panel p-5 text-sm text-text-muted">Đang tải các đánh giá…</p>
      ) : entries.length === 0 ? (
        <p className="app-panel p-5 text-sm text-text-muted">
          Chưa có đánh giá nào. Mở một ngày ở chế độ <strong className="text-text">Ngày</strong> và điền phần Đánh giá ngày nhé.
        </p>
      ) : (
        <ol className="space-y-3">
          {entries.map((entry) => (
            <li key={entry.checklist_date} className="app-panel p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-text">
                  <time dateTime={entry.checklist_date}>
                    {formatFriendlyDate(new Date(`${entry.checklist_date}T00:00:00`))}/{entry.checklist_date.slice(0, 4)}
                  </time>
                </h2>
                <button type="button" onClick={() => openDay(entry.checklist_date)} className={shortcutClass}>
                  Mở ngày này
                </button>
              </div>
              <div className="grid gap-3 @xl/page:grid-cols-2">
                <ReviewText label="Đã đạt được" tone="mint" text={entry.achieved} />
                <ReviewText label="Cần khắc phục" tone="gold" text={entry.improve} />
              </div>
            </li>
          ))}
        </ol>
      )}
      {entries && hasMore && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void loadMore()}
            className="rounded-xl px-4 py-2.5 text-sm font-bold text-text-muted ring-1 ring-border hover:bg-surface-elevated disabled:opacity-50"
          >
            {loadingMore ? "Đang tải…" : "Xem thêm"}
          </button>
        </div>
      )}
    </div>
  );
}

function ReviewText({ label, tone, text }: { label: string; tone: "mint" | "gold"; text: string }) {
  return (
    <div className={clsx(
      "min-w-0 rounded-xl border px-3 py-2.5",
      tone === "mint" ? "border-mint/20 bg-mint/5" : "border-gold/20 bg-gold/5",
    )}>
      <h3 className={clsx("text-sm font-bold", tone === "mint" ? "text-mint-soft" : "text-gold-soft")}>{label}</h3>
      <p className={clsx("mt-1 text-sm leading-relaxed whitespace-pre-line wrap-anywhere", text ? "text-text" : "text-text-muted italic")}>
        {text || "Chưa ghi"}
      </p>
    </div>
  );
}

function StreakBadge({ version }: { version: number }) {
  const [streak, setStreak] = useState<Streak | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    createClient()
      .rpc("get_checklist_streak")
      .abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (!controller.signal.aborted && !error && data) setStreak(data as Streak);
      });
    return () => controller.abort();
  }, [version]);

  const current = streak?.current ?? 0;
  const status = !streak
    ? "Đang tải…"
    : streak.todayDone
    ? "Hôm nay đã xong ✓"
    : current > 0
    ? "Hoàn thành hôm nay để giữ streak"
    : "Hoàn thành hết việc hôm nay để bắt đầu";

  return (
    <div
      aria-live="polite"
      className={clsx(
        "flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-1.5",
        current > 0 ? "border-gold/30 bg-gold/10" : "border-border bg-surface",
      )}
    >
      <span aria-hidden="true" className={clsx("text-2xl leading-none", current === 0 && "opacity-40 grayscale")}>🔥</span>
      <div className="min-w-0">
        <p className="text-sm leading-tight font-bold text-text">
          <span className={clsx("font-display text-lg font-extrabold tabular-nums", current > 0 ? "text-gold" : "text-text-muted")}>
            {streak ? current : "—"}
          </span>{" "}
          ngày liên tiếp
          {streak && streak.best > 0 && (
            <span className="ml-1.5 text-xs font-medium text-text-muted">· Kỷ lục {streak.best}</span>
          )}
        </p>
        <p className="text-xs text-text-muted">{status}</p>
      </div>
    </div>
  );
}
