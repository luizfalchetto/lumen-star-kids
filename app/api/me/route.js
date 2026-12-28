import { route, requireUser, json, publicUser } from '../../../lib/auth.js';
import { planState } from '../../../lib/plan.js';

export const GET = route(async () => {
  const u = await requireUser(null, { allowExpired: true });
  const st = u.role === 'CLIENT' ? planState(u) : { status: 'active', daysLeft: null };
  return json({ user: publicUser(u), planExpired: st.status === 'expired', planNotStarted: st.status === 'not_started', daysLeft: st.daysLeft,
    support: process.env.SUPPORT_CONTACT || '', reminders: u.reminders !== false });
});
