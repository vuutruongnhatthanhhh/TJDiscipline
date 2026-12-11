export function formatCurrency(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} ₫`;
}

export function formatSigned(amount: number): string {
  return `${Math.round(amount) > 0 ? "+" : ""}${formatCurrency(amount)}`;
}

// Tỉ lệ lãi/lỗ so với vốn, ví dụ "+12,5%".
export function formatProfitRate(profit: number, capital: number): string | null {
  if (capital <= 0) return null;
  const rate = (profit / capital) * 100;
  return `${rate > 0 ? "+" : ""}${rate.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
}

export function formatDate(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTime(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${formatDate(d)} ${hh}:${min}`;
}

// GET JSON, ném lỗi khi API trả về lỗi để trang hiện thông báo thay vì coi như không có dữ liệu.
export async function fetchJson(url: string) {
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Có lỗi xảy ra");
  return data;
}
