-- Pomodoro lưu theo giây thay vì phút để không mất phần lẻ. Chạy sau 0021.

ALTER TABLE public.pomodoro_sessions DROP CONSTRAINT pomodoro_sessions_minutes_check;
ALTER TABLE public.pomodoro_sessions RENAME COLUMN minutes TO seconds;
UPDATE public.pomodoro_sessions SET seconds = seconds * 60;
ALTER TABLE public.pomodoro_sessions
  ADD CONSTRAINT pomodoro_sessions_seconds_check CHECK (seconds BETWEEN 1 AND 14400);

DROP FUNCTION public.get_focus_leaderboard(DATE, DATE);

CREATE FUNCTION public.get_focus_leaderboard(from_date DATE, to_date DATE)
RETURNS TABLE (user_id UUID, focus_seconds INTEGER, streak_current INTEGER, streak_best INTEGER)
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH today AS (
    SELECT (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE AS day
  ), minutes AS (
    SELECT s.user_id, SUM(s.seconds)::INTEGER AS total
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
