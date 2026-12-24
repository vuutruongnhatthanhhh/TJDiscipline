-- App "Focus": Pomodoro lưu lại thời gian tập trung và bảng xếp hạng.
-- Chạy sau 0020.

CREATE TABLE public.pomodoro_sessions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Ngày tập trung theo giờ Việt Nam (do client gửi), dùng để gom theo tuần / tháng.
  focus_date DATE NOT NULL,
  minutes    INTEGER NOT NULL CHECK (minutes BETWEEN 1 AND 240),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX pomodoro_sessions_user_date_idx ON public.pomodoro_sessions (user_id, focus_date);

ALTER TABLE public.pomodoro_sessions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON public.pomodoro_sessions TO authenticated;

CREATE POLICY "manage_own_pomodoro_sessions" ON public.pomodoro_sessions
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Bảng xếp hạng: phút tập trung trong khoảng ngày [from_date, to_date] và
-- streak To Do List (ngày liên tiếp hoàn thành hết việc) của mọi người.
-- Chỉ gọi từ server bằng service role vì đọc dữ liệu của nhiều user.
CREATE FUNCTION public.get_focus_leaderboard(from_date DATE, to_date DATE)
RETURNS TABLE (user_id UUID, focus_minutes INTEGER, streak_current INTEGER, streak_best INTEGER)
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH today AS (
    SELECT (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE AS day
  ), minutes AS (
    SELECT s.user_id, SUM(s.minutes)::INTEGER AS total
    FROM public.pomodoro_sessions AS s
    WHERE s.focus_date BETWEEN from_date AND to_date
    GROUP BY s.user_id
  ), done AS (
    SELECT t.user_id, t.checklist_date AS day
    FROM public.checklist_tasks AS t
    WHERE t.checklist_date <= (SELECT day FROM today)
    GROUP BY t.user_id, t.checklist_date
    HAVING bool_and(t.completed)
  ), runs AS (
    SELECT numbered.user_id, MAX(numbered.day) AS last_day, COUNT(*)::INTEGER AS length
    FROM (
      SELECT d.user_id, d.day,
             d.day - (row_number() OVER (PARTITION BY d.user_id ORDER BY d.day))::INTEGER AS run
      FROM done AS d
    ) AS numbered
    GROUP BY numbered.user_id, numbered.run
  ), streaks AS (
    SELECT r.user_id,
           COALESCE(MAX(r.length) FILTER (WHERE r.last_day >= (SELECT day FROM today) - 1), 0)::INTEGER AS current,
           MAX(r.length)::INTEGER AS best
    FROM runs AS r
    GROUP BY r.user_id
  )
  SELECT COALESCE(m.user_id, s.user_id),
         COALESCE(m.total, 0),
         COALESCE(s.current, 0),
         COALESCE(s.best, 0)
  FROM minutes AS m
  FULL JOIN streaks AS s ON s.user_id = m.user_id;
$$;

REVOKE EXECUTE ON FUNCTION public.get_focus_leaderboard(DATE, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_focus_leaderboard(DATE, DATE) TO service_role;
