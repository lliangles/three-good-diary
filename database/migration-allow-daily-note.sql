-- ============================================================
-- 允許 diaries.good_type 為 '日常紀錄'（當使用者選擇「都沒有」時不強制套用三好標籤）
-- ============================================================
ALTER TABLE public.diaries DROP CONSTRAINT IF EXISTS diaries_good_type_check;
ALTER TABLE public.diaries ADD CONSTRAINT diaries_good_type_check
  CHECK (good_type IN ('做好事', '說好話', '存好心', '日常紀錄'));
