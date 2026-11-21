import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

let client = null;

export function getSupabase() {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  return client;
}

export function generateInviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

export async function ensureUser(lineUserId, profile = {}) {
  const supabase = getSupabase();
  const { data: existing, error: selectError } = await supabase
    .from('users')
    .select('*')
    .eq('line_user_id', lineUserId)
    .maybeSingle();

  if (selectError) throw selectError;

  if (existing) {
    const patch = {};
    if (profile.displayName && profile.displayName !== existing.display_name) {
      patch.display_name = profile.displayName;
    }
    if (profile.pictureUrl && profile.pictureUrl !== existing.picture_url) {
      patch.picture_url = profile.pictureUrl;
    }
    if (Object.keys(patch).length > 0) {
      patch.updated_at = new Date().toISOString();
      const { data: updated } = await supabase
        .from('users')
        .update(patch)
        .eq('line_user_id', lineUserId)
        .select('*')
        .single();
      return updated || existing;
    }
    return existing;
  }

  // 新使用者：建立專屬 6 碼邀請碼
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const inviteCode = generateInviteCode();
    const { data: inserted, error: insertError } = await supabase
      .from('users')
      .insert({
        line_user_id: lineUserId,
        display_name: profile.displayName || '共好夥伴',
        picture_url: profile.pictureUrl || '',
        invite_code: inviteCode,
        streak_days: 0
      })
      .select('*')
      .single();

    if (!insertError) return inserted;
    if (insertError.code !== '23505') throw insertError;
  }
  throw new Error('Failed to generate unique invite_code');
}
