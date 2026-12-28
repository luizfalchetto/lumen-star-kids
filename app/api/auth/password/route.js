import bcrypt from 'bcryptjs';
import { route, readJson, requireUser, hashPassword, json, startSession } from '../../../../lib/auth.js';
import { q } from '../../../../lib/db.js';
import { rateLimit, passwordProblem, audit } from '../../../../lib/security.js';

const bad = (code, userMessage) => { throw Object.assign(new Error(code), { status: 400, userMessage }); };

export const POST = route(async (req) => {
  const u = await requireUser(null, { allowExpired: true });
  const b = await readJson(req);
  await rateLimit(`pw:${u.id}`, 8, 15 * 60);
  if (!(await bcrypt.compare(String(b.current || ''), u.password_hash))) bad('wrong_password', 'A senha atual está errada.');
  if (String(b.password || '') === String(b.current || '')) bad('same_password', 'A nova senha precisa ser diferente da atual.');
  const problem = passwordProblem(b.password, u.email, u.role === 'ADMIN' ? 10 : 8);
  if (problem) bad('weak_password', problem);
  await q(`UPDATE users SET password_hash = $2, must_change_pwd = FALSE, updated_at = now() WHERE id = $1`, [u.id, await hashPassword(b.password)]);
  if (u.role === 'ADMIN') await audit(u.id, 'admin_password_changed', u.email);
  // Troca o token da sessão depois de mudar a senha (qualquer outra sessão já fica revogada).
  return startSession(u.id, json({ ok: true }));
});
