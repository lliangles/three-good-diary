import { authenticateLiffRequest } from '../_lib/auth.js';
import { getQuoteById } from '../_lib/quotes.js';
import { getSupabase } from '../_lib/supabase.js';
import { getLotusStage, getTaipeiDateOffset, getTaipeiToday } from '../_lib/time.js';

function getMonthBounds(monthParam) {
  const today = getTaipeiToday();
  const safeMonth = /^\d{4}-\d{2}$/.test(monthParam || '') ? monthParam : today.slice(0, 7);
  const [yearStr, monStr] = safeMonth.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monStr) - 1;
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return {
    month: safeMonth,
    startDate: `${safeMonth}-01`,
    endDate: `${safeMonth}-${String(lastDay).padStart(2, '0')}`
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const auth = await authenticateLiffRequest(req, res);
    if (!auth) return;

    const { user } = auth;
    const supabase = getSupabase();
    const { month, startDate, endDate } = getMonthBounds(req.query?.month);
    const todayStr = getTaipeiToday();
    const weekStartStr = getTaipeiDateOffset(-6);

    const [monthRes, allStatsRes, weekRes] = await Promise.all([
      supabase
        .from('diaries')
        .select('*')
        .eq('line_user_id', user.line_user_id)
        .gte('entry_date', startDate)
        .lte('entry_date', endDate)
        .order('entry_date', { ascending: true })
        .order('created_at', { ascending: false }),
      supabase
        .from('diaries')
        .select('good_type, four_gives, mood_score')
        .eq('line_user_id', user.line_user_id),
      supabase
        .from('diaries')
        .select('*')
        .eq('line_user_id', user.line_user_id)
        .gte('entry_date', weekStartStr)
        .lte('entry_date', todayStr)
        .order('entry_date', { ascending: false })
    ]);

    if (monthRes.error) throw monthRes.error;
    if (allStatsRes.error) throw allStatsRes.error;
    if (weekRes.error) throw weekRes.error;

    const enrichDiary = (d) => ({
      ...d,
      matched_quote: getQuoteById(d.matched_quote_id)
    });

    const diaries = (monthRes.data || []).map(enrichDiary);
    const weeklyDiaries = (weekRes.data || []).map(enrichDiary);

    const goodCounts = { 做好事: 0, 說好話: 0, 存好心: 0 };
    const fourGivesCounts = { 給人信心: 0, 給人歡喜: 0, 給人希望: 0, 給人方便: 0 };
    let moodSum = 0;

    for (const row of allStatsRes.data || []) {
      if (goodCounts[row.good_type] !== undefined) goodCounts[row.good_type] += 1;
      if (fourGivesCounts[row.four_gives] !== undefined) fourGivesCounts[row.four_gives] += 1;
      moodSum += Number(row.mood_score || 4);
    }

    const totalCount = (allStatsRes.data || []).length;
    const avgMood = totalCount > 0 ? Number((moodSum / totalCount).toFixed(1)) : 0;

    res.status(200).json({
      today: todayStr,
      month,
      user: {
        line_user_id: user.line_user_id,
        display_name: user.display_name,
        picture_url: user.picture_url,
        invite_code: user.invite_code,
        streak_days: user.streak_days,
        last_checkin_date: user.last_checkin_date,
        checked_in_today: user.last_checkin_date === todayStr,
        reminder_enabled: user.reminder_enabled,
        reminder_hour: user.reminder_hour,
        lotus: getLotusStage(user.streak_days)
      },
      stats: {
        total: totalCount,
        goodCounts,
        fourGivesCounts,
        avgMood
      },
      diaries,
      weeklySummary: {
        startDate: weekStartStr,
        endDate: todayStr,
        count: weeklyDiaries.length,
        entries: weeklyDiaries.slice(0, 7)
      }
    });
  } catch (err) {
    console.error('/api/liff/me error:', err);
    res.status(500).json({ error: '無法載入個人資料，請稍後再試' });
  }
}
