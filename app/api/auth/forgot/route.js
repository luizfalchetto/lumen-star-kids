import crypto from 'node:crypto';
import { route, readJson, json, sha256 } from '../../../../lib/auth.js';
import { q, one } from '../../../../lib/db.js';
import { limitIp, rateLimit, audit } from '../../../../lib/security.js';
import { sendMail, layout, appUrl } from '../../../../lib/mail.js';

const MINUTES = 30;

/** Pede o link de redefinição. Sempre responde igual, exista ou não a conta (não revela e-mails cadastrados). */
export const POST = route(async (req) => {
  const b = await readJson(req);
  await limitIp('forgot', 5, 15 * 60);
  const email = String(b.email || '').trim().toLowerCase().slice(0, 160);
  const ok = json({ ok: true, message: 'Se o e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Ele vale por 30 minutos.' });
  if (!email) return ok;
  await rateLimit(`forgot:${sha256(email)}`, 3, 3600);
  const u = await one(`SELECT id, email, name, role, active FROM users WHERE email = $1`, [email]);
  if (!u || !u.active) return ok;
  const token = crypto.randomBytes(32).toString('base64url');
  await q(`INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1,$2, now() + interval '${MINUTES} minutes')`, [sha256(token), u.id]);
  const link = `${appUrl()}${u.role === 'ADMIN' ? '/admin' : '/'}?reset=${token}`;
  await sendMail(u.email, 'Criar nova senha · Lumen Star Kids', layout({
    title: 'Vamos criar uma nova senha',
    paragraphs: [`Olá, ${u.name}!`, 'Recebemos um pedido para criar uma nova senha na sua conta do Lumen Star Kids.', `O link abaixo vale por ${MINUTES} minutos e só pode ser usado uma vez.`],
    button: { label: 'Criar nova senha', url: link },
    footer: 'Se não foi você que pediu, ignore este e-mail: sua senha atual continua valendo.',
  }));
  if (u.role === 'ADMIN') await audit(u.id, 'admin_reset_requested', u.email);
  return ok;
});
