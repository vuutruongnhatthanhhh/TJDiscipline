export interface DateRange {
  from: Date;
  to: Date;
}

// Các khoảng ngày được tính trên server (thường chạy UTC) nên phải ghim theo
// giờ Việt Nam, nếu không giao dịch lúc 0h–7h sẽ rơi nhầm sang ngày/tháng trước.
function vnMidnight(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, -7));
}

export function monthRange(year: number, month: number): DateRange {
  return { from: vnMidnight(year, month, 1), to: vnMidnight(year, month + 1, 1) };
}

export function yearRange(year: number): DateRange {
  return { from: vnMidnight(year, 1, 1), to: vnMidnight(year + 1, 1, 1) };
}

export function customRange(fromISO: string, toISO: string): DateRange {
  const from = new Date(`${fromISO}T00:00:00+07:00`);
  const to = new Date(new Date(`${toISO}T00:00:00+07:00`).getTime() + 86_400_000);
  return { from, to };
}

export function toInputDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}
