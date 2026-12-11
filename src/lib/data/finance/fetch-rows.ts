// Supabase chỉ trả tối đa 1.000 dòng mỗi lần gọi.
const BATCH_SIZE = 1000;

export interface RowWindow {
  offset?: number;
  limit?: number;
}

// Đọc hết các dòng (hoặc đúng `window` được yêu cầu) theo từng lô. Truy vấn phải
// có thứ tự cố định, nếu không các lô có thể trùng hoặc sót dòng.
export async function fetchRows<T>(
  runBatch: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
  { offset = 0, limit = Infinity }: RowWindow = {}
): Promise<T[]> {
  const rows: T[] = [];
  while (rows.length < limit) {
    const size = Math.min(BATCH_SIZE, limit - rows.length);
    const from = offset + rows.length;
    const { data, error } = await runBatch(from, from + size - 1);
    if (error) throw error;
    const batch = (data as T[] | null) ?? [];
    rows.push(...batch);
    if (batch.length < size) break;
  }
  return rows;
}
