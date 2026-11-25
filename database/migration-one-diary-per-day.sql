-- ============================================================
-- 三好感恩共好日記｜Migration：每個使用者每日僅一則日記（UPSERT）
-- 執行位置：Supabase Dashboard → SQL Editor → New query
-- ============================================================
-- 設計理念：
--   「日記」是當日完整的反思，不是打卡計數。
--   先前每次確認都 INSERT 新 row，導致：
--     - 同一天出現多筆（月曆、累計 N 則、週圖卡都會重複算）
--     - 使用者體感「寫一寫就不能改」反而鼓勵亂刷
--   這批變更：
--     1. 清除既有的同日重複，每位使用者每日只保留「最新一筆」
--     2. 加 UNIQUE(line_user_id, entry_date)，再寫同一天就會自動覆蓋（UPSERT）
--     3. webhook 已改用 upsert(..., onConflict: 'line_user_id,entry_date')
--
-- 這個 migration 會清掉歷史重複資料。只影響你自己開發期間亂寫的測試資料，
-- 真實使用者的紀錄（如果有）會保留每天最新的那筆。
-- ============================================================

-- 1. 清除歷史重複（保留每人每天 created_at 最新的那筆）
WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY line_user_id, entry_date
           ORDER BY created_at DESC, id DESC
         ) AS rn
  FROM public.diaries
)
DELETE FROM public.diaries
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

-- 2. 加 UNIQUE 約束
ALTER TABLE public.diaries
  ADD CONSTRAINT diaries_one_per_day_per_user
  UNIQUE (line_user_id, entry_date);

COMMENT ON CONSTRAINT diaries_one_per_day_per_user ON public.diaries IS
  '一個 LINE 使用者一天只能有一筆日記；重複儲存會透過 webhook 的 upsert 覆蓋舊版。';
