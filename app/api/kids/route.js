import { route, readJson, requireUser, json, newId } from '../../../lib/auth.js';
import { q, one } from '../../../lib/db.js';
import { rateLimit } from '../../../lib/security.js';
import { AGES_OK, AVATARS, MAX_KIDS, publicKid } from '../../../lib/kids.js';

export const GET = route(async () => {
  const u = await requireUser();
  const rows = await q(`SELECT * FROM kids WHERE user_id = $1 ORDER BY created_at`, [u.id]);
  return json({ kids: rows.map(publicKid) });
});

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = await readJson(req);
  await rateLimit(`kid_create:${u.id}`, 10, 3600);
  const name = String(b.name || '').trim().slice(0, 16);
  if (!name) throw Object.assign(new Error('name'), { status: 400, userMessage: 'Escreva um apelido.' });
  if (!AGES_OK.includes(b.age)) throw Object.assign(new Error('age'), { status: 400, userMessage: 'Escolha a idade.' });
  if (b.consent !== true) throw Object.assign(new Error('consent'), { status: 400, userMessage: 'O responsável precisa marcar a autorização.' });
  const n = await one(`SELECT count(*)::int n FROM kids WHERE user_id = $1`, [u.id]);
  if (n.n >= MAX_KIDS) throw Object.assign(new Error('max_kids'), { status: 400, userMessage: `Seu plano permite até ${MAX_KIDS} perfis.` });
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const k = await one(
    `INSERT INTO kids (id, user_id, name, avatar, age, start, consent_at) VALUES ($1,$2,$3,$4,$5,$6,now()) RETURNING *`,
    [newId(), u.id, name, AVATARS.includes(b.avatar) ? b.avatar : AVATARS[0], b.age, today]);
  return json({ kid: publicKid(k) }, 201);
});
