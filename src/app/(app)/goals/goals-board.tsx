"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import ConfirmModal from "@/components/habits/ConfirmModal";
import HabitCalendar from "@/components/habits/HabitCalendar";
import HabitRow from "@/components/habits/HabitRow";
import HabitStats from "@/components/habits/HabitStats";
import { primaryClass } from "@/components/habits/styles";
import TaskForm from "@/components/habits/TaskForm";
import InviteForm, { PlayerPicker } from "@/components/InviteForm";
import Modal from "@/components/Modal";
import Skeleton from "@/components/Skeleton";
import { messageOf, sendJson } from "@/lib/api-client";
import { formatFriendlyDate, vnTodayISO } from "@/lib/date";
import {
  computeHabitStats,
  countMissedDays,
  formatDeadline,
  isClosed,
  openDayOf,
  withDate,
  type SharedTask,
  type SharedTaskMember,
  type TaskFields,
} from "@/lib/habits";
import { useNow } from "@/lib/use-now";

const smallButtonClass =
  "shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-text-muted ring-1 ring-border hover:bg-surface-elevated";

// Hộp thoại đang mở.
type Dialog =
  | { type: "create" }
  | { type: "invite"; task: SharedTask }
  | { type: "edit"; task: SharedTask }
  | { type: "delete"; task: SharedTask }
  | { type: "leave"; task: SharedTask }
  | { type: "remove"; task: SharedTask; member: SharedTaskMember };

