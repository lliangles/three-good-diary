-- ============================================================
-- 三好感恩共好日記｜Supabase PostgreSQL 建表腳本
-- 執行位置：Supabase Dashboard -> SQL Editor -> New query
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. 使用者主表
CREATE TABLE IF NOT EXISTS public.users (
  line_user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '共好夥伴',
  picture_url TEXT DEFAULT '',
  invite_code TEXT UNIQUE NOT NULL,
  streak_days INTEGER NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
  last_checkin_date DATE,
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_hour SMALLINT NOT NULL DEFAULT 20 CHECK (reminder_hour BETWEEN 6 AND 23),
  last_reminded_date DATE NOT NULL DEFAULT DATE '1970-01-01',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. 感恩日記表（日記原文僅限本人透過驗證後的後端 API 查閱）
CREATE TABLE IF NOT EXISTS public.diaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  line_user_id TEXT NOT NULL REFERENCES public.users(line_user_id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  content TEXT NOT NULL,
  ai_reply TEXT NOT NULL,
  good_type TEXT NOT NULL CHECK (good_type IN ('做好事', '說好話', '存好心', '日常紀錄')),
  four_gives TEXT NOT NULL CHECK (four_gives IN ('給人信心', '給人歡喜', '給人希望', '給人方便')),
  mood_score INTEGER NOT NULL DEFAULT 4 CHECK (mood_score BETWEEN 1 AND 5),
  matched_quote_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diaries_user_date
  ON public.diaries (line_user_id, entry_date DESC);

CREATE INDEX IF NOT EXISTS idx_diaries_entry_date
  ON public.diaries (entry_date);

-- 3. 一對一共好夥伴關聯表（雙向寫入方便查詢）
CREATE TABLE IF NOT EXISTS public.friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.users(line_user_id) ON DELETE CASCADE,
  friend_id TEXT NOT NULL REFERENCES public.users(line_user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT friendships_no_self CHECK (user_id <> friend_id),
  CONSTRAINT friendships_unique_pair UNIQUE (user_id, friend_id)
);

CREATE INDEX IF NOT EXISTS idx_friendships_user
  ON public.friendships (user_id);

-- 4. 群組共好成員表
CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id TEXT NOT NULL,
  line_user_id TEXT NOT NULL REFERENCES public.users(line_user_id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT group_members_unique UNIQUE (group_id, line_user_id)
);

CREATE INDEX IF NOT EXISTS idx_group_members_group
  ON public.group_members (group_id);

CREATE INDEX IF NOT EXISTS idx_group_members_user
  ON public.group_members (line_user_id);

-- 5. 給人歡喜／輕輕拍拍互動節流表（避免重複洗版並控管 LINE Push 配額）
CREATE TABLE IF NOT EXISTS public.cheer_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id TEXT NOT NULL REFERENCES public.users(line_user_id) ON DELETE CASCADE,
  receiver_id TEXT NOT NULL REFERENCES public.users(line_user_id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('cheer', 'nudge')),
  action_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cheer_logs_daily_unique UNIQUE (sender_id, receiver_id, action_type, action_date)
);

CREATE INDEX IF NOT EXISTS idx_cheer_logs_sender_date
  ON public.cheer_logs (sender_id, action_date);

-- ============================================================
-- 啟用 RLS（Row Level Security）強化隱私邊界
-- 前端不直連 Supabase；僅後端 Serverless API 持 Service Role Key 存取，
-- 徹底阻絕未授權瀏覽器端查詢日記原文。
-- ============================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cheer_logs ENABLE ROW LEVEL SECURITY;
