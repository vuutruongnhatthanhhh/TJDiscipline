"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { AppPageHeader } from "@/components/AppPage";
import { fetchRows } from "@/lib/data/finance/fetch-rows";
import { formatDuration, monthRange, offsetDay, weekStart } from "@/lib/focus";
import { createClient } from "@/lib/supabase/client";

type Phase = "focus" | "break";
type Timer = {
  phase: Phase;
  duration: number; // giây
  running: boolean;
  endsAt: number | null; // ms, khi đang chạy
  remaining: number; // giây, khi đang tạm dừng
};
type Session = { focus_date: string; seconds: number };
type Range = "week" | "month";

const STORAGE_KEY = "focus.pomodoro.v1";
const focusPresets = [15, 25, 45, 50];
const breakPresets = [5, 10, 15];
const weekdayShort = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

const mintButton = "app-action bg-mint text-[#12271e] hover:bg-mint-soft focus-visible:outline-mint";
const ghostButton =
  "app-action border border-border text-text hover:bg-surface-elevated focus-visible:outline-mint";

function idleTimer(phase: Phase, minutes: number): Timer {
  return { phase, duration: minutes * 60, running: false, endsAt: null, remaining: minutes * 60 };
}

function loadTimer(): Timer {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const t = JSON.parse(raw) as Timer;
      if ((t.phase === "focus" || t.phase === "break") && t.duration > 0) return t;
    }
  } catch {
    // Dữ liệu hỏng thì bắt đầu lại.
  }
  return idleTimer("focus", 25);
}

function secondsLeft(timer: Timer, now: number) {
  return timer.running && timer.endsAt
    ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
    : timer.remaining;
}

