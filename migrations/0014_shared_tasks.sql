-- Mục tiêu = task chung: chủ task mời người khác, mỗi người tự điểm danh hằng
-- ngày và có streak riêng. Mọi đọc/ghi đi qua /api/goals bằng service role (có
-- kiểm tra quyền trong code); bật RLS không policy để chặn truy cập trực tiếp.

-- Dọn các bảng của kiểu mục tiêu cũ (khung giờ, số ngày, tiền phạt).
DROP TABLE IF EXISTS public.goal_task_checkins;
DROP TABLE IF EXISTS public.goal_tasks;
DROP TABLE IF EXISTS public.goals;

CREATE TABLE public.shared_tasks (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.shared_task_members (
  task_id    UUID NOT NULL REFERENCES public.shared_tasks(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  joined_on  DATE, -- ngày tham gia (giờ VN), mốc để đếm số ngày lỡ
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (task_id, user_id),
  CHECK ((status = 'accepted') = (joined_on IS NOT NULL))
);

CREATE INDEX shared_task_members_user_idx ON public.shared_task_members (user_id);

CREATE TABLE public.shared_task_checkins (
  task_id    UUID NOT NULL,
  user_id    UUID NOT NULL,
  check_date DATE NOT NULL,
  PRIMARY KEY (task_id, user_id, check_date),
  FOREIGN KEY (task_id, user_id) REFERENCES public.shared_task_members (task_id, user_id) ON DELETE CASCADE
);

ALTER TABLE public.shared_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_task_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_task_checkins ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.shared_tasks, public.shared_task_members, public.shared_task_checkins TO service_role;

-- Trả về gộp một lần để không bị giới hạn 1.000 dòng của API.
CREATE FUNCTION public.get_shared_tasks(viewer UUID)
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

REVOKE EXECUTE ON FUNCTION public.get_shared_tasks(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_tasks(UUID) TO service_role;
