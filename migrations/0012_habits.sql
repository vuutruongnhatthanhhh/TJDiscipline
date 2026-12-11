-- App điểm danh đơn giản: mỗi user tạo các task, mỗi task điểm danh 1 lần/ngày.
-- Streak được tính từ các ngày liên tiếp, lỡ 1 ngày là mất.

CREATE TABLE public.habits (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, user_id)
);

CREATE INDEX habits_user_idx ON public.habits (user_id, created_at);

CREATE TABLE public.habit_checkins (
  habit_id   UUID NOT NULL,
  user_id    UUID NOT NULL DEFAULT auth.uid(),
  check_date DATE NOT NULL,
  PRIMARY KEY (habit_id, check_date),
  -- Chỉ điểm danh được task của chính mình.
  FOREIGN KEY (habit_id, user_id) REFERENCES public.habits (id, user_id) ON DELETE CASCADE
);

ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_checkins ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.habits, public.habit_checkins TO authenticated;

CREATE POLICY "manage_own_habits" ON public.habits
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "manage_own_habit_checkins" ON public.habit_checkins
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Trả về gộp một lần để không bị giới hạn 1.000 dòng của API.
CREATE FUNCTION public.get_habits()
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

REVOKE EXECUTE ON FUNCTION public.get_habits() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_habits() TO authenticated;
