#!/usr/bin/env node
/**
 * 三好感恩共好日記｜本機 Supabase 種子資料腳本
 *
 * 用法：
 *   node scripts/seed-local.js
 *
 * 作用：
 *   直接呼叫 Supabase service_role，塞入 1 位匿名測試使用者 + 過去 6 天三好日記 +
 *   1 位共好夥伴 + 1 筆群組紀錄，方便：
 *     (a) 本機 `npm run dev` + `npm run dev:api` 驗證前端串接真實 API
 *     (b) 評審審查期若 LINE Push 出問題，可直接開 LIFF 展示月曆與雷達圖
 *
 * 安全：
 *   - 僅會建立 line_user_id 開頭為 `U_DEMO_` 的匿名測試資料，不影響正式使用者
 *   - 可重複執行，會先清除舊的 DEMO 資料再寫入
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

function loadLocalEnv() {
  const envPath = path.join(PROJECT_ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
    }
  }
}

loadLocalEnv();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ 請先於 .env.local 設定 SUPABASE_URL 與 SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
function taipeiDateOffset(delta) {
  const d = new Date(Date.now() + TAIPEI_OFFSET_MS);
  d.setUTCDate(d.getUTCDate() + delta);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

const DEMO_SELF_ID = 'U_DEMO_SELF_000000000000000000000000';
const DEMO_FRIEND_ID = 'U_DEMO_FRIEND_00000000000000000000000';
const DEMO_GROUP_ID = 'C_DEMO_GROUP_000000000000000000000000';

const demoDiaries = [
  { offset: -6, good: '做好事', four: '給人方便', mood: 5, qid: 'Q02', content: '主動幫同組夥伴整理簡報排版，大家順利交件。' },
  { offset: -5, good: '說好話', four: '給人信心', mood: 5, qid: 'Q14', content: '真心誇獎壓力大的朋友這學期進步好多。' },
  { offset: -4, good: '存好心', four: '給人希望', mood: 4, qid: 'Q33', content: '感謝組員陪我把報告改到最後。' },
  { offset: -3, good: '做好事', four: '給人歡喜', mood: 5, qid: 'Q11', content: '自備環保杯向店員道謝。' },
  { offset: -2, good: '做好事', four: '給人方便', mood: 4, qid: 'Q08', content: '撿到學生證送到服務台。' },
  { offset: -1, good: '存好心', four: '給人歡喜', mood: 5, qid: 'Q28', content: '陌生同學借我共撐一把傘。' }
];

async function clearDemo() {
  const demoIds = [DEMO_SELF_ID, DEMO_FRIEND_ID];
  await supabase.from('cheer_logs').delete().in('sender_id', demoIds);
  await supabase.from('cheer_logs').delete().in('receiver_id', demoIds);
  await supabase.from('friendships').delete().in('user_id', demoIds);
  await supabase.from('group_members').delete().in('line_user_id', demoIds);
  await supabase.from('diaries').delete().in('line_user_id', demoIds);
  await supabase.from('users').delete().in('line_user_id', demoIds);
  console.log('🧹 已清除舊的 DEMO 資料');
}

async function upsertUsers() {
  const yesterday = taipeiDateOffset(-1);
  await supabase.from('users').insert([
    {
      line_user_id: DEMO_SELF_ID,
      display_name: '共好體驗者 A',
      picture_url: '',
      invite_code: 'DEMO00',
      streak_days: 6,
      last_checkin_date: yesterday,
      reminder_enabled: true
    },
    {
      line_user_id: DEMO_FRIEND_ID,
      display_name: '共好體驗者 B',
      picture_url: '',
      invite_code: 'DEMO99',
      streak_days: 3,
      last_checkin_date: taipeiDateOffset(0),
      reminder_enabled: true
    }
  ]);
  console.log('👤 已建立 2 位匿名 DEMO 使用者');
}

async function insertDiaries() {
  const rows = demoDiaries.map((d) => ({
    line_user_id: DEMO_SELF_ID,
    entry_date: taipeiDateOffset(d.offset),
    content: d.content,
    ai_reply: `謝謝你用心記錄這份「${d.good}」的善念，願這份溫柔持續陪伴你！`,
    good_type: d.good,
    four_gives: d.four,
    mood_score: d.mood,
    matched_quote_id: d.qid
  }));

  // 夥伴今日也打卡 1 則
  rows.push({
    line_user_id: DEMO_FRIEND_ID,
    entry_date: taipeiDateOffset(0),
    content: '今天在圖書館把位置讓給了一位看起來很累的學弟。',
    ai_reply: '一個小小的讓座就能為他人卸下疲憊，你的體貼讓世界更溫柔。',
    good_type: '做好事',
    four_gives: '給人方便',
    mood_score: 5,
    matched_quote_id: 'Q08'
  });

  const { error } = await supabase.from('diaries').insert(rows);
  if (error) throw error;
  console.log(`📝 已寫入 ${rows.length} 則 DEMO 感恩日記`);
}

async function linkFriends() {
  await supabase.from('friendships').insert([
    { user_id: DEMO_SELF_ID, friend_id: DEMO_FRIEND_ID },
    { user_id: DEMO_FRIEND_ID, friend_id: DEMO_SELF_ID }
  ]);
  console.log('💞 已建立雙向共好夥伴關聯');
}

async function joinGroup() {
  await supabase.from('group_members').insert([
    { group_id: DEMO_GROUP_ID, line_user_id: DEMO_SELF_ID },
    { group_id: DEMO_GROUP_ID, line_user_id: DEMO_FRIEND_ID }
  ]);
  console.log('👥 已登記 1 個 DEMO 群組（2 位成員）');
}

(async () => {
  console.log(`🌱 連線 Supabase：${SUPABASE_URL}`);
  await clearDemo();
  await upsertUsers();
  await insertDiaries();
  await linkFriends();
  await joinGroup();
  console.log('\n🎉 DEMO 種子資料載入完成！可至 Supabase Dashboard → Table Editor 查看，或透過前端 ID Token 模擬測試。');
})().catch((err) => {
  console.error('\n❌ 種子資料載入失敗：', err.message || err);
  process.exit(1);
});