export default function GoalsBoard({ initialNow }: { initialNow: number }) {
  const now = useNow(initialNow);
  const today = vnTodayISO(now);
  const [myId, setMyId] = useState("");
  const [tasks, setTasks] = useState<SharedTask[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(new Set<string>());
  // Tăng mỗi khi có thay đổi, để bỏ qua lần tải bắt đầu trước thay đổi đó.
  const version = useRef(0);

  const load = useCallback(async () => {
    const startedAt = version.current;
    try {
      const data = await sendJson("/api/goals", "GET");
      if (version.current !== startedAt) return;
      setMyId(data.myId);
      setTasks(data.tasks);
    } catch {
      if (version.current === startedAt) setError("Không tải được mục tiêu. Bạn thử lại nhé.");
    }
  }, []);

  // Tải lại định kỳ để thấy người khác vừa điểm danh.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const refresh = () => {
      if (document.hidden) return;
      void load();
    };
    const id = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const statusOf = (task: SharedTask) => task.members.find((m) => m.userId === myId)?.status;
  const invites = tasks?.filter((t) => statusOf(t) === "pending") ?? [];
  const joined = tasks?.filter((t) => statusOf(t) === "accepted") ?? [];
  const selected = joined.find((t) => t.id === selectedId) ?? joined[0] ?? null;
  const myDates = (task: SharedTask) => task.members.find((m) => m.userId === myId)?.dates ?? [];
  const doneToday = joined.filter((t) => myDates(t).includes(today)).length;

  // Gọi API rồi tải lại danh sách. Trả về dữ liệu, hoặc null nếu lỗi.
  async function run(url: string, method: string, body?: unknown) {
    if (busy) return null;
    setBusy(true);
    setError(null);
    version.current += 1;
    try {
      return await sendJson(url, method, body);
    } catch (err) {
      setError(messageOf(err));
      return null;
    } finally {
      version.current += 1;
      await load();
      setDialog(null);
      setBusy(false);
    }
  }

  function applyMine(taskId: string, date: string, checked: boolean) {
    setTasks(
      (prev) =>
        prev?.map((t) =>
          t.id !== taskId
            ? t
            : { ...t, members: t.members.map((m) => (m.userId === myId ? { ...m, dates: withDate(m.dates, date, checked) } : m)) }
        ) ?? null
    );
  }

  // Cập nhật giao diện ngay, lưu lỗi thì trả lại như cũ.
  async function setCheckedToday(taskId: string, checked: boolean) {
    const date = vnTodayISO();
    if (pending.current.has(taskId)) return;
    pending.current.add(taskId);
    version.current += 1;
    setError(null);
    applyMine(taskId, date, checked);
    try {
      await sendJson(`/api/goals/${taskId}/checkin`, "POST", { checked });
    } catch (err) {
      applyMine(taskId, date, !checked);
      setError(messageOf(err));
    } finally {
      pending.current.delete(taskId);
      version.current += 1;
    }
  }

  async function createTask(fields: TaskFields, inviteIds: string[]) {
    const data = await run("/api/goals", "POST", { ...fields, inviteIds });
    if (data) setSelectedId(data.id);
  }

  return (
    <div className="flex flex-col gap-5 px-5 pt-6 md:mx-auto md:max-w-5xl md:px-10 md:py-10">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-text-muted">{formatFriendlyDate(new Date(`${today}T00:00:00`))}</p>
          <h1 className="font-display text-2xl font-bold text-text">Mục tiêu</h1>
        </div>
        {joined.length > 0 && (
          <p
            aria-live="polite"
            className={clsx(
              "rounded-full px-3 py-1.5 text-sm font-bold tabular-nums ring-1",
              doneToday === joined.length ? "bg-mint/15 text-mint ring-mint/30" : "bg-surface text-text-muted ring-border"
            )}
          >
            Hôm nay {doneToday}/{joined.length}
          </p>
        )}
      </header>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-sad/15 px-4 py-3 text-sm text-sad-soft">
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              void load();
            }}
            className="shrink-0 font-bold underline"
          >
            Tải lại
          </button>
        </div>
      )}

      {invites.map((task) => (
        <div
          key={task.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/25 bg-gold/10 p-4"
        >
          <p className="min-w-0 text-sm wrap-anywhere text-gold-soft">
            💌 <b>{task.members.find((m) => m.userId === task.ownerId)?.name}</b> mời bạn cùng điểm danh <b>{task.title}</b>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => run(`/api/goals/${task.id}/respond`, "POST", { accept: false })}
              className="rounded-xl px-4 py-2 text-sm font-bold text-text-muted ring-1 ring-border hover:bg-surface-elevated disabled:opacity-50"
            >
              Từ chối
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (await run(`/api/goals/${task.id}/respond`, "POST", { accept: true })) setSelectedId(task.id);
              }}
              className="rounded-xl bg-gold px-4 py-2 text-sm font-bold text-[#2a1f0a] hover:bg-gold-soft disabled:opacity-50"
            >
              Tham gia
            </button>
          </div>
        </div>
      ))}

      {!tasks ? (
        !error && (
          <div className="grid gap-5 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
            <Skeleton className="h-64 rounded-3xl" />
            <Skeleton className="h-120 rounded-3xl" />
          </div>
        )
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          <section className="flex min-w-0 flex-col gap-3">
            {joined.map((task) => {
              const dates = myDates(task);
              const members = task.members.filter((m) => m.status === "accepted");
              const isOwner = task.ownerId === myId;
              return (
                <HabitRow
                  key={task.id}
                  title={task.title}
                  note={[
                    `Trước ${formatDeadline(task)}`,
                    members.length > 1 && `hôm nay ${members.filter((m) => m.dates.includes(today)).length}/${members.length} người`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  checked={dates.includes(today)}
                  closed={isClosed(task, now)}
                  streak={computeHabitStats(dates, openDayOf(task, now)).streak}
                  selected={task.id === selected?.id}
                  removeLabel={isOwner ? "Xoá task" : "Rời task"}
                  onSelect={() => setSelectedId(task.id)}
                  onToggle={(checked) => setCheckedToday(task.id, checked)}
                  onRemove={() => setDialog({ type: isOwner ? "delete" : "leave", task })}
                />
              );
            })}
            <button type="button" onClick={() => setDialog({ type: "create" })} className={primaryClass}>
              + Tạo task chung
            </button>
          </section>

          {selected ? (
            <TaskDetail
              key={selected.id}
              task={selected}
              myId={myId}
              now={now}
              onEdit={() => setDialog({ type: "edit", task: selected })}
              onInvite={() => setDialog({ type: "invite", task: selected })}
              onRemoveMember={(member) => setDialog({ type: "remove", task: selected, member })}
              onToggleToday={(checked) => setCheckedToday(selected.id, checked)}
            />
          ) : (
            <div className="rounded-3xl border border-dashed border-border p-10 text-center">
              <p className="text-4xl">🎯</p>
              <p className="mt-3 font-display text-lg font-bold text-text">Chưa có task chung nào</p>
              <p className="mt-1 text-sm text-text-muted">Tạo một task và mời mọi người cùng điểm danh mỗi ngày.</p>
            </div>
          )}
        </div>
      )}

      <Modal open={dialog?.type === "create"} onClose={() => setDialog(null)} title="Tạo task chung">
        <CreateForm busy={busy} onCancel={() => setDialog(null)} onSubmit={createTask} />
      </Modal>

      <Modal open={dialog?.type === "invite"} onClose={() => setDialog(null)} title="Mời cùng điểm danh">
        {dialog?.type === "invite" && (
          <InviteForm
            busy={busy}
            excludeIds={dialog.task.members.map((m) => m.userId)}
            onSubmit={(userIds) => run(`/api/goals/${dialog.task.id}/members`, "POST", { userIds })}
          />
        )}
      </Modal>

      <Modal open={dialog?.type === "edit"} onClose={() => setDialog(null)} title="Sửa task">
        {dialog?.type === "edit" && (
          <TaskForm
            initial={dialog.task}
            submitLabel="Lưu"
            busy={busy}
            onCancel={() => setDialog(null)}
            onSubmit={(fields) => run(`/api/goals/${dialog.task.id}`, "PATCH", fields)}
          />
        )}
      </Modal>

      <ConfirmModal
        open={dialog?.type === "delete"}
        title="Xoá task?"
        confirmLabel="Xoá task"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() => dialog?.type === "delete" && run(`/api/goals/${dialog.task.id}`, "DELETE")}
      >
        Task <b className="text-text">{dialog?.type === "delete" && dialog.task.title}</b> cùng lịch sử điểm danh của{" "}
        <b className="text-text">tất cả mọi người</b> sẽ bị xoá, không khôi phục được.
      </ConfirmModal>

      <ConfirmModal
        open={dialog?.type === "leave"}
        title="Rời task?"
        confirmLabel="Rời task"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() => dialog?.type === "leave" && run(`/api/goals/${dialog.task.id}/members/${myId}`, "DELETE")}
      >
        Bạn sẽ rời <b className="text-text">{dialog?.type === "leave" && dialog.task.title}</b>. Lịch sử điểm danh và streak của
        bạn trong task này sẽ bị xoá, không khôi phục được.
      </ConfirmModal>

      <ConfirmModal
        open={dialog?.type === "remove"}
        title="Bỏ người này khỏi task?"
        confirmLabel="Bỏ khỏi task"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() =>
          dialog?.type === "remove" && run(`/api/goals/${dialog.task.id}/members/${dialog.member.userId}`, "DELETE")
        }
      >
        <b className="text-text">{dialog?.type === "remove" && dialog.member.name}</b> sẽ không còn trong task này, lịch sử điểm
        danh của họ ở đây cũng bị xoá, không khôi phục được.
      </ConfirmModal>
    </div>
  );
}

