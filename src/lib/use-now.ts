"use client";

import { useEffect, useState } from "react";

// Đồng hồ tự chạy, để màn hình tự chuyển khi quá hạn điểm danh hoặc sang ngày
// mới. Giá trị đầu lấy từ server để không lệch khi hydrate.
export function useNow(initialNow: number): Date {
  const [now, setNow] = useState(initialNow);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 10_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  return new Date(now);
}
