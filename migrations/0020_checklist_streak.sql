-- Streak của To Do List: số ngày liên tiếp hoàn thành hết việc trong ngày.
-- Một ngày tính là hoàn thành khi có ít nhất 1 việc và mọi việc đều xong.
-- Ngày không hoàn thành hết (kể cả không có việc nào) là mất streak.
-- Hôm nay chưa kết thúc nên chưa xong vẫn giữ streak tới hôm qua.
-- Ngày trong tương lai không được tính. Chạy sau 0019.

CREATE FUNCTION public.get_checklist_streak()
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH today AS (
    SELECT (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE AS day
  ), done AS (
    SELECT task.checklist_date AS day
    FROM public.checklist_tasks AS task
    WHERE task.user_id = (SELECT auth.uid())
      AND task.checklist_date <= (SELECT day FROM today)
    GROUP BY task.checklist_date
    HAVING bool_and(task.completed)
  ), runs AS (
    -- Các ngày liên tiếp có cùng (ngày - thứ tự) nên gom được thành một chuỗi.
    SELECT MAX(day) AS last_day, COUNT(*)::INTEGER AS length
    FROM (
      SELECT day, day - (row_number() OVER (ORDER BY day))::INTEGER AS run
      FROM done
    ) AS numbered
    GROUP BY run
  )
  SELECT jsonb_build_object(
    'current', COALESCE((
      SELECT length FROM runs WHERE last_day >= (SELECT day FROM today) - 1
    ), 0),
    'best', COALESCE((SELECT MAX(length) FROM runs), 0),
    'todayDone', EXISTS (SELECT 1 FROM done WHERE day = (SELECT day FROM today))
  );
$$;

REVOKE EXECUTE ON FUNCTION public.get_checklist_streak() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_checklist_streak() TO authenticated;
