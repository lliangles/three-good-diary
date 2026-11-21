import { authenticateLiffRequest } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { getTaipeiHour, getTaipeiToday } from '../_lib/time.js';

export default async function handler(req, res) {
  try {
    const auth = await authenticateLiffRequest(req, res);
    if (!auth) return;

    const { user } = auth;
    const supabase = getSupabase();
    const todayStr = getTaipeiToday();

    if (req.method === 'GET') {
      const { data: links, error: linkErr } = await supabase
        .from('friendships')
        .select('friend_id, users!friendships_friend_id_fkey ( line_user_id, display_name, picture_url, streak_days, last_checkin_date )')
        .eq('user_id', user.line_user_id);

      if (linkErr) throw linkErr;

      const friendIds = (links || []).map((l) => l.friend_id);
      const todayBadgeMap = new Map();
      const sentLogSet = new Set();

      if (friendIds.length > 0) {
        // 嚴格隱私邊界：僅讀取好友今日的三好／四給徽章，絕不查詢或回傳任何日記原文
        const [diariesRes, logsRes] = await Promise.all([
          supabase
            .from('diaries')
            .select('line_user_id, good_type, four_gives, created_at')
            .in('line_user_id', friendIds)
            .eq('entry_date', todayStr)
            .order('created_at', { ascending: false }),
          supabase
            .from('cheer_logs')
            .select('receiver_id, action_type')
            .eq('sender_id', user.line_user_id)
            .eq('action_date', todayStr)
        ]);

        if (diariesRes.error) throw diariesRes.error;
        if (logsRes.error) throw logsRes.error;

        for (const d of diariesRes.data || []) {
          if (!todayBadgeMap.has(d.line_user_id)) {
            todayBadgeMap.set(d.line_user_id, {
              good_type: d.good_type,
              four_gives: d.four_gives
            });
          }
        }

        for (const l of logsRes.data || []) {
          sentLogSet.add(`${l.receiver_id}:${l.action_type}`);
        }
      }

      const friends = (links || []).map((row) => {
        const f = row.users || {};
        const badge = todayBadgeMap.get(row.friend_id) || null;
        return {
          friend_id: row.friend_id,
          display_name: f.display_name || '共好夥伴',
          picture_url: f.picture_url || '',
          streak_days: f.streak_days || 0,
          checked_in_today: Boolean(badge),
          today_good_type: badge?.good_type || null,
          today_four_gives: badge?.four_gives || null,
          cheered_today: sentLogSet.has(`${row.friend_id}:cheer`),
          nudged_today: sentLogSet.has(`${row.friend_id}:nudge`)
        };
      });

      friends.sort((a, b) => Number(b.checked_in_today) - Number(a.checked_in_today));

      res.status(200).json({
        today: todayStr,
        invite_code: user.invite_code,
        can_nudge_now: getTaipeiHour() >= 20,
        friends
      });
      return;
    }

    if (req.method === 'POST') {
      const code = String(req.body?.invite_code || '')
        .trim()
        .toUpperCase();

      if (!/^[A-Z0-9]{6}$/.test(code)) {
        res.status(400).json({ error: '請輸入正確的 6 碼英數邀請碼' });
        return;
      }

      const { data: target, error: findErr } = await supabase
        .from('users')
        .select('line_user_id, display_name, picture_url, streak_days')
        .eq('invite_code', code)
        .maybeSingle();

      if (findErr) throw findErr;
      if (!target) {
        res.status(404).json({ error: '找不到此邀請碼，請確認後再試' });
        return;
      }

      if (target.line_user_id === user.line_user_id) {
        res.status(400).json({ error: '不能綁定自己的邀請碼喔' });
        return;
      }

      // 雙向寫入好友關聯，讓雙方都能互相看見燈號並送出歡喜
      const { error: upsertErr } = await supabase.from('friendships').upsert(
        [
          { user_id: user.line_user_id, friend_id: target.line_user_id },
          { user_id: target.line_user_id, friend_id: user.line_user_id }
        ],
        { onConflict: 'user_id,friend_id' }
      );

      if (upsertErr) throw upsertErr;

      res.status(200).json({
        ok: true,
        message: `已成功與【${target.display_name}】成為共好夥伴！`,
        friend: target
      });
      return;
    }

    if (req.method === 'DELETE') {
      const friendId = String(req.query?.friend_id || req.body?.friend_id || '').trim();
      if (!friendId) {
        res.status(400).json({ error: '缺少 friend_id 參數' });
        return;
      }

      await supabase
        .from('friendships')
        .delete()
        .or(
          `and(user_id.eq.${user.line_user_id},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${user.line_user_id})`
        );

      res.status(200).json({ ok: true, message: '已解除共好夥伴綁定' });
      return;
    }

    res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    console.error('/api/liff/friends error:', err);
    res.status(500).json({ error: '好友資料處理失敗，請稍後再試' });
  }
}
