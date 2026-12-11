-- Quỹ chung: chủ quỹ mời người khác, mọi thành viên cùng nạp/chi và cùng thấy
-- lịch sử. Mọi đọc/ghi đi qua /api/finance/funds bằng service role (kiểm tra
-- quyền trong code); bật RLS không policy để chặn truy cập trực tiếp.

CREATE TABLE public.shared_funds (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  note       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.shared_fund_members (
  fund_id    UUID NOT NULL REFERENCES public.shared_funds(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (fund_id, user_id)
);

CREATE INDEX shared_fund_members_user_idx ON public.shared_fund_members (user_id);

-- Giao dịch không gắn với bảng thành viên: ai rời quỹ thì lịch sử và số dư vẫn giữ nguyên.
CREATE TABLE public.shared_fund_transactions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fund_id    UUID NOT NULL REFERENCES public.shared_funds(id) ON DELETE CASCADE,
  user_id    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  type       TEXT NOT NULL CHECK (type IN ('deposit', 'withdraw')),
  amount     NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  note       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX shared_fund_transactions_fund_idx
  ON public.shared_fund_transactions (fund_id, created_at DESC);

ALTER TABLE public.shared_funds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_fund_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_fund_transactions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.shared_funds, public.shared_fund_members, public.shared_fund_transactions TO service_role;

-- Các quỹ mà viewer tham gia hoặc được mời.
CREATE FUNCTION public.get_shared_funds(viewer UUID)
RETURNS JSONB
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', fund.id,
      'name', fund.name,
      'note', fund.note,
      'ownerId', fund.owner_id,
      'totalDeposit', totals.deposit,
      'totalWithdraw', totals.withdraw,
      'members', (
        SELECT jsonb_agg(
          jsonb_build_object('userId', member.user_id, 'status', member.status)
          ORDER BY member.created_at, member.user_id
        )
        FROM public.shared_fund_members AS member
        WHERE member.fund_id = fund.id
      )
    )
    ORDER BY fund.created_at, fund.id
  ), '[]'::JSONB)
  FROM public.shared_funds AS fund
  CROSS JOIN LATERAL (
    SELECT
      COALESCE(SUM(entry.amount) FILTER (WHERE entry.type = 'deposit'), 0) AS deposit,
      COALESCE(SUM(entry.amount) FILTER (WHERE entry.type = 'withdraw'), 0) AS withdraw
    FROM public.shared_fund_transactions AS entry
    WHERE entry.fund_id = fund.id
  ) AS totals
  WHERE EXISTS (
    SELECT 1 FROM public.shared_fund_members AS mine
    WHERE mine.fund_id = fund.id AND mine.user_id = viewer
  );
$$;

-- Nạp/chi quỹ. Khoá dòng quỹ để 2 người chi cùng lúc không vượt quá số dư.
CREATE FUNCTION public.add_fund_transaction(
  target_fund  UUID,
  actor        UUID,
  entry_type   TEXT,
  entry_amount NUMERIC,
  entry_note   TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  balance NUMERIC;
BEGIN
  PERFORM 1 FROM public.shared_funds WHERE id = target_fund FOR UPDATE;
  IF NOT EXISTS (
    SELECT 1 FROM public.shared_fund_members
    WHERE fund_id = target_fund AND user_id = actor AND status = 'accepted'
  ) THEN
    RETURN 'not_found';
  END IF;

  IF entry_type = 'withdraw' THEN
    SELECT COALESCE(SUM(CASE WHEN type = 'deposit' THEN amount ELSE -amount END), 0)
      INTO balance
      FROM public.shared_fund_transactions
      WHERE fund_id = target_fund;
    IF balance < entry_amount THEN
      RETURN 'insufficient';
    END IF;
  END IF;

  INSERT INTO public.shared_fund_transactions (fund_id, user_id, type, amount, note)
  VALUES (target_fund, actor, entry_type, entry_amount, entry_note);
  RETURN 'ok';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_shared_funds(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.add_fund_transaction(UUID, UUID, TEXT, NUMERIC, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_funds(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.add_fund_transaction(UUID, UUID, TEXT, NUMERIC, TEXT) TO service_role;
