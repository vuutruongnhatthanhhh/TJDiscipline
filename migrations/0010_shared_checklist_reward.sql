CREATE TABLE public.checklist_reward_settings (
  user_id UUID PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  amount  INTEGER NOT NULL CHECK (amount >= 0)
);

ALTER TABLE public.checklist_reward_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.checklist_reward_settings TO authenticated;

CREATE POLICY "manage_own_checklist_reward_setting" ON public.checklist_reward_settings
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Previous daily rates still count until the account saves its shared rate.
REVOKE INSERT, UPDATE, DELETE ON public.checklist_rewards FROM authenticated;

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
        ORDER BY task.created_at, task.id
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
