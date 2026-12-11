-- Tách khoản đầu tư thành 2 loại:
--   invest  = đầu tư: nạp/rút tiền + nhập số tiền hiện tại để biết lãi lỗ
--   startup = góp vốn + tiền về, lãi lỗ = tiền về - vốn
-- Khoản đã có sẵn mặc định là "invest".

ALTER TABLE public.investments
  ADD COLUMN kind TEXT NOT NULL DEFAULT 'invest' CHECK (kind IN ('invest', 'startup')),
  ADD COLUMN current_value NUMERIC(14, 2) CHECK (current_value >= 0),
  ADD COLUMN current_value_at TIMESTAMPTZ,
  ADD CONSTRAINT investments_current_value_pair
    CHECK ((current_value IS NULL) = (current_value_at IS NULL));
