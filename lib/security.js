import crypto from 'node:crypto';
import { headers } from 'next/headers';
import { q, one } from './db.js';

/** IP do visitante (Vercel preenche x-forwarded-for / x-real-ip). Guardamos só um hash (LGPD: minimização). */
export async function clientIp() {
  const h = await headers();
  return (h.get('x-real-ip') || (h.get('x-forwarded-for') || '').split(',')[0] || 'unknown').trim();
}
export function ipHash(ip) {
  const salt = process.env.IP_HASH_SALT || process.env.DATABASE_URL || 'lumen';
  return crypto.createHash('sha256').update(salt + '|' + ip).digest('hex').slice(0, 32);
}

/**
 * Limite de tentativas em janela fixa, guardado no Postgres (funciona com várias instâncias serverless).
 * Lança 429 quando passa de `max` dentro de `windowSec`.
 */
export async function rateLimit(key, max, windowSec, message) {
  const r = await one(
    `INSERT INTO rate_limits (key, count, reset_at) VALUES ($1, 1, now() + make_interval(secs => $2))
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.reset_at < now() THEN 1 ELSE rate_limits.count + 1 END,
       reset_at = CASE WHEN rate_limits.reset_at < now() THEN now() + make_interval(secs => $2) ELSE rate_limits.reset_at END
     RETURNING count, reset_at`, [key, windowSec]);
  if (r.count > max) {
    const wait = Math.max(1, Math.ceil((new Date(r.reset_at).getTime() - Date.now()) / 60000));
    throw Object.assign(new Error('rate_limited'), { status: 429, userMessage: message || `Muitas tentativas. Aguarde ${wait} minuto${wait > 1 ? 's' : ''} e tente de novo.` });
  }
}

/** Limite por IP (hash) + nome da ação. */
export async function limitIp(action, max, windowSec, message) {
  return rateLimit(`ip:${action}:${ipHash(await clientIp())}`, max, windowSec, message);
}

/** Registro de auditoria (quem fez o quê, quando). Nunca guarda senhas. */
export async function audit(actorId, action, target = null, detail = null) {
  try {
    await q(`INSERT INTO audit_log (actor_id, action, target, ip_hash, detail) VALUES ($1,$2,$3,$4,$5)`,
      [actorId, action, target, ipHash(await clientIp()), detail ? String(detail).slice(0, 300) : null]);
  } catch (e) { console.error('audit_failed', e.message); }
}

const COMMON = new Set(['12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', 'password', 'password1', 'senha123', 'senha1234',
  'qwerty123', 'abc12345', 'abcd1234', 'a1b2c3d4', '1q2w3e4r', 'iloveyou1', 'brasil123', 'mudar123', 'admin123', 'lumen123', 'escola123', 'teste123']);

/** Senha forte o bastante: tamanho mínimo, letras e números, fora da lista das mais usadas e sem o e-mail. */
export function passwordProblem(pw, email, minLen = 8) {
  const s = String(pw || '');
  if (s.length < minLen || s.length > 100) return `A senha precisa ter de ${minLen} a 100 caracteres.`;
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Use letras e números na senha.';
  if (COMMON.has(s.toLowerCase())) return 'Essa senha é muito comum. Escolha outra.';
  const local = String(email || '').split('@')[0].toLowerCase();
  if (local.length >= 4 && s.toLowerCase().includes(local)) return 'A senha não pode conter o seu e-mail.';
  if (/^(.)\1+$/.test(s)) return 'Escolha uma senha menos previsível.';
  return null;
}