function clock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export default function Pomodoro({ today }: { today: string }) {
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(0);
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [message, setMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [statsVersion, setStatsVersion] = useState(0);
  const finishing = useRef(false);

  // Khôi phục đồng hồ sau khi tải lại trang (chỉ chạy trên trình duyệt).
  useEffect(() => {
    queueMicrotask(() => {
      const restored = loadTimer();
      setTimer(restored);
      setNow(Date.now());
      if (restored.phase === "focus") setFocusMinutes(Math.round(restored.duration / 60));
    });
  }, []);

  useEffect(() => {
    if (timer) localStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
  }, [timer]);

  const saveFocus = useCallback(async (seconds: number) => {
    if (seconds < 1) return;
    const { error } = await createClient()
      .from("pomodoro_sessions")
      .insert({ focus_date: today, seconds: Math.min(seconds, 14400) });
    setSaveError(!!error);
    if (!error) setStatsVersion((v) => v + 1);
  }, [today]);

  const left = timer ? secondsLeft(timer, now) : 0;

  // Hết giờ: lưu phiên tập trung rồi chuyển sang giai đoạn kế tiếp.
  const complete = useCallback(async (finished: Timer) => {
    const wasFocus = finished.phase === "focus";
    const nextPhase: Phase = wasFocus ? "break" : "focus";
    setTimer(idleTimer(nextPhase, nextPhase === "focus" ? focusMinutes : breakMinutes));
    setMessage(wasFocus ? "Hết giờ tập trung! Nghỉ một chút nhé 🎉" : "Hết giờ nghỉ, sẵn sàng tập trung tiếp!");
    if (wasFocus) await saveFocus(finished.duration);
  }, [focusMinutes, breakMinutes, saveFocus]);

  const latest = useRef({ timer, complete });
  useEffect(() => {
    latest.current = { timer, complete };
  });

  useEffect(() => {
    if (!timer?.running) return;
    const id = setInterval(() => {
      const current = latest.current.timer;
      const time = Date.now();
      setNow(time);
      if (current?.running && secondsLeft(current, time) <= 0 && !finishing.current) {
        finishing.current = true;
        void latest.current.complete(current).finally(() => { finishing.current = false; });
      }
    }, 250);
    return () => clearInterval(id);
  }, [timer?.running]);

  function start() {
    if (!timer) return;
    setMessage(null);
    setNow(Date.now());
    setTimer({ ...timer, running: true, endsAt: Date.now() + timer.remaining * 1000 });
  }

  function pause() {
    if (!timer) return;
    setTimer({ ...timer, running: false, endsAt: null, remaining: secondsLeft(timer, Date.now()) });
  }

  // Kết thúc sớm: phần tập trung đã trôi qua (tính cả giây) vẫn được lưu.
  async function stop() {
    if (!timer) return;
    const elapsed = timer.duration - secondsLeft(timer, Date.now());
    const wasFocus = timer.phase === "focus";
    setTimer(idleTimer("focus", focusMinutes));
    if (wasFocus && elapsed >= 1) {
      await saveFocus(elapsed);
      setMessage(`Đã lưu ${formatDuration(elapsed)} tập trung.`);
    } else {
      setMessage(null);
    }
  }

  function choose(phase: Phase, minutes: number) {
    if (phase === "focus") setFocusMinutes(minutes);
    else setBreakMinutes(minutes);
    if (timer && !timer.running && timer.phase === phase) setTimer(idleTimer(phase, minutes));
  }

  function switchPhase(phase: Phase) {
    setMessage(null);
    setTimer(idleTimer(phase, phase === "focus" ? focusMinutes : breakMinutes));
  }

  const ready = timer !== null;
  const isFocus = timer?.phase !== "break";
  const progress = timer ? 1 - left / timer.duration : 0;
  const untouched = !!timer && !timer.running && timer.remaining === timer.duration;

  useEffect(() => {
    if (ready) document.title = timer?.running ? `${clock(left)} · Pomodoro` : "Pomodoro | Focus | TJDiscipline";
  }, [ready, timer?.running, left]);

  return (
    <>
      <AppPageHeader title="Pomodoro" context="Tập trung theo phiên, thời gian được lưu lại để thống kê." />

      <section aria-label="Đồng hồ Pomodoro" className="rounded-3xl border border-border bg-surface p-5 sm:p-8">
        <div role="group" aria-label="Giai đoạn" className="mx-auto flex w-fit gap-1 rounded-xl border border-border bg-background-soft p-1">
          {(["focus", "break"] as const).map((phase) => (
            <button
              key={phase}
              type="button"
              aria-pressed={timer?.phase === phase}
              disabled={!ready || !!timer?.running || (phase === timer?.phase)}
              onClick={() => switchPhase(phase)}
              className={clsx(
                "min-h-9 rounded-lg px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-mint",
                timer?.phase === phase ? "bg-mint/15 text-mint-soft" : "text-text-muted hover:bg-surface-elevated hover:text-text disabled:opacity-50",
              )}
            >
              {phase === "focus" ? "Tập trung" : "Nghỉ"}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-col items-center">
          <div
            className="grid size-56 place-items-center rounded-full sm:size-64"
            style={{
              background: `conic-gradient(${isFocus ? "var(--mint)" : "var(--gold)"} ${progress * 360}deg, var(--border) 0)`,
            }}
          >
            <div className="grid size-[calc(100%-1.25rem)] place-items-center rounded-full bg-surface">
              <p role="timer" aria-live="off" className="font-display text-6xl font-extrabold tabular-nums text-text sm:text-7xl">
                {ready ? clock(left) : "--:--"}
              </p>
            </div>
          </div>
          <p aria-live="polite" className="mt-4 min-h-6 text-sm text-text-muted">
            {message ?? (timer?.running ? (isFocus ? "Đang tập trung…" : "Đang nghỉ…") : "")}
          </p>
          {saveError && (
            <p role="alert" className="text-sm text-expense-soft">Không lưu được phiên vừa rồi, kiểm tra kết nối.</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          {timer?.running ? (
            <button type="button" onClick={pause} className={ghostButton}>Tạm dừng</button>
          ) : (
            <button type="button" disabled={!ready} onClick={start} className={mintButton}>
              {untouched ? "Bắt đầu" : "Tiếp tục"}
            </button>
          )}
          {!untouched && (
            <button type="button" onClick={stop} className={ghostButton}>
              {isFocus ? "Kết thúc & lưu" : "Bỏ qua nghỉ"}
            </button>
          )}
        </div>

        <div className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
          <Presets label="Thời gian tập trung" max={240} values={focusPresets} value={focusMinutes} disabled={!!timer?.running} onPick={(m) => choose("focus", m)} />
          <Presets label="Thời gian nghỉ" max={120} values={breakPresets} value={breakMinutes} disabled={!!timer?.running} onPick={(m) => choose("break", m)} />
        </div>
      </section>

      <Stats today={today} version={statsVersion} />
    </>
  );
}

function Presets({ label, values, value, max, disabled, onPick }: {
  label: string;
  values: number[];
  value: number;
  max: number;
  disabled: boolean;
  onPick: (minutes: number) => void;
}) {
  // Giá trị đang gõ dở (có thể rỗng); null nghĩa là hiện giá trị đang chọn.
  const [draft, setDraft] = useState<string | null>(null);
  const custom = !values.includes(value);

  function change(text: string) {
    const clean = text.replace(/\D/g, "").slice(0, 3);
    setDraft(clean);
    const minutes = Number(clean);
    if (clean && minutes >= 1 && minutes <= max) onPick(minutes);
  }

  return (
    <div>
      <p className="mb-2 text-sm font-bold text-text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        {values.map((m) => (
          <button
            key={m}
            type="button"
            disabled={disabled}
            aria-pressed={value === m}
            onClick={() => { setDraft(null); onPick(m); }}
            className={clsx(
              "min-h-10 rounded-xl border px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-mint disabled:opacity-50",
              value === m ? "border-mint/40 bg-mint/10 text-mint-soft" : "border-border text-text-muted hover:bg-surface-elevated hover:text-text",
            )}
          >
            {m} phút
          </button>
        ))}
        <label className="flex items-center gap-1.5 text-sm text-text-muted">
          <input
            type="text"
            inputMode="numeric"
            aria-label={`${label} tùy chỉnh (phút), từ 1 đến ${max}`}
            placeholder="Khác"
            disabled={disabled}
            value={draft ?? (custom ? String(value) : "")}
            onChange={(e) => change(e.target.value)}
            onBlur={() => setDraft(null)}
            className={clsx(
              "min-h-10 w-16 rounded-xl border bg-background-soft px-2 text-center text-base text-text placeholder:text-text-muted focus-visible:border-mint focus-visible:outline-none disabled:opacity-50",
              custom ? "border-mint/40" : "border-border",
            )}
          />
          phút
        </label>
      </div>
    </div>
  );
}

function Stats({ today, version }: { today: string; version: number }) {
  const [range, setRange] = useState<Range>("week");
  const [anchorWeek, setAnchorWeek] = useState(weekStart(today));
  const [month, setMonth] = useState(today.slice(0, 7));
  const [result, setResult] = useState<{ key: string; sessions: Session[] | null } | null>(null);

  const { from, to } = useMemo(
    () => (range === "week" ? { from: anchorWeek, to: offsetDay(anchorWeek, 6) } : monthRange(month)),
    [range, anchorWeek, month],
  );
  const key = `${from}|${to}|${version}`;

  useEffect(() => {
    const controller = new AbortController();
    const supabase = createClient();
    fetchRows<Session>((a, b) =>
      supabase
        .from("pomodoro_sessions")
        .select("focus_date, seconds")
        .gte("focus_date", from)
        .lte("focus_date", to)
        .order("focus_date")
        .order("created_at")
        .order("id")
        .range(a, b)
        .abortSignal(controller.signal),
    )
      .then((sessions) => { if (!controller.signal.aborted) setResult({ key, sessions }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ key, sessions: null }); });
    return () => controller.abort();
  }, [from, to, key]);

  const loading = result?.key !== key;
  const sessions = !loading ? result?.sessions ?? null : null;

  const days = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions ?? []) map.set(s.focus_date, (map.get(s.focus_date) ?? 0) + s.seconds);
    const list: { date: string; seconds: number }[] = [];
    for (let d = from; d <= to; d = offsetDay(d, 1)) list.push({ date: d, seconds: map.get(d) ?? 0 });
    return list;
  }, [sessions, from, to]);

  const total = days.reduce((sum, d) => sum + d.seconds, 0);
  const activeDays = days.filter((d) => d.seconds > 0).length;
  const peak = Math.max(1, ...days.map((d) => d.seconds));
  const canGoNext = range === "week" ? offsetDay(anchorWeek, 7) <= today : month < today.slice(0, 7);

  function shift(direction: -1 | 1) {
    if (range === "week") {
      setAnchorWeek(offsetDay(anchorWeek, 7 * direction));
      return;
    }
    const [y, m] = month.split("-").map(Number);
    const next = new Date(Date.UTC(y, m - 1 + direction, 1));
    setMonth(next.toISOString().slice(0, 7));
  }

  const navButton =
    "grid size-10 shrink-0 place-items-center rounded-xl border border-border text-lg text-text hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none disabled:opacity-40";
  const label = range === "week"
    ? `${from.split("-").reverse().slice(0, 2).join("/")} – ${to.split("-").reverse().join("/")}`
    : `Tháng ${month.slice(5)}/${month.slice(0, 4)}`;

  return (
    <section aria-label="Thống kê thời gian tập trung" className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-text">Thời gian tập trung</h2>
        <div role="group" aria-label="Khoảng thời gian" className="inline-flex gap-1 rounded-xl border border-border bg-background-soft p-1">
          {([["week", "Tuần"], ["month", "Tháng"]] as const).map(([value, text]) => (
            <button
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => setRange(value)}
              className={clsx(
                "min-h-9 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-mint",
                range === value ? "bg-mint/15 text-mint-soft" : "text-text-muted hover:bg-surface-elevated hover:text-text",
              )}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Kỳ trước" onClick={() => shift(-1)} className={navButton}>‹</button>
        {range === "month" ? (
          <input
            type="month"
            aria-label="Chọn tháng"
            value={month}
            max={today.slice(0, 7)}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="min-h-10 rounded-xl border border-border bg-background-soft px-3 text-base text-text focus-visible:border-mint focus-visible:outline-none"
          />
        ) : (
          <span className="min-w-36 text-center text-sm font-bold text-text">{label}</span>
        )}
        <button type="button" aria-label="Kỳ sau" disabled={!canGoNext} onClick={() => shift(1)} className={navButton}>›</button>
      </div>

      {sessions === null && !loading ? (
        <p role="alert" className="mt-5 text-sm text-expense-soft">Không tải được thống kê.</p>
      ) : (
        <>
          <dl className="mt-5 grid grid-cols-3 gap-3">
            <Metric term="Tổng thời gian" value={loading ? "—" : formatDuration(total)} />
            <Metric term="Ngày có tập trung" value={loading ? "—" : `${activeDays}/${days.length}`} />
            <Metric term="Trung bình / ngày có tập trung" value={loading ? "—" : formatDuration(activeDays ? Math.round(total / activeDays) : 0)} />
          </dl>

          <div
            role="img"
            aria-label={`Biểu đồ thời gian tập trung theo ngày, ${label}`}
            className={clsx("mt-5 flex h-40 items-end gap-px sm:gap-1", loading && "opacity-50")}
          >
            {days.map((d) => {
              const dayNum = Number(d.date.slice(8));
              const weekday = (new Date(`${d.date}T00:00:00Z`).getUTCDay() + 6) % 7;
              return (
                <div key={d.date} title={`${d.date.split("-").reverse().join("/")}: ${formatDuration(d.seconds)}`} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                  <div
                    className={clsx("w-full rounded-t-md", d.seconds > 0 ? "bg-mint" : "bg-border/60")}
                    style={{ height: `${Math.max(d.seconds > 0 ? 6 : 2, (d.seconds / peak) * 100)}%` }}
                  />
                  {range === "week" ? (
                    <span className="mt-1 text-center text-[0.65rem] text-text-muted">{weekdayShort[weekday]}</span>
                  ) : (
                    <span className="mt-1 text-center text-[0.6rem] text-text-faint">{dayNum % 5 === 0 || dayNum === 1 ? dayNum : " "}</span>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function Metric({ term, value }: { term: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-background-soft p-3">
      <dt className="text-xs text-text-muted">{term}</dt>
      <dd className="mt-1 font-display text-lg font-extrabold text-text">{value}</dd>
    </div>
  );
}
