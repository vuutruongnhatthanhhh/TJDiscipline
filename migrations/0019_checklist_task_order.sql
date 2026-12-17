-- Cho phép kéo thả sắp xếp thứ tự việc trong To Do List.
-- Việc mới mặc định nằm cuối ngày (position theo thời điểm tạo, luôn lớn hơn
-- các vị trí 1..n do sắp xếp tay đặt ra). Chạy sau 0018.

ALTER TABLE public.checklist_tasks
  ADD COLUMN position DOUBLE PRECISION NOT NULL DEFAULT extract(epoch FROM clock_timestamp());

-- Giữ nguyên thứ tự cũ (theo thời điểm tạo) cho các việc đã có.
UPDATE public.checklist_tasks AS task
SET position = ordered.rank
FROM (
  SELECT id, row_number() OVER (
    PARTITION BY user_id, checklist_date ORDER BY created_at, id
  ) AS rank
  FROM public.checklist_tasks
) AS ordered
WHERE ordered.id = task.id;

DROP INDEX IF EXISTS public.checklist_tasks_user_date_idx;
CREATE INDEX checklist_tasks_user_date_idx ON public.checklist_tasks (user_id, checklist_date, position);

-- Lưu thứ tự mới cho các việc của một ngày: việc thứ i trong mảng nhận vị trí i.
-- Chỉ đụng tới việc của chính user (RLS + điều kiện user_id).
CREATE FUNCTION public.reorder_checklist_tasks(day DATE, task_ids UUID[])
RETURNS VOID
LANGUAGE SQL
SECURITY INVOKER
SET search_path = ''
AS $$
  UPDATE public.checklist_tasks AS task
  SET position = ordered.rank
  FROM unnest(task_ids) WITH ORDINALITY AS ordered(id, rank)
  WHERE task.id = ordered.id
    AND task.checklist_date = day
    AND task.user_id = (SELECT auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION public.reorder_checklist_tasks(DATE, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_checklist_tasks(DATE, UUID[]) TO authenticated;

-- Như 0010, chỉ đổi thứ tự trả về theo position.
CREATE OR REPLACE FUNCTION public.get_checklist_day(day DATE)
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH viewer AS (
    SELECT account.user_id, settings.amount AS reward
    FROM (SELECT auth.uid() AS user_id) AS account
    LEFT JOIN public.checklist_reward_settings AS settings USING (user_id)
  ), completed_days AS (
    SELECT task.user_id, task.checklist_date
    FROM public.checklist_tasks AS task
    JOIN viewer USING (user_id)
    GROUP BY task.user_id, task.checklist_date
    HAVING bool_and(task.completed)
  )
  SELECT jsonb_build_object(
    'tasks', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object('id', task.id, 'title', task.title, 'completed', task.completed)
        ORDER BY task.position, task.created_at, task.id
      )
      FROM public.checklist_tasks AS task
      WHERE task.user_id = viewer.user_id AND task.checklist_date = day
    ), '[]'::JSONB),
    'reward', viewer.reward,
    'dayReward', COALESCE(viewer.reward, (
      SELECT previous.amount
      FROM public.checklist_rewards AS previous
      WHERE previous.user_id = viewer.user_id AND previous.checklist_date = day
    ), 0),
    'total', (
      SELECT COALESCE(SUM(COALESCE(viewer.reward, previous.amount)), 0)
      FROM completed_days
      LEFT JOIN public.checklist_rewards AS previous USING (user_id, checklist_date)
    )
  )
  FROM viewer;
$$;
