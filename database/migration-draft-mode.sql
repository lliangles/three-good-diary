-- ============================================================
-- 三好感恩共好日記｜Migration：引入「分段輸入 + 使用者確認後才存檔」草稿狀態機
-- 執行位置：Supabase Dashboard → SQL Editor → New query
-- ============================================================
-- 設計理念：
--   使用者在 LINE 聊天室打一段 → bot 記下來並等更多補充
--   → 使用者打「完成」 → Gemini 匯總分析（但不預測心情）
--   → bot 問「今天心情幾分 1-5」→ 使用者選
--   → bot 顯示預覽卡 → 使用者按「確認儲存」或「修改重寫」
--   → 確認後寫入 diaries（不可再改），重寫則清空草稿重來
--
-- 這批變更為「向後相容」：draft_state 預設 'idle'，所有既有流程不受影響。
-- ============================================================

-- 新增五個欄位
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS draft_state TEXT NOT NULL DEFAULT 'idle'
    CHECK (draft_state IN ('idle', 'drafting', 'awaiting_mood', 'awaiting_confirm')),
  ADD COLUMN IF NOT EXISTS draft_segments JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS draft_mood INTEGER CHECK (draft_mood BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS draft_analysis JSONB,
  ADD COLUMN IF NOT EXISTS draft_updated_at TIMESTAMPTZ;

-- 補索引：方便 CRON 清理超時未確認的草稿
CREATE INDEX IF NOT EXISTS idx_users_draft_state
  ON public.users (draft_state)
  WHERE draft_state <> 'idle';

COMMENT ON COLUMN public.users.draft_state IS
  '草稿流程狀態機：idle | drafting | awaiting_mood | awaiting_confirm';
COMMENT ON COLUMN public.users.draft_segments IS
  '使用者分段輸入的原文片段陣列（JSONB string[]）';
COMMENT ON COLUMN public.users.draft_mood IS
  '使用者自己輸入的今日心情 1-5（非 AI 推測）';
COMMENT ON COLUMN public.users.draft_analysis IS
  'Gemini 分析結果快取，preview 時顯示、確認後寫入 diaries 表';
