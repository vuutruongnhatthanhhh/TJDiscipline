-- Bỏ nuôi thú/trồng cây và Pomodoro: xoá các bảng không còn dùng.
-- Bucket ảnh "species-images" được xoá riêng qua Storage API vì Supabase
-- không cho xoá file storage bằng SQL.

DROP TABLE IF EXISTS public.game_state;
DROP TABLE IF EXISTS public.species;
DROP FUNCTION IF EXISTS public.set_game_state_updated_at();
