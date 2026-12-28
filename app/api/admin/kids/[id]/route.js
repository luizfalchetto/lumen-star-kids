import { route, readJson, json } from '../../../../../lib/auth.js';
import { one } from '../../../../../lib/db.js';
import { requireAdmin } from '../../../../../lib/admin.js';
import { audit } from '../../../../../lib/security.js';
import { classDaysOf } from '../../../../../lib/progress.js';

const DAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Dias da semana com aula presencial (0 = domingo … 6 = sábado). Nesses dias o aluno não recebe lembrete. */
export const PATCH = route(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const b = await readJson(req);
  const days = [...new Set((Array.isArray(b.classDays) ? b.classDays : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
  const k = await one(`UPDATE kids SET class_days = $2, updated_at = now() WHERE id = $1 RETURNING *`, [id, days.join(',')]);
  if (!k) throw Object.assign(new Error('not_found'), { status: 404, userMessage: 'Aluno não encontrado.' });
  await audit(admin.id, 'class_days_set', k.name, days.map((d) => DAYS[d]).join(', ') || 'nenhum');
  return json({ ok: true, classDays: classDaysOf(k) });
});
