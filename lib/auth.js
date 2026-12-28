import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { q, one, tx } from './db.js';

// Em produção o prefixo __Host- obriga o navegador a só aceitar o cookie via HTTPS, no próprio domínio e sem subdomínios.
export const COOKIE = process.env.NODE_ENV === 'production' ? '__Host-lsk_s' : 'lsk_s';
const ADMIN_SESSION_HOURS = 12;
const MAX_BODY = 512 * 1024;
const SESSION_DAYS = 30;
const LOCK_AFTER = 5;
const LOCK_MINUTES = 15;
const DUMMY_HASH = bcrypt.hashSync('dummy-password-1', 10);

export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const newId = () => crypto.randomUUID();
const newToken = () => crypto.randomBytes(32).toString('base64url');

export function json(data, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}
export const fail = (status, code, message) => json({ error: { code, message } }, status);

/** Accepts only same-site JSON writes (CSRF protection on top of SameSite cookies). */
export async function readJson(req) {
  const ct = req.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw Object.assign(new Error('bad_content_type'), { status: 415 });
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  let originHost = null;
  try { originHost = origin ? new URL(origin).host : null; } catch { originHost = 'invalid'; }
  if (originHost && host && originHost !== host) throw Object.assign(new Error('bad_origin'), { status: 403 });
  const site = req.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'none'].includes(site)) throw Object.assign(new Error('bad_origin'), { status: 403 });
  const len = Number(req.headers.get('content-length') || 0);
  if (len > MAX_BODY) throw Object.assign(new Error('too_large'), { status: 413 });
  const text = await req.text();
  if (text.length > MAX_BODY) throw Object.assign(new Error('too_large'), { status: 413 });
  try { return JSON.parse(text); } catch { throw Object.assign(new Error('bad_json'), { status: 400 }); }
}

/** Wraps a route handler so thrown errors become JSON responses. */
export const route = (fn) => async (req, ctx) => {
  try { return await fn(req, ctx); } catch (e) {
    if (!e.status) console.error(e);
    return fail(e.status || 500, e.status ? e.message : 'error', e.userMessage || (e.status ? e.message : 'Erro inesperado. Tente de novo.'));
  }
};

export const hashPassword = (pw) => bcrypt.hash(pw, 10);
export function tempPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  let s = '';
  for (const b of crypto.randomBytes(8)) s += abc[b % abc.length];
  return s + String(crypto.randomInt(10, 99));
}
export const validPassword = (pw) => typeof pw === 'string' && pw.length >= 8 && pw.length <= 100 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
export const validEmail = (e) => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 160;

/** Starts the only active session of a user: every older session is revoked (one session per account). */
export async function startSession(userId, res) {
  const token = newToken();
  const ua = (await headers()).get('user-agent')?.slice(0, 200) || null;
  await tx(async (t) => {
    await t(`UPDATE sessions SET revoked_at = now(), revoke_reason = 'replaced' WHERE user_id = $1 AND revoked_at IS NULL`, [userId]);
    await t(`INSERT INTO sessions (id, token_hash, user_id, user_agent) VALUES ($1,$2,$3,$4)`, [newId(), sha256(token), userId, ua]);
  });
  res.cookies.set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: SESSION_DAYS * 86400,
  });
  return res;
}

export async function endSession(res) {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) await q(`UPDATE sessions SET revoked_at = now(), revoke_reason = 'logout' WHERE token_hash = $1 AND revoked_at IS NULL`, [sha256(token)]);
  res.cookies.set(COOKIE, '', { path: '/', maxAge: 0, httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
  return res;
}

/** Returns the signed-in user row or throws {status, message=code}. */
export async function requireUser(role, { allowExpired = false } = {}) {
  const token = (await cookies()).get(COOKIE)?.value;
  const err = (status, code) => { throw Object.assign(new Error(code), { status }); };
  if (!token) err(401, 'no_session');
  const s = await one(
    `SELECT s.id sid, s.created_at s_created, s.last_seen, s.revoked_at, s.revoke_reason, u.*
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1`, [sha256(token)]);
  if (!s) err(401, 'no_session');
  if (s.revoked_at) err(401, s.revoke_reason || 'revoked');
  const age = Date.now() - new Date(s.s_created).getTime();
  if (age > SESSION_DAYS * 86400e3) err(401, 'expired');
  if (s.role === 'ADMIN' && age > ADMIN_SESSION_HOURS * 3600e3) err(401, 'expired');
  if (!s.active) err(403, 'blocked');
  if (role && s.role !== role) err(403, 'forbidden');
  if (!allowExpired && s.role === 'CLIENT') {
    if (s.plan_from && new Date(s.plan_from).getTime() > Date.now()) err(402, 'plan_not_started');
    if (s.plan_until && new Date(s.plan_until).getTime() < Date.now()) err(402, 'plan_expired');
  }
  if (Date.now() - new Date(s.last_seen).getTime() > 60e3) q(`UPDATE sessions SET last_seen = now() WHERE id = $1`, [s.sid]).catch(() => {});
  return s;
}

export async function checkLogin(email, password, role) {
  const e = String(email || '').trim().toLowerCase();
  const pw = String(password || '');
  const u = await one(`SELECT * FROM users WHERE email = $1`, [e]);
  const bad = () => { throw Object.assign(new Error('invalid'), { status: 401, userMessage: 'E-mail ou senha incorretos.' }); };
  if (!u || u.role !== role) { await bcrypt.compare(pw, DUMMY_HASH); bad(); }
  if (u.locked_until && new Date(u.locked_until).getTime() > Date.now()) {
    throw Object.assign(new Error('locked'), { status: 429, userMessage: `Muitas tentativas erradas. Tente de novo em ${LOCK_MINUTES} minutos.` });
  }
  if (!(await bcrypt.compare(pw, u.password_hash))) {
    const n = u.failed_logins + 1;
    if (n >= LOCK_AFTER) await q(`UPDATE users SET failed_logins = 0, locked_until = now() + interval '${LOCK_MINUTES} minutes' WHERE id = $1`, [u.id]);
    else await q(`UPDATE users SET failed_logins = $2 WHERE id = $1`, [u.id, n]);
    bad();
  }
  if (!u.active) throw Object.assign(new Error('blocked'), { status: 403, userMessage: 'Conta bloqueada. Fale com a Escola Lumen.' });
  if (u.failed_logins || u.locked_until) await q(`UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1`, [u.id]);
  return u;
}

export const publicUser = (u) => ({
  name: u.name, email: u.email, role: u.role, planFrom: u.plan_from, planUntil: u.plan_until, mustChangePwd: u.must_change_pwd,
});
