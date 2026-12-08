"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import clsx from "clsx";
import { formatFriendlyDate, isoDateOffset } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";

type ChecklistTask = { id: string; title: string; completed: boolean };
type ChecklistData = { tasks: ChecklistTask[]; reward: number | null; dayReward: number; total: number };
type Save = (
  change: () => PromiseLike<{ error: unknown }>,
  onSaved?: () => void,
) => Promise<void>;

const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const maxReward = 2_147_483_647;
const minDate = "0001-01-01";
const maxDate = "9999-12-31";
const inputClass =
  "w-full min-w-0 rounded-xl border border-border bg-background-soft px-3 py-2.5 text-base text-text placeholder:text-text-muted focus-visible:border-mint focus-visible:outline-none disabled:opacity-60";
const buttonClass =
  "shrink-0 rounded-xl bg-mint px-4 py-2.5 text-sm font-extrabold text-[#12271e] hover:bg-mint-soft focus-visible:ring-2 focus-visible:ring-mint focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none disabled:opacity-50";
const dateButtonClass =
  "grid size-10 shrink-0 place-items-center rounded-xl border border-border text-lg text-text hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none disabled:opacity-40";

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

export default function Checklist({ today }: { today: string }) {
  const [date, setDate] = useState(today);
  const [dateDraft, setDateDraft] = useState<string | null>(null);
  const [invalidDate, setInvalidDate] = useState(false);
  const [data, setData] = useState<ChecklistData | null>(null);
  const [rewardDraft, setRewardDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const reward = data?.reward ?? null;
  const amount = Number(rewardDraft ?? reward ?? 0);
  const dayReward = data?.dayReward ?? 0;
  const allFinished = !!data?.tasks.length && data.tasks.every((task) => task.completed);

  useEffect(() => {
    const controller = new AbortController();
    readDay(date, controller.signal).then(
      (nextData) => {
        if (!controller.signal.aborted) setData(nextData);
      },
      () => {
        if (!controller.signal.aborted) setError("Không tải được checklist. Bạn thử lại nhé.");
      },
    );
    return () => controller.abort();
  }, [date, reload]);

  function selectDate(nextDate: string) {
    setDateDraft(null);
    setInvalidDate(false);
    if (nextDate === date || !/^\d{4}-\d{2}-\d{2}$/.test(nextDate) || nextDate < minDate || nextDate > maxDate) return;
    setData(null);
    setError(null);
    setDate(nextDate);
  }

  function changeDay(offset: number) {
    selectDate(isoDateOffset(date, offset).padStart(10, "0"));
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

  const save: Save = async (change, onSaved) => {
    setSaving(true);
    setError(null);
    try {
      const result = await change();
      if (result.error) throw result.error;
      try {
        setData(await readDay(date));
        onSaved?.();
      } catch {
        setData(null);
        setError("Đã lưu thay đổi. Bạn tải lại checklist để xem kết quả.");
      }
    } catch {
      setError("Không lưu được thay đổi. Bạn thử lại nhé.");
    } finally {
      setSaving(false);
    }
  };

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
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
        <section className="rounded-3xl border border-border bg-surface p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <label htmlFor="checklist-date" className="text-sm font-bold text-text-muted">Ngày checklist</label>
            <button
              type="button"
              disabled={saving || date === today}
              onClick={() => selectDate(today)}
              className="rounded-md text-sm font-bold text-mint hover:text-mint-soft focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none disabled:opacity-50"
            >
              Hôm nay
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Ngày trước" disabled={saving || date === minDate} onClick={() => changeDay(-1)} className={dateButtonClass}>
              <span aria-hidden="true">‹</span>
            </button>
            <div className="relative min-w-0 flex-1">
              <input
                id="checklist-date"
                type="text"
                value={dateDraft ?? date.split("-").reverse().join("/")}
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
            <button type="button" aria-label="Ngày sau" disabled={saving || date === maxDate} onClick={() => changeDay(1)} className={dateButtonClass}>
              <span aria-hidden="true">›</span>
            </button>
          </div>
          {invalidDate && (
            <p role="alert" className="mt-2 text-sm text-sad-soft">Nhập ngày hợp lệ theo dạng dd/mm/yyyy.</p>
          )}
        </section>
        <section className="flex flex-col justify-center rounded-3xl border border-mint/20 bg-mint/10 p-4 sm:p-5">
          <h2 className="text-sm font-bold text-mint-soft">Tổng tiền thưởng đã nhận</h2>
          <p className="mt-1 font-display text-3xl leading-tight font-extrabold wrap-anywhere text-mint tabular-nums" aria-live="polite">
            {data ? currency.format(data.total) : "—"}
          </p>
        </section>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sad/30 bg-sad/10 p-4 text-sm text-sad-soft">
          <p role="alert">{error}</p>
          {!data && (
            <button
              type="button"
              className="rounded-md font-bold underline focus-visible:ring-2 focus-visible:ring-sad focus-visible:outline-none"
              onClick={() => { setError(null); setReload((count) => count + 1); }}
            >
              Tải lại
            </button>
          )}
        </div>
      )}
      {data ? (
        <fieldset disabled={saving} aria-busy={saving} className="grid min-w-0 items-start gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]">
          <DayEditor key={date} date={date} tasks={data.tasks} save={save} />
          <section className="rounded-3xl border border-border bg-surface p-4 sm:p-5">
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
        <p role="status" className="rounded-3xl border border-border bg-surface p-5 text-sm text-text-muted">
          Đang tải checklist…
        </p>
      )}
    </div>
  );
}

function DayEditor({ date, tasks, save }: {
  date: string;
  tasks: ChecklistTask[];
  save: Save;
}) {
  const [title, setTitle] = useState("");
  // Reuse the ID when retrying an add whose response was lost.
  const taskId = useRef<string | null>(null);
  const finished = tasks.filter((task) => task.completed).length;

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
    <section className="rounded-3xl border border-border bg-surface p-4 sm:p-5">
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

      {tasks.length === 0 ? (
        <p className="mb-4 rounded-2xl border border-dashed border-border px-4 py-5 text-sm text-text-muted">
          Ngày này chưa có việc nào.
        </p>
      ) : (
        <ul className="mb-4 space-y-2">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-center gap-2 rounded-xl border border-border bg-background-soft pr-2">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={(event) => {
                    const completed = event.target.checked;
                    void save(() => createClient().from("checklist_tasks").update({ completed }).eq("id", task.id));
                  }}
                  className="size-5 shrink-0 accent-mint focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none"
                />
                <span className={clsx("text-sm wrap-anywhere", task.completed ? "text-text-muted line-through" : "text-text")}>
                  {task.title}
                </span>
              </label>
              <button
                type="button"
                aria-label={`Xóa việc: ${task.title}`}
                onClick={() => void save(() => createClient().from("checklist_tasks").delete().eq("id", task.id))}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-xl text-text-muted hover:bg-sad/15 hover:text-sad-soft focus-visible:ring-2 focus-visible:ring-sad focus-visible:outline-none disabled:opacity-50"
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={addTask} className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 basis-32">
          <span className="sr-only">Tên việc cần làm</span>
          <input
            value={title}
            onChange={(event) => { taskId.current = null; setTitle(event.target.value); }}
            required
            maxLength={200}
            placeholder="Nhập việc cần làm"
            className={inputClass}
          />
        </label>
        <button type="submit" disabled={!title.trim()} className={buttonClass}>Thêm việc</button>
      </form>
    </section>
  );
}
