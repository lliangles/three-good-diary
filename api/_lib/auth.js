import { verifyLiffIdToken } from './line.js';
import { ensureUser } from './supabase.js';

export async function authenticateLiffRequest(req, res) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ error: 'Missing Authorization Bearer idToken' });
    return null;
  }

  const profile = await verifyLiffIdToken(token);
  if (!profile) {
    res.status(401).json({ error: 'Invalid or expired LINE idToken' });
    return null;
  }

  const user = await ensureUser(profile.userId, {
    displayName: profile.displayName,
    pictureUrl: profile.pictureUrl
  });

  return { user, profile };
}
