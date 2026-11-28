-- ============================================================
-- 每日提醒可自訂時段（台北時間整點），並記錄當天是否已提醒過
-- reminder_hour：6–23，預設 20（沿用原本的晚間提醒）
-- last_reminded_date：排程重複觸發或當天改時段時，避免同一天推播兩次
-- 須先執行本檔，再部署讀寫這兩個欄位的後端程式
-- ============================================================
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS reminder_hour SMALLINT NOT NULL DEFAULT 20
    CHECK (reminder_hour BETWEEN 6 AND 23);

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS last_reminded_date DATE NOT NULL DEFAULT DATE '1970-01-01';
