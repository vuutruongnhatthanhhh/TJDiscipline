function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function isoDateOffset(isoDate: string, offsetDays: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + offsetDays);
  return toISODate(d);
}

export function diffInDays(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO}T00:00:00`);
  const b = new Date(`${toISO}T00:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

// Vietnam is UTC+7 year-round (no DST). Server code runs in whatever timezone
// the host has (often UTC), so "today" is pinned to Vietnam time.
const VN_OFFSET_MS = 7 * 60 * 60_000;

export function vnTodayISO(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + VN_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Số phút đã trôi qua trong ngày, theo giờ Việt Nam.
export function vnMinutesOfDay(now: Date): number {
  return Math.floor((now.getTime() + VN_OFFSET_MS) / 60_000) % (24 * 60);
}

export function currentTime(): number {
  return Date.now();
}

const WEEKDAY_LONG_VI = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

// Weekday names are built from a fixed Vietnamese array (not Intl) because
// Node's and the browser's ICU data disagree on the "short" vi-VN weekday
// form, which breaks SSR/CSR hydration.
export function formatFriendlyDate(now: Date = new Date()): string {
  return `${WEEKDAY_LONG_VI[now.getDay()]}, ${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}`;
}
