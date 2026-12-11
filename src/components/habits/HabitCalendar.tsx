"use client";

import { useState } from "react";
import clsx from "clsx";
import { isoDateOffset } from "@/lib/date";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const navClass =
  "grid size-10 shrink-0 place-items-center rounded-full text-lg text-text ring-1 ring-border transition-colors hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-30";

function shiftMonth(month: string, offset: number): string {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1 + offset, 1)).toISOString().slice(0, 7);
}

export default function HabitCalendar({
  dates,
  today,
  startDate,
  openDay,
  onToggleToday,
}: {
  dates: string[];
  today: string;
  startDate: string; // ngày tạo / tham gia, chỉ tính lỡ sau ngày này
  openDay: string; // các ngày trước ngày này đã chốt
  onToggleToday?: (checked: boolean) => void; // không truyền = chỉ xem
}) {
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const done = new Set(dates);

  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const leadingBlanks = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const days = Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const doneThisMonth = days.filter((date) => done.has(date)).length;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <button type="button" aria-label="Tháng trước" onClick={() => setMonth(shiftMonth(month, -1))} className={navClass}>
          ‹
        </button>
        <div className="text-center" aria-live="polite">
          <p className="font-display text-lg leading-tight font-bold text-text">
            Tháng {monthNumber}, {year}
          </p>
          <p className="text-xs text-text-muted">Đã điểm danh {doneThisMonth} ngày</p>
        </div>
        <button
          type="button"
          aria-label="Tháng sau"
          disabled={month >= thisMonth}
          onClick={() => setMonth(shiftMonth(month, 1))}
          className={navClass}
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 text-center" aria-hidden="true">
        {WEEKDAYS.map((label) => (
          <span key={label} className="pb-2 text-xs font-bold text-text-faint">
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1">
        {days.map((date, i) => {
          const checked = done.has(date);
          const isToday = date === today;
          const isFuture = date > today;
          const missed = !checked && date > startDate && date < openDay;
          const joinsPrev = checked && done.has(isoDateOffset(date, -1));
          const joinsNext = checked && done.has(isoDateOffset(date, 1));
          const label = `${date.slice(8)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;

          return (
            <button
              key={date}
              type="button"
              disabled={!isToday || !onToggleToday}
              aria-pressed={isToday ? checked : undefined}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${label}${checked ? ", đã điểm danh" : missed ? ", đã lỡ" : ""}`}
              title={isToday && onToggleToday ? (checked ? "Bỏ điểm danh hôm nay" : "Điểm danh hôm nay") : undefined}
              onClick={() => onToggleToday?.(!checked)}
              style={i === 0 ? { gridColumnStart: leadingBlanks + 1 } : undefined}
              className="group relative grid h-12 place-items-center focus-visible:outline-none sm:h-14"
            >
              {/* Dải nền nối các ngày liên tiếp thành một chuỗi streak. */}
              {(joinsPrev || joinsNext) && (
                <span
                  className={clsx(
                    "absolute inset-y-1 bg-primary/20 sm:inset-y-1.5",
                    joinsPrev ? "left-0" : "left-1/2 -ml-5 rounded-l-full sm:-ml-5.5",
                    joinsNext ? "right-0" : "right-1/2 -mr-5 rounded-r-full sm:-mr-5.5"
                  )}
                />
              )}
              <span
                className={clsx(
                  "relative grid size-10 place-items-center rounded-full text-sm font-bold tabular-nums transition-all group-focus-visible:outline-2 group-focus-visible:outline-text sm:size-11",
                  checked
                    ? "bg-linear-to-br from-primary-soft to-primary text-[#2a1a14] shadow-md shadow-primary/25"
                    : isToday && !missed
                      ? "text-primary-soft group-hover:bg-surface-elevated"
                      : isFuture
                        ? "text-text-faint opacity-40"
                        : "text-text-muted",
                  isToday && (checked ? "ring-2 ring-gold" : missed ? "ring-2 ring-sad" : "ring-2 ring-primary")
                )}
              >
                {Number(date.slice(8))}
                {missed && <span className="absolute bottom-1 size-1 rounded-full bg-sad" />}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-center text-xs text-text-muted">
        Quá giờ mà chưa điểm danh là lỡ và mất streak. Chấm đỏ là ngày đã lỡ.
      </p>
    </div>
  );
}
