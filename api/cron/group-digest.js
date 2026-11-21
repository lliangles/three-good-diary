import { buildGroupProgressFlex, pushMessage } from '../_lib/line.js';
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

    const { data: allMembers, error: mErr } = await supabase
      .from('group_members')
      .select('group_id, line_user_id, users ( display_name )');

    if (mErr) throw mErr;

    const { data: todayDiaries, error: dErr } = await supabase
      .from('diaries')
      .select('line_user_id, good_type, created_at')
      .eq('entry_date', todayStr)
      .order('created_at', { ascending: false });

    if (dErr) throw dErr;

    const todayMap = new Map();
    for (const d of todayDiaries || []) {
      if (!todayMap.has(d.line_user_id)) {
        todayMap.set(d.line_user_id, d.good_type);
      }
    }

    // 依群組分組，並僅對今日至少有 1 位成員打卡的活躍群組發送 1 則彙整卡片（節流 75%+ Push 配額）
    const groupMap = new Map();
    for (const row of allMembers || []) {
      if (!groupMap.has(row.group_id)) groupMap.set(row.group_id, []);
      const goodType = todayMap.get(row.line_user_id) || null;
      groupMap.get(row.group_id).push({
        line_user_id: row.line_user_id,
        display_name: row.users?.display_name || '共好夥伴',
        checked: Boolean(goodType),
        good_type: goodType
      });
    }

    let sent = 0;
    let activeGroups = 0;

    for (const [groupId, members] of groupMap.entries()) {
      const checkedCount = members.filter((m) => m.checked).length;
      if (checkedCount === 0) continue;
      activeGroups += 1;
      members.sort((a, b) => Number(b.checked) - Number(a.checked));
      const flex = buildGroupProgressFlex({
        members,
        checkedCount,
        totalCount: members.length
      });
      const result = await pushMessage(groupId, flex);
      if (result.ok) sent += 1;
    }

    res.status(200).json({
      ok: true,
      date: todayStr,
      totalGroups: groupMap.size,
      activeGroups,
      sent
    });
  } catch (err) {
    console.error('/api/cron/group-digest error:', err);
    res.status(500).json({ error: 'Group digest cron failed' });
  }
}
