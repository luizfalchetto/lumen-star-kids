import { route, readJson, requireUser, json } from '../../../../lib/auth.js';
import { q, one } from '../../../../lib/db.js';
import { rateLimit } from '../../../../lib/security.js';
import { AGES_OK, ownKid, publicKid } from '../../../../lib/kids.js';

const MAX_DATA = 400_000;

export const PUT = route(async (req, { params }) => {
  const u = await requireUser();
  const { id } = await params;
  await rateLimit(`kid_save:${u.id}`, 240, 300);
  const k = await ownKid(u, id);
  const b = await readJson(req);
  const data = b.data && typeof b.data === 'object' ? b.data : k.data;
  const s = JSON.stringify(data);
  if (s.length > MAX_DATA) throw Object.assign(new Error('too_big'), { status: 413, userMessage: 'Dados grandes demais.' });
  const age = AGES_OK.includes(b.age) ? b.age : k.age;
  const rate = [0.65, 0.8, 0.95].includes(Number(b.rate)) ? Number(b.rate) : k.rate;
  const row = await one(`UPDATE kids SET data = $3::jsonb, age = $4, rate = $5, updated_at = now() WHERE id = $1 AND user_id = $2 RETURNING *`, [k.id, u.id, s, age, rate]);
  return json({ kid: publicKid(row) });
});

export const DELETE = route(async (req, { params }) => {
  const u = await requireUser();
  const { id } = await params;
  const k = await ownKid(u, id);
  await q(`DELETE FROM kids WHERE id = $1 AND user_id = $2`, [k.id, u.id]);
  return json({ ok: true });
});
