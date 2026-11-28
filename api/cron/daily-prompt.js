import { buildDailyPromptMessage, pushMessage } from '../_lib/line.js';
import { getSupabase } from '../_lib/supabase.js';
import { getReminderRunHour, getTaipeiToday } from '../_lib/time.js';
import { REMINDER_HOUR_DEFAULT } from '../../shared/reminder.js';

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
    // vercel.json 每個可選時段各有一條排程，這次只推給選了該時段的人
    const runHour = getReminderRunHour(req.headers['x-vercel-cron-schedule']);

    // 順手清理隔夜未完成的殘留草稿（draft_state !== 'idle' 且最後更新日不是今天）
    const { data: allUsers, error } = await supabase
      .from('users')
      .select('line_user_id, last_checkin_date, reminder_enabled, reminder_hour, draft_state, draft_updated_at');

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

    // 僅針對開啟提醒、時段相符且今日尚未打卡的使用者推播（排除虛擬 DEMO 帳號），避免浪費 Push 配額
    const targets = (allUsers || []).filter(
      (u) => u.reminder_enabled
        && (u.reminder_hour ?? REMINDER_HOUR_DEFAULT) === runHour
        && u.last_checkin_date !== todayStr
        && !String(u.line_user_id).startsWith('U_DEMO_')
    );

    // 推播前先標記「今天已提醒」，只推給這次成功標記到的人：
    // Vercel 可能重複觸發同一次排程，使用者也可能在被提醒後把時段往後改
    let claimed = [];
    if (targets.length > 0) {
      const { data, error: claimError } = await supabase
        .from('users')
        .update({ last_reminded_date: todayStr })
        .in('line_user_id', targets.map((u) => u.line_user_id))
        .neq('last_reminded_date', todayStr)
        .select('line_user_id');
      if (claimError) throw claimError;
      claimed = data || [];
    }

    const promptMsg = buildDailyPromptMessage();
    let sent = 0;

    for (const target of claimed) {
      const result = await pushMessage(target.line_user_id, promptMsg);
      if (result.ok) sent += 1;
    }

    res.status(200).json({
      ok: true,
      date: todayStr,
      hour: runHour,
      eligible: claimed.length,
      sent
    });
  } catch (err) {
    console.error('/api/cron/daily-prompt error:', err);
    res.status(500).json({ error: 'Daily prompt cron failed' });
  }
}
