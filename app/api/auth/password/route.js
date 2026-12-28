import bcrypt from 'bcryptjs';
import { route, readJson, requireUser, validPassword, hashPassword, json } from '../../../../lib/auth.js';
import { q } from '../../../../lib/db.js';

export const POST = route(async (req) => {
  const u = await requireUser(null, { allowExpired: true });
  const b = await readJson(req);
  if (!(await bcrypt.compare(String(b.current || ''), u.password_hash))) {
    throw Object.assign(new Error('wrong_password'), { status: 400, userMessage: 'A senha atual está errada.' });
  }
  if (String(b.password || '') === String(b.current || '')) {
    throw Object.assign(new Error('same_password'), { status: 400, userMessage: 'A nova senha precisa ser diferente da atual.' });
  }
  if (!validPassword(b.password)) {
    throw Object.assign(new Error('weak_password'), { status: 400, userMessage: 'A nova senha precisa ter 8 caracteres ou mais, com letras e números.' });
  }
  await q(`UPDATE users SET password_hash = $2, must_change_pwd = FALSE, updated_at = now() WHERE id = $1`, [u.id, await hashPassword(b.password)]);
  return json({ ok: true });
});
