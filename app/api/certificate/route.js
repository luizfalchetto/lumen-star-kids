import { route, requireUser } from '../../../lib/auth.js';
import { one } from '../../../lib/db.js';
import { certificatePdf } from '../../../lib/certificate.js';
import { certificatesFor, daysDoneIn, totalStars, wordsLearned } from '../../../lib/progress.js';
import { audit } from '../../../lib/security.js';

export const runtime = 'nodejs';

/** PDF do certificado. Famílias: só dos próprios perfis e quando liberado. Administração: de qualquer aluno. */
export const GET = route(async (req) => {
  const u = await requireUser();
  if (u.role === 'ADMIN' && u.must_change_pwd) throw Object.assign(new Error('must_change_password'), { status: 403 });
  const sp = new URL(req.url).searchParams;
  const kind = sp.get('kind') === 'final' ? 'final' : 'month';
  const month = Math.max(1, Math.min(10, Number(sp.get('month')) || 1));
  const k = u.role === 'ADMIN'
    ? await one(`SELECT * FROM kids WHERE id = $1`, [sp.get('kidId') || ''])
    : await one(`SELECT * FROM kids WHERE id = $1 AND user_id = $2`, [sp.get('kidId') || '', u.id]);
  if (!k) throw Object.assign(new Error('not_found'), { status: 404, userMessage: 'Perfil não encontrado.' });
  if (u.role !== 'ADMIN' && !certificatesFor(k).some((c) => c.kind === kind && (kind === 'final' || c.month === month))) {
    throw Object.assign(new Error('not_available'), { status: 403, userMessage: 'Este certificado ainda não foi liberado.' });
  }
  const daysDone = kind === 'final' ? daysDoneIn(k.data, 1, 300) : daysDoneIn(k.data, (month - 1) * 30 + 1, month * 30);
  const pdf = await certificatePdf({
    kidName: k.name, kind, month, daysDone, stars: totalStars(k.data), words: wordsLearned(k.data),
    date: new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'long', year: 'numeric' }),
  });
  if (u.role === 'ADMIN') await audit(u.id, 'certificate_issued', k.name, kind === 'final' ? 'formatura' : `constelação ${month}`);
  const fname = `certificado-${kind === 'final' ? 'formatura' : 'constelacao-' + month}-${k.name.normalize('NFD').replace(/[^\w]+/g, '-')}.pdf`;
  return new Response(pdf, { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${fname}"`, 'cache-control': 'no-store' } });
});
