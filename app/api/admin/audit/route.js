import { route, json } from '../../../../lib/auth.js';
import { q } from '../../../../lib/db.js';
import { requireAdmin } from '../../../../lib/admin.js';

export const GET = route(async () => {
  await requireAdmin();
  const rows = await q(`SELECT at, action, target, detail FROM audit_log ORDER BY at DESC LIMIT 100`);
  return json({ events: rows });
});
