-- Đánh giá cuối ngày của To Do List: điều đã đạt được và điều cần khắc phục.
-- Mỗi user có tối đa một đánh giá cho mỗi ngày.

CREATE TABLE public.checklist_reviews (
  user_id        UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  checklist_date DATE NOT NULL,
  achieved       TEXT NOT NULL DEFAULT '' CHECK (char_length(achieved) <= 2000),
  improve        TEXT NOT NULL DEFAULT '' CHECK (char_length(improve) <= 2000),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, checklist_date),
  CHECK (btrim(achieved) <> '' OR btrim(improve) <> '')
);

ALTER TABLE public.checklist_reviews ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.checklist_reviews TO authenticated;

CREATE POLICY "manage_own_checklist_reviews" ON public.checklist_reviews
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
