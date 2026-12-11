import { diffInDays, isoDateOffset, vnMinutesOfDay, vnTodayISO } from "./date";

// Giờ điểm danh + số phút linh hoạt. Điểm danh được tới hết hạn, quá hạn là lỡ.
export interface Schedule {
  checkTime: string; // HH:MM
  windowMinutes: number;
}

export interface TaskFields extends Schedule {
  title: string;
}

export interface Habit extends TaskFields {
  id: string;
  createdOn: string;
  dates: string[]; // các ngày đã điểm danh, YYYY-MM-DD, tăng dần
}

export interface SharedTaskMember {
  userId: string;
  name: string;
  status: "pending" | "accepted";
  joinedOn: string | null; // null khi chưa nhận lời mời
  dates: string[];
}

export interface SharedTask extends TaskFields {
  id: string;
  ownerId: string;
  members: SharedTaskMember[];
}

export interface Player {
  id: string;
  name: string;
}

const DAY_MINUTES = 24 * 60;

function deadlineMinutes({ checkTime, windowMinutes }: Schedule): number {
  const [h, m] = checkTime.split(":").map(Number);
  return Math.min(DAY_MINUTES, h * 60 + m + windowMinutes);
}

export function formatDeadline(schedule: Schedule): string {
  const total = deadlineMinutes(schedule);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// Hôm nay đã quá hạn điểm danh chưa (giờ Việt Nam).
export function isClosed(schedule: Schedule, now: Date): boolean {
  return vnMinutesOfDay(now) >= deadlineMinutes(schedule);
}

// Ngày đầu tiên còn chưa chốt: hôm nay nếu còn hạn, ngày mai nếu đã quá hạn.
// Mọi ngày trước đó mà không điểm danh là lỡ.
export function openDayOf(schedule: Schedule, now: Date): string {
  const today = vnTodayISO(now);
  return isClosed(schedule, now) ? isoDateOffset(today, 1) : today;
}

export interface HabitStats {
  streak: number;
  best: number;
  total: number;
}

// Lỡ một ngày là mất streak, lần điểm danh kế tiếp tính lại từ 1.
export function computeHabitStats(dates: string[], openDay: string): HabitStats {
  let run = 0;
  let best = 0;
  let previous: string | null = null;
  for (const date of dates) {
    run = previous && diffInDays(previous, date) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }

  const alive = previous !== null && previous >= isoDateOffset(openDay, -1);
  return { streak: alive ? run : 0, best, total: dates.length };
}

// Số ngày lỡ, tính từ sau ngày bắt đầu (tạo / tham gia task).
export function countMissedDays(dates: string[], startDate: string, openDay: string): number {
  const days = diffInDays(startDate, openDay) - 1;
  const checked = dates.filter((date) => date > startDate && date < openDay).length;
  return Math.max(0, days - checked);
}

export function withDate(dates: string[], date: string, checked: boolean): string[] {
  const others = dates.filter((d) => d !== date);
  return checked ? [...others, date].sort() : others;
}
