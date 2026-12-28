import { route, readJson, startSession, json, hashPassword, newId, checkLogin } from '../../../../lib/auth.js';
import { q, one } from '../../../../lib/db.js';
import { limitIp, audit } from '../../../../lib/security.js';

const err = (status, code, userMessage) => { throw Object.assign(new Error(code), { status, userMessage }); };

/**
 * Login do painel. Na primeira vez (nenhum administrador no banco), cria o administrador com
 * ADMIN_EMAIL e ADMIN_INITIAL_PASSWORD; a troca de senha é obrigatória no primeiro acesso.
 * Depois disso a senha vale só no banco — a variável inicial não é mais usada.
 */
export const POST = route(async (req) => {
  const b = await readJson(req);
  await limitIp('admin_login', 5, 15 * 60);
  const exists = await one(`SELECT 1 FROM users WHERE role = 'ADMIN' LIMIT 1`);
  if (!exists) {
    const A = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const INIT = process.env.ADMIN_INITIAL_PASSWORD || '';
    if (!A || !INIT) err(503, 'admin_not_configured', 'O administrador ainda não foi configurado (ADMIN_EMAIL e ADMIN_INITIAL_PASSWORD no Vercel).');
    if (await one(`SELECT 1 FROM users WHERE email = $1`, [A])) err(409, 'email_in_use', 'Este e-mail já é de um cliente. Use outro ADMIN_EMAIL.');
    await q(`INSERT INTO users (id, email, name, password_hash, role, must_change_pwd) VALUES ($1,$2,'Administração',$3,'ADMIN',TRUE) ON CONFLICT (email) DO NOTHING`,
      [newId(), A, await hashPassword(INIT)]);
  }
  let u;
  try { u = await checkLogin(b.email, b.password, 'ADMIN'); }
  catch (e) { await audit(null, 'admin_login_failed', String(b.email || '').slice(0, 80).toLowerCase(), e.message); throw e; }
  await audit(u.id, 'admin_login', u.email);
  return startSession(u.id, json({ ok: true, mustChangePwd: u.must_change_pwd }));
});
