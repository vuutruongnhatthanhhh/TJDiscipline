-- Mỗi task (Điểm danh và Mục tiêu) có giờ điểm danh + số phút linh hoạt. Hạn
-- trong ngày là giờ + phút linh hoạt (giờ VN, tối đa 24:00); quá hạn mà chưa
-- điểm danh là lỡ. Task đã có sẵn mặc định có hạn tới hết ngày.
-- Chạy sau 0014.

ALTER TABLE public.habits
  ADD COLUMN check_time TIME NOT NULL DEFAULT '23:00',
  ADD COLUMN window_minutes INTEGER NOT NULL DEFAULT 60 CHECK (window_minutes BETWEEN 0 AND 720);

ALTER TABLE public.shared_tasks
  ADD COLUMN check_time TIME NOT NULL DEFAULT '23:00',
  ADD COLUMN window_minutes INTEGER NOT NULL DEFAULT 60 CHECK (window_minutes BETWEEN 0 AND 720);

CREATE OR REPLACE FUNCTION public.get_habits()
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', habit.id,
      'title', habit.title,
      'checkTime', to_char(habit.check_time, 'HH24:MI'),
      'windowMinutes', habit.window_minutes,
      'createdOn', (habit.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE,
      'dates', COALESCE((
        SELECT jsonb_agg(checkin.check_date ORDER BY checkin.check_date)
        FROM public.habit_checkins AS checkin
        WHERE checkin.habit_id = habit.id
      ), '[]'::JSONB)
    )
    ORDER BY habit.created_at, habit.id
  ), '[]'::JSONB)
  FROM public.habits AS habit
  WHERE habit.user_id = (SELECT auth.uid());
$$;

-- Điểm danh / bỏ điểm danh hôm nay, dùng giờ của server để kiểm tra hạn.
CREATE FUNCTION public.set_habit_checkin(target_id UUID, checked BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  vn_now   TIMESTAMP := NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh';
  deadline INTERVAL;
BEGIN
  SELECT LEAST(
      (habit.check_time - TIME '00:00') + make_interval(mins => habit.window_minutes),
      INTERVAL '24 hours'
    )
    INTO deadline
    FROM public.habits AS habit
    WHERE habit.id = target_id AND habit.user_id = (SELECT auth.uid());

  IF deadline IS NULL THEN
    RAISE EXCEPTION 'not_found';
  END IF;
  IF vn_now >= vn_now::DATE + deadline THEN
    RAISE EXCEPTION 'too_late';
  END IF;

  IF checked THEN
    INSERT INTO public.habit_checkins (habit_id, check_date)
    VALUES (target_id, vn_now::DATE)
    ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.habit_checkins
    WHERE habit_id = target_id AND check_date = vn_now::DATE;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_habit_checkin(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_habit_checkin(UUID, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_shared_tasks(viewer UUID)
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', task.id,
      'title', task.title,
      'ownerId', task.owner_id,
      'checkTime', to_char(task.check_time, 'HH24:MI'),
      'windowMinutes', task.window_minutes,
      'members', (
        SELECT jsonb_agg(
          jsonb_build_object(
            'userId', member.user_id,
            'status', member.status,
            'joinedOn', member.joined_on,
            'dates', COALESCE((
              SELECT jsonb_agg(checkin.check_date ORDER BY checkin.check_date)
              FROM public.shared_task_checkins AS checkin
              WHERE checkin.task_id = member.task_id AND checkin.user_id = member.user_id
            ), '[]'::JSONB)
          )
          ORDER BY member.created_at, member.user_id
        )
        FROM public.shared_task_members AS member
        WHERE member.task_id = task.id
      )
    )
    ORDER BY task.created_at, task.id
  ), '[]'::JSONB)
  FROM public.shared_tasks AS task
  WHERE EXISTS (
    SELECT 1 FROM public.shared_task_members AS mine
    WHERE mine.task_id = task.id AND mine.user_id = viewer
  );
$$;
