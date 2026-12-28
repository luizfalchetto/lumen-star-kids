import { route, readJson, checkLogin, startSession, json, publicUser } from '../../../../lib/auth.js';
import { limitIp } from '../../../../lib/security.js';

export const POST = route(async (req) => {
  const b = await readJson(req);
  await limitIp('login', 10, 15 * 60);
  const u = await checkLogin(b.email, b.password, 'CLIENT');
  const expired = u.plan_until && new Date(u.plan_until).getTime() < Date.now();
  return startSession(u.id, json({ user: publicUser(u), planExpired: !!expired, reminders: u.reminders !== false }));
});
