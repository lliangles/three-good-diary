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

    // 僅針對開啟提醒、且今日尚未打卡的使用者推播，避免浪費 Push 配額
    const { data: users, error } = await supabase
      .from('users')
      .select('line_user_id, last_checkin_date')
      .eq('reminder_enabled', true);

    if (error) throw error;

    const targets = (users || []).filter((u) => u.last_checkin_date !== todayStr);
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
