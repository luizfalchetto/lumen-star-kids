import { route, readJson, checkLogin, startSession, json, publicUser } from '../../../../lib/auth.js';
import { limitIp } from '../../../../lib/security.js';
import { planState } from '../../../../lib/plan.js';

export const POST = route(async (req) => {
  const b = await readJson(req);
  await limitIp('login', 10, 15 * 60);
  const u = await checkLogin(b.email, b.password, 'CLIENT');
  const st = planState(u);
  return startSession(u.id, json({ user: publicUser(u), planExpired: st.status === 'expired', planNotStarted: st.status === 'not_started', daysLeft: st.daysLeft, reminders: u.reminders !== false }));
});
