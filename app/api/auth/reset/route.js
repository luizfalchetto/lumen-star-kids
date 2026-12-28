import { route, readJson, json, sha256, hashPassword } from '../../../../lib/auth.js';
import { q, one, tx } from '../../../../lib/db.js';
import { limitIp, passwordProblem, audit } from '../../../../lib/security.js';

const bad = (code, userMessage, status = 400) => { throw Object.assign(new Error(code), { status, userMessage }); };

/** Cria a nova senha com o token do e-mail. Derruba todas as sessões abertas da conta. */
export const POST = route(async (req) => {
  const b = await readJson(req);
  await limitIp('reset', 10, 15 * 60);
  const r = await one(
    `SELECT pr.token_hash, u.id, u.email, u.role FROM password_resets pr JOIN users u ON u.id = pr.user_id
      WHERE pr.token_hash = $1 AND pr.used_at IS NULL AND pr.expires_at > now() AND u.active`, [sha256(String(b.token || ''))]);
  if (!r) bad('invalid_token', 'Este link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".');
  const problem = passwordProblem(b.password, r.email, r.role === 'ADMIN' ? 10 : 8);
  if (problem) bad('weak_password', problem);
  await tx(async (t) => {
    await t(`UPDATE users SET password_hash = $2, must_change_pwd = FALSE, failed_logins = 0, locked_until = NULL, updated_at = now() WHERE id = $1`, [r.id, await hashPassword(b.password)]);
    await t(`UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL`, [r.id]);
    await t(`UPDATE sessions SET revoked_at = now(), revoke_reason = 'password_reset' WHERE user_id = $1 AND revoked_at IS NULL`, [r.id]);
  });
  if (r.role === 'ADMIN') await audit(r.id, 'admin_password_reset', r.email);
  return json({ ok: true, role: r.role });
});
