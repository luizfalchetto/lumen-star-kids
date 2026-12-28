import { route, readJson, json, newId, tempPassword, hashPassword, validEmail } from '../../../../lib/auth.js';
import { q, one } from '../../../../lib/db.js';
import { audit } from '../../../../lib/security.js';
import { adminUser, LIST_SQL, requireAdmin } from '../../../../lib/admin.js';
import { parsePeriod, ymdSP, addYmd, fmtBR } from '../../../../lib/plan.js';

export const GET = route(async () => {
  await requireAdmin();
  const rows = await q(`${LIST_SQL} ORDER BY u.created_at DESC`);
  return json({ users: rows.map(adminUser) });
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const b = await readJson(req);
  const email = String(b.email || '').trim().toLowerCase();
  const name = String(b.name || '').trim().slice(0, 80);
  if (!name) throw Object.assign(new Error('name'), { status: 400, userMessage: 'Informe o nome do responsável.' });
  if (!validEmail(email)) throw Object.assign(new Error('email'), { status: 400, userMessage: 'E-mail inválido.' });
  if (await one(`SELECT 1 FROM users WHERE email = $1`, [email])) throw Object.assign(new Error('exists'), { status: 409, userMessage: 'Já existe uma conta com este e-mail.' });
  const from = b.from || ymdSP();
  const until = b.until || addYmd(from, Math.max(1, Math.min(3650, Number(b.days) || 30)) - 1);
  const { planFrom, planUntil } = parsePeriod(from, until);
  const pw = tempPassword();
  const id = newId();
  await q(`INSERT INTO users (id, email, name, password_hash, role, plan_from, plan_until, notes) VALUES ($1,$2,$3,$4,'CLIENT',$5,$6,$7)`,
    [id, email, name, await hashPassword(pw), planFrom, planUntil, String(b.notes || '').slice(0, 300) || null]);
  await audit(admin.id, 'client_created', email, `acesso de ${fmtBR(planFrom)} até ${fmtBR(planUntil)}`);
  const row = await one(`${LIST_SQL} AND u.id = $1`, [id]);
  return json({ user: adminUser(row), tempPassword: pw }, 201);
});
