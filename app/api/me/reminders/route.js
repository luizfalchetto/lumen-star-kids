import { route, readJson, requireUser, json } from '../../../../lib/auth.js';
import { q } from '../../../../lib/db.js';

export const POST = route(async (req) => {
  const u = await requireUser('CLIENT', { allowExpired: true });
  const b = await readJson(req);
  await q(`UPDATE users SET reminders = $2 WHERE id = $1`, [u.id, b.on === true]);
  return json({ ok: true, reminders: b.on === true });
});
