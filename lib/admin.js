export const adminUser = (r) => ({
  id: r.id, name: r.name, email: r.email, active: r.active, planUntil: r.plan_until, notes: r.notes,
  mustChangePwd: r.must_change_pwd, createdAt: r.created_at, kids: r.kids ?? 0,
  aiToday: r.ai_day === new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) ? r.ai_count : 0,
  session: r.s_last_seen ? { lastSeen: r.s_last_seen, device: r.s_ua, since: r.s_created } : null,
});
export const LIST_SQL = `
SELECT u.*, (SELECT count(*)::int FROM kids k WHERE k.user_id = u.id) kids,
       s.last_seen s_last_seen, s.user_agent s_ua, s.created_at s_created
  FROM users u
  LEFT JOIN LATERAL (SELECT * FROM sessions x WHERE x.user_id = u.id AND x.revoked_at IS NULL ORDER BY x.created_at DESC LIMIT 1) s ON TRUE
 WHERE u.role = 'CLIENT'`;
export const addDays = (base, days) => {
  const from = base && new Date(base).getTime() > Date.now() ? new Date(base) : new Date();
  from.setDate(from.getDate() + days);
  from.setHours(23, 59, 59, 0);
  return from;
};

import { requireUser } from './auth.js';
/** Administrador logado e com a senha já trocada (o primeiro acesso exige a troca). */
export async function requireAdmin() {
  const u = await requireUser('ADMIN');
  if (u.must_change_pwd) throw Object.assign(new Error('must_change_password'), { status: 403, userMessage: 'Troque a senha provisória para continuar.' });
  return u;
}
