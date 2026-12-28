import { route, json } from '../../../../../../lib/auth.js';
import { q } from '../../../../../../lib/db.js';
import { requireAdmin } from '../../../../../../lib/admin.js';
import { dayNum } from '../../../../../../lib/kids.js';
import { certificatesFor, daysDoneIn, classDaysOf } from '../../../../../../lib/progress.js';

export const GET = route(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const rows = await q(`SELECT * FROM kids WHERE user_id = $1 ORDER BY created_at`, [id]);
  return json({ kids: rows.map((k) => ({
    id: k.id, name: k.name, avatar: k.avatar, age: k.age, day: dayNum(k), done: daysDoneIn(k.data, 1, 300),
    classDays: classDaysOf(k), certificates: certificatesFor(k),
  })) });
});