function TaskDetail({
  task,
  myId,
  now,
  onEdit,
  onInvite,
  onRemoveMember,
  onToggleToday,
}: {
  task: SharedTask;
  myId: string;
  now: Date;
  onEdit: () => void;
  onInvite: () => void;
  onRemoveMember: (member: SharedTaskMember) => void;
  onToggleToday: (checked: boolean) => void;
}) {
  const [viewId, setViewId] = useState(myId); // đang xem lịch của ai
  const today = vnTodayISO(now);
  const openDay = openDayOf(task, now);
  const closed = isClosed(task, now);
  const isOwner = task.ownerId === myId;
  const accepted = task.members.filter((m) => m.status === "accepted");
  const viewing = accepted.find((m) => m.userId === viewId) ?? accepted.find((m) => m.userId === myId);

  return (
    <section className="min-w-0 rounded-3xl bg-surface p-4 ring-1 ring-border sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold wrap-anywhere text-text">{task.title}</h2>
          <p className="text-sm text-text-muted">
            ⏰ {task.checkTime} + {task.windowMinutes} phút · hạn {formatDeadline(task)}
          </p>
        </div>
        {isOwner && (
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={onInvite} className={smallButtonClass}>
              + Mời
            </button>
            <button type="button" onClick={onEdit} className={smallButtonClass}>
              Sửa
            </button>
          </div>
        )}
      </div>

      <ul className="mt-4 flex flex-col gap-1.5">
        {task.members.map((member) => {
          const isPending = member.status === "pending";
          const done = member.dates.includes(today);
          const isViewing = member.userId === viewing?.userId;
          return (
            <li
              key={member.userId}
              className={clsx("flex items-center rounded-xl", isViewing ? "bg-primary/10 ring-1 ring-primary/40" : "bg-background-soft")}
            >
              <button
                type="button"
                disabled={isPending}
                aria-pressed={isViewing}
                onClick={() => setViewId(member.userId)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    "grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold",
                    done ? "bg-linear-to-br from-primary-soft to-primary text-[#2a1a14]" : "bg-surface-elevated text-text-muted"
                  )}
                >
                  {done ? "✓" : member.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-text">
                    {member.name}
                    {member.userId === myId && " (bạn)"}
                  </span>
                  <span className="block text-xs text-text-muted">
                    {isPending
                      ? "Đang chờ nhận lời"
                      : done
                        ? "Đã điểm danh hôm nay"
                        : closed
                          ? "Đã quá giờ hôm nay"
                          : "Chưa điểm danh hôm nay"}
                  </span>
                </span>
                {!isPending && (
                  <span className="shrink-0 text-sm font-bold text-gold tabular-nums">
                    🔥 {computeHabitStats(member.dates, openDay).streak}
                  </span>
                )}
              </button>
              {isOwner && member.userId !== myId && (
                <button
                  type="button"
                  onClick={() => onRemoveMember(member)}
                  aria-label={`Bỏ ${member.name} khỏi task`}
                  title="Bỏ khỏi task"
                  className="mr-1 grid size-9 shrink-0 place-items-center rounded-full text-lg text-text-faint hover:bg-sad/15 hover:text-sad-soft"
                >
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <MissedSummary members={accepted} myId={myId} openDay={openDay} />

      {viewing && (
        <>
          <HabitStats dates={viewing.dates} startDate={viewing.joinedOn ?? today} openDay={openDay} />
          <HabitCalendar
            dates={viewing.dates}
            today={today}
            startDate={viewing.joinedOn ?? today}
            openDay={openDay}
            onToggleToday={viewing.userId === myId && !closed ? onToggleToday : undefined}
          />
        </>
      )}
    </section>
  );
}

// Tổng hợp số ngày lỡ, người lỡ nhiều nhất ở trên.
function MissedSummary({ members, myId, openDay }: { members: SharedTaskMember[]; myId: string; openDay: string }) {
  const rows = members
    .map((m) => ({ ...m, missed: m.joinedOn ? countMissedDays(m.dates, m.joinedOn, openDay) : 0 }))
    .sort((a, b) => b.missed - a.missed);

  return (
    <div className="mt-5 rounded-2xl bg-background-soft p-4">
      <table className="w-full text-sm">
        <caption className="mb-2 text-left font-display text-base font-bold text-text">Tổng hợp số ngày lỡ</caption>
        <thead>
          <tr className="text-xs text-text-muted">
            <th scope="col" className="pb-2 text-left font-semibold">Thành viên</th>
            <th scope="col" className="pb-2 pl-3 text-right font-semibold whitespace-nowrap">Điểm danh</th>
            <th scope="col" className="pb-2 pl-3 text-right font-semibold">Lỡ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.userId} className="border-t border-border">
              <th scope="row" className="py-2.5 text-left font-semibold wrap-anywhere text-text">
                {m.name}
                {m.userId === myId && " (bạn)"}
              </th>
              <td className="py-2.5 pl-3 text-right whitespace-nowrap text-text-muted tabular-nums">{m.dates.length} ngày</td>
              <td
                className={clsx(
                  "py-2.5 pl-3 text-right font-bold whitespace-nowrap tabular-nums",
                  m.missed > 0 ? "text-sad-soft" : "text-mint"
                )}
              >
                {m.missed} ngày
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CreateForm({
  busy,
  onCancel,
  onSubmit,
}: {
  busy: boolean;
  onCancel: () => void;
  onSubmit: (fields: TaskFields, inviteIds: string[]) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);

  return (
    <TaskForm submitLabel="Tạo task" busy={busy} onCancel={onCancel} onSubmit={(fields) => onSubmit(fields, picked)}>
      <PlayerPicker legend="Mời ai cùng điểm danh? (có thể mời sau)" picked={picked} onChange={setPicked} />
    </TaskForm>
  );
}
