import { buildDailyPromptMessage, pushMessage } from '../_lib/line.js';
import { getSupabase } from '../_lib/supabase.js';
import { getTaipeiToday } from '../_lib/time.js';

function isAuthorized(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  const authHeader = req.headers.authorization || '';
  if (authHeader === `Bearer ${secret}`) return true;
  if (req.query?.secret === secret) return true;
  return false;
}

export default async function handler(req, res) {
  if (!isAuthorized(req)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const supabase = getSupabase();
    const todayStr = getTaipeiToday();

    // 順手清理隔夜未完成的殘留草稿（draft_state !== 'idle' 且最後更新日不是今天）
    const { data: allUsers, error } = await supabase
      .from('users')
      .select('line_user_id, last_checkin_date, reminder_enabled, draft_state, draft_updated_at');

    if (error) throw error;

    const staleDraftUserIds = (allUsers || [])
      .filter((u) => u.draft_state && u.draft_state !== 'idle' && (!u.draft_updated_at || getTaipeiToday(new Date(u.draft_updated_at)) !== todayStr))
      .map((u) => u.line_user_id);

    if (staleDraftUserIds.length > 0) {
      await supabase
        .from('users')
        .update({
          draft_state: 'idle',
          draft_segments: [],
          draft_mood: null,
          draft_analysis: null,
          updated_at: new Date().toISOString()
        })
        .in('line_user_id', staleDraftUserIds);
    }

    // 僅針對開啟提醒、且今日尚未打卡的使用者推播（排除虛擬 DEMO 帳號），避免浪費 Push 配額
    const targets = (allUsers || []).filter(
      (u) => u.reminder_enabled && u.last_checkin_date !== todayStr && !String(u.line_user_id).startsWith('U_DEMO_')
    );
    const promptMsg = buildDailyPromptMessage();
    let sent = 0;

    for (const target of targets) {
      const result = await pushMessage(target.line_user_id, promptMsg);
      if (result.ok) sent += 1;
    }

    res.status(200).json({
      ok: true,
      date: todayStr,
      eligible: targets.length,
      sent
    });
  } catch (err) {
    console.error('/api/cron/daily-prompt error:', err);
    res.status(500).json({ error: 'Daily prompt cron failed' });
  }
}
