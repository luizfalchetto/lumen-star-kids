import { route, requireUser, json, publicUser } from '../../../lib/auth.js';

export const GET = route(async () => {
  const u = await requireUser(null, { allowExpired: true });
  const expired = u.role === 'CLIENT' && u.plan_until && new Date(u.plan_until).getTime() < Date.now();
  return json({ user: publicUser(u), planExpired: !!expired, support: process.env.SUPPORT_CONTACT || '', reminders: u.reminders !== false });
});
