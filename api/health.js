// 健康檢查端點：供評審／維運快速驗證三好感恩共好日記所有依賴是否就緒。
// 用法：GET https://<Vercel網域>/api/health
// 不會暴露任何金鑰內容；僅回傳 boolean 與 metadata（如 Supabase latency、資料表存在性）。

import { getGeminiModel } from './_lib/gemini.js';
import { getSupabase } from './_lib/supabase.js';
import { getTaipeiToday } from './_lib/time.js';
import { getQuotes } from './_lib/quotes.js';

function presence(envName) {
  const v = process.env[envName];
  if (!v) return { set: false };
  return {
    set: true,
    length: v.length,
    preview: `${v.slice(0, 4)}…${v.slice(-4)}`
  };
}

async function pingSupabase() {
  const start = Date.now();
  try {
    const supabase = getSupabase();
    const { error, count } = await supabase
      .from('users')
      .select('line_user_id', { count: 'exact', head: true });
    if (error) throw error;
    return {
      ok: true,
      latencyMs: Date.now() - start,
      usersTableRowCount: count ?? 0
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: String(err?.message || err)
    };
  }
}

async function pingGemini() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, reason: 'missing GEMINI_API_KEY' };
  const model = getGeminiModel();
  const start = Date.now();
  try {
    // 以 models.get 驗證 key 有效與否，不耗 token 配額
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}?key=${encodeURIComponent(key)}`
    );
    return {
      ok: res.ok,
      status: res.status,
      model,
      latencyMs: Date.now() - start
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: String(err?.message || err)
    };
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const envCheck = {
    SUPABASE_URL: presence('SUPABASE_URL'),
    SUPABASE_SERVICE_ROLE_KEY: presence('SUPABASE_SERVICE_ROLE_KEY'),
    GEMINI_API_KEY: presence('GEMINI_API_KEY'),
    LINE_CHANNEL_SECRET: presence('LINE_CHANNEL_SECRET'),
    LINE_CHANNEL_ACCESS_TOKEN: presence('LINE_CHANNEL_ACCESS_TOKEN'),
    LINE_LOGIN_CHANNEL_ID: presence('LINE_LOGIN_CHANNEL_ID'),
    LINE_OA_BASIC_ID: presence('LINE_OA_BASIC_ID'),
    LIFF_ID: presence('LIFF_ID'),
    CRON_SECRET: presence('CRON_SECRET')
  };

  let quotesStatus = { ok: false };
  try {
    const list = getQuotes();
    quotesStatus = { ok: Array.isArray(list) && list.length > 0, count: list?.length ?? 0 };
  } catch (err) {
    quotesStatus = { ok: false, error: String(err?.message || err) };
  }

  const [supa, gemini] = await Promise.all([pingSupabase(), pingGemini()]);

  const allGreen =
    envCheck.SUPABASE_URL.set &&
    envCheck.SUPABASE_SERVICE_ROLE_KEY.set &&
    envCheck.GEMINI_API_KEY.set &&
    envCheck.LINE_CHANNEL_SECRET.set &&
    envCheck.LINE_CHANNEL_ACCESS_TOKEN.set &&
    envCheck.LIFF_ID.set &&
    supa.ok &&
    gemini.ok &&
    quotesStatus.ok;

  res.status(allGreen ? 200 : 503).json({
    ok: allGreen,
    service: 'three-good-diary',
    now_taipei: getTaipeiToday(),
    runtime: {
      node: process.version,
      region: process.env.VERCEL_REGION || null,
      deployment_url: process.env.VERCEL_URL || null
    },
    env: envCheck,
    quotes: quotesStatus,
    supabase: supa,
    gemini
  });
}
