CREATE TABLE public.checklist_tasks (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  checklist_date DATE NOT NULL,
  title          TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  completed      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX checklist_tasks_user_date_idx ON public.checklist_tasks (user_id, checklist_date);

CREATE TABLE public.checklist_rewards (
  user_id        UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  checklist_date DATE NOT NULL,
  amount         INTEGER NOT NULL CHECK (amount >= 0),
  PRIMARY KEY (user_id, checklist_date)
);

ALTER TABLE public.checklist_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklist_rewards ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.checklist_tasks, public.checklist_rewards TO authenticated;

CREATE POLICY "manage_own_checklist_tasks" ON public.checklist_tasks
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "manage_own_checklist_rewards" ON public.checklist_rewards
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE FUNCTION public.get_checklist_day(day DATE)
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH viewer AS (
    SELECT auth.uid() AS user_id
  ), earned AS (
    SELECT reward.amount
    FROM public.checklist_rewards AS reward
    JOIN viewer USING (user_id)
    JOIN public.checklist_tasks AS task
      ON task.user_id = reward.user_id AND task.checklist_date = reward.checklist_date
    WHERE reward.amount > 0
    GROUP BY reward.user_id, reward.checklist_date, reward.amount
    HAVING bool_and(task.completed)
  )
  SELECT jsonb_build_object(
    'tasks', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object('id', task.id, 'title', task.title, 'completed', task.completed)
        ORDER BY task.created_at, task.id
      )
      FROM public.checklist_tasks AS task
      JOIN viewer USING (user_id)
      WHERE task.checklist_date = day
    ), '[]'::JSONB),
    'reward', COALESCE((
      SELECT reward.amount
      FROM public.checklist_rewards AS reward
      JOIN viewer USING (user_id)
      WHERE reward.checklist_date = day
    ), 0),
    'total', COALESCE((SELECT SUM(amount) FROM earned), 0)
  );
$$;

REVOKE EXECUTE ON FUNCTION public.get_checklist_day(DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_checklist_day(DATE) TO authenticated;
