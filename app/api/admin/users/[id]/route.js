import { route, readJson, json, tempPassword, hashPassword } from '../../../../../lib/auth.js';
import { q, one } from '../../../../../lib/db.js';
import { audit } from '../../../../../lib/security.js';
import { adminUser, LIST_SQL, requireAdmin } from '../../../../../lib/admin.js';
import { parsePeriod, extendUntil, fmtBR } from '../../../../../lib/plan.js';

const notFound = () => { throw Object.assign(new Error('not_found'), { status: 404, userMessage: 'Conta não encontrada.' }); };
const kick = (id, why) => q(`UPDATE sessions SET revoked_at = now(), revoke_reason = $2 WHERE user_id = $1 AND revoked_at IS NULL`, [id, why]);

export const PATCH = route(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const u = await one(`SELECT * FROM users WHERE id = $1 AND role = 'CLIENT'`, [id]);
  if (!u) notFound();
  const b = await readJson(req);
  let tempPw = null, detail = null;
  switch (b.action) {
    case 'renew': {
      // Renovação: soma dias ao término atual (ou a partir de hoje, se já venceu) e zera os avisos de vencimento.
      const days = Math.max(1, Math.min(3650, Number(b.days) || 30));
      const until = extendUntil(u.plan_until, days);
      await q(`UPDATE users SET plan_until = $2, expiry_notice = NULL, updated_at = now() WHERE id = $1`, [id, until]);
      detail = `+${days} dias, até ${fmtBR(until)}`;
      break;
    }
    case 'period': {
      // Período definido pela administração: de quando até quando.
      const { planFrom, planUntil } = parsePeriod(b.from, b.until);
      const later = !u.plan_until || planUntil > new Date(u.plan_until);
      await q(`UPDATE users SET plan_from = $2, plan_until = $3, expiry_notice = CASE WHEN $4 THEN NULL ELSE expiry_notice END, updated_at = now() WHERE id = $1`, [id, planFrom, planUntil, later]);
      detail = `de ${fmtBR(planFrom)} até ${fmtBR(planUntil)}`;
      break;
    }
    case 'block':
      await q(`UPDATE users SET active = FALSE, updated_at = now() WHERE id = $1`, [id]);
      await kick(id, 'blocked');
      break;
    case 'unblock':
      await q(`UPDATE users SET active = TRUE, locked_until = NULL, failed_logins = 0, updated_at = now() WHERE id = $1`, [id]);
      break;
    case 'logout':
      await kick(id, 'admin_logout');
      break;
    case 'reset':
      tempPw = tempPassword();
      await q(`UPDATE users SET password_hash = $2, must_change_pwd = TRUE, locked_until = NULL, failed_logins = 0, updated_at = now() WHERE id = $1`, [id, await hashPassword(tempPw)]);
      await kick(id, 'password_reset');
      break;
    case 'edit':
      await q(`UPDATE users SET name = COALESCE(NULLIF($2,''), name), notes = $3, updated_at = now() WHERE id = $1`,
        [id, String(b.name || '').trim().slice(0, 80), String(b.notes || '').slice(0, 300) || null]);
      break;
    default:
      throw Object.assign(new Error('bad_action'), { status: 400 });
  }
  await audit(admin.id, 'client_' + b.action, u.email, detail);
  const row = await one(`${LIST_SQL} AND u.id = $1`, [id]);
  return json({ user: adminUser(row), tempPassword: tempPw });
});

export const DELETE = route(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const r = await q(`DELETE FROM users WHERE id = $1 AND role = 'CLIENT' RETURNING id, email`, [id]);
  if (!r.length) notFound();
  await audit(admin.id, 'client_deleted', r[0].email);
  return json({ ok: true });
});
