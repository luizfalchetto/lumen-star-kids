import crypto from 'node:crypto';
import { route, readJson, startSession, json, hashPassword, newId, sha256 } from '../../../../lib/auth.js';
import { q, one } from '../../../../lib/db.js';

const err = (status, code, userMessage) => { throw Object.assign(new Error(code), { status, userMessage }); };

export const POST = route(async (req) => {
  const A = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const P = process.env.ADMIN_PASSWORD || '';
  if (!A || P.length < 10) err(503, 'admin_not_configured', 'Configure ADMIN_EMAIL e ADMIN_PASSWORD (10+ caracteres) no Vercel.');
  const b = await readJson(req);
  const email = String(b.email || '').trim().toLowerCase();
  const pwOk = crypto.timingSafeEqual(Buffer.from(sha256(String(b.password || ''))), Buffer.from(sha256(P)));
  if (email !== A) err(401, 'invalid', 'E-mail ou senha incorretos.');
  let u = await one(`SELECT * FROM users WHERE email = $1`, [A]);
  if (!u) u = await one(`INSERT INTO users (id, email, name, password_hash, role, must_change_pwd) VALUES ($1,$2,'Administrador',$3,'ADMIN',FALSE) RETURNING *`, [newId(), A, await hashPassword(P)]);
  if (u.role !== 'ADMIN') err(409, 'email_in_use', 'Este e-mail já é de um cliente. Use outro ADMIN_EMAIL.');
  if (u.locked_until && new Date(u.locked_until).getTime() > Date.now()) err(429, 'locked', 'Muitas tentativas erradas. Aguarde 15 minutos.');
  if (!pwOk) {
    const n = u.failed_logins + 1;
    if (n >= 5) await q(`UPDATE users SET failed_logins = 0, locked_until = now() + interval '15 minutes' WHERE id = $1`, [u.id]);
    else await q(`UPDATE users SET failed_logins = $2 WHERE id = $1`, [u.id, n]);
    err(401, 'invalid', 'E-mail ou senha incorretos.');
  }
  await q(`UPDATE users SET failed_logins = 0, locked_until = NULL, active = TRUE WHERE id = $1`, [u.id]);
  return startSession(u.id, json({ ok: true }));
});
