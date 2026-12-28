import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { q } from '../../../../lib/db.js';
import { dayNum } from '../../../../lib/kids.js';
import { isDone, isClassDay } from '../../../../lib/progress.js';
import { sendMail, layout, appUrl, mailMissing } from '../../../../lib/mail.js';
import { themeOf } from '../../../../lib/bank.js';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

/**
 * Lembrete diário (Vercel Cron, 18h de Brasília). Um e-mail por família com as crianças que ainda não fizeram
 * a missão do dia. Crianças em dia de aula na escola não entram. Só roda com o CRON_SECRET.
 */
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') || '';
  if (!secret || auth !== `Bearer ${secret}`) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (mailMissing().length) return NextResponse.json({ skipped: 'mail_not_configured', missing: mailMissing() });

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const users = await q(`SELECT id, email, name, unsub_token FROM users
    WHERE role = 'CLIENT' AND active AND reminders AND (plan_until IS NULL OR plan_until > now())
      AND (last_reminder IS DISTINCT FROM $1) ORDER BY id LIMIT 300`, [today]);
  let sent = 0, skipped = 0, failed = 0;
  for (const u of users) {
    const kids = await q(`SELECT * FROM kids WHERE user_id = $1 ORDER BY created_at`, [u.id]);
    const pending = kids.filter((k) => { const d = dayNum(k); return !isClassDay(k) && d <= 300 && !isDone(k.data, d); });
    await q(`UPDATE users SET last_reminder = $2 WHERE id = $1`, [u.id, today]);
    if (!pending.length) { skipped++; continue; }
    let token = u.unsub_token;
    if (!token) { token = crypto.randomBytes(24).toString('base64url'); await q(`UPDATE users SET unsub_token = $2 WHERE id = $1`, [u.id, token]); }
    const names = pending.map((k) => k.name);
    const who = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' e ' + names.at(-1);
    const theme = themeOf(dayNum(pending[0])).t;
    try {
      await sendMail(u.email, `⭐ Missão de hoje: ${who} ainda não praticou`, layout({
        title: 'Hora da missão de inglês!',
        paragraphs: [`Olá, ${u.name}!`, `${who} ainda não fez a missão de hoje no Lumen Star Kids. O tema do dia é "${theme}".`, 'São só 10 a 15 minutos juntos: conhecer as palavras, ouvir e tocar na figura certa. A Estrelinha está esperando!'],
        button: { label: 'Abrir o Lumen Star Kids', url: appUrl() },
        footer: `Você recebe este lembrete nos dias sem aula na escola. Para não receber mais, <a href="${appUrl()}/api/unsubscribe?u=${token}">clique aqui</a>.`,
      }));
      sent++;
    } catch (e) { failed++; console.error('reminder_failed', u.id, e.message); }
  }
  return NextResponse.json({ ok: true, today, checked: users.length, sent, skipped, failed });
}
