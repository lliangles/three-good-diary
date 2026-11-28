import { authenticateLiffRequest } from '../_lib/auth.js';
import { getSupabase } from '../_lib/supabase.js';
import { formatReminderWindow, isValidReminderHour } from '../../shared/reminder.js';

// LIFF 端調整每日提醒的開關與時段（只能改自己的設定）
export default async function handler(req, res) {
  if (req.method !== 'PATCH') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const auth = await authenticateLiffRequest(req, res);
    if (!auth) return;

    const { reminder_enabled: enabled, reminder_hour: hour } = req.body || {};
    const patch = {};

    if (enabled !== undefined) {
      if (typeof enabled !== 'boolean') {
        res.status(400).json({ error: '提醒開關的格式不正確' });
        return;
      }
      patch.reminder_enabled = enabled;
    }

    if (hour !== undefined) {
      if (!isValidReminderHour(hour)) {
        res.status(400).json({ error: '請選擇 6 點到 23 點之間的提醒時段' });
        return;
      }
      patch.reminder_hour = hour;
    }

    if (Object.keys(patch).length === 0) {
      res.status(400).json({ error: '沒有要更新的設定' });
      return;
    }

    patch.updated_at = new Date().toISOString();

    const { data: updated, error } = await getSupabase()
      .from('users')
      .update(patch)
      .eq('line_user_id', auth.user.line_user_id)
      .select('reminder_enabled, reminder_hour')
      .single();

    if (error) throw error;

    res.status(200).json({
      ok: true,
      reminder_enabled: updated.reminder_enabled,
      reminder_hour: updated.reminder_hour,
      message: updated.reminder_enabled
        ? `設定好了，提醒時段是每天 ${formatReminderWindow(updated.reminder_hour)}`
        : '已關閉每日提醒'
    });
  } catch (err) {
    console.error('/api/liff/settings error:', err);
    res.status(500).json({ error: '無法儲存提醒設定，請稍後再試' });
  }
}
