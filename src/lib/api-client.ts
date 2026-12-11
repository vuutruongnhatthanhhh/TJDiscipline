// Gọi API từ trình duyệt, ném Error kèm thông báo khi thất bại.
export async function sendJson(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new Error(data?.error ?? "Có lỗi xảy ra, vui lòng thử lại");
  return data;
}

export function messageOf(err: unknown): string {
  // TypeError là lỗi mạng của fetch, thông báo gốc bằng tiếng Anh.
  return err instanceof Error && !(err instanceof TypeError) ? err.message : "Không kết nối được, vui lòng thử lại";
}

// Như sendJson nhưng trả về thông báo lỗi, hoặc null nếu thành công.
export async function trySend(url: string, method: string, body?: unknown): Promise<string | null> {
  try {
    await sendJson(url, method, body);
    return null;
  } catch (err) {
    return messageOf(err);
  }
}
