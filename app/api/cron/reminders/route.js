import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { q } from '../../../../lib/db.js';
import { dayNum } from '../../../../lib/kids.js';
import { isDone, isClassDay } from '../../../../lib/progress.js';
import { sendMail, layout, appUrl, mailMissing } from '../../../../lib/mail.js';
import { themeOf } from '../../../../lib/bank.js';
import { planState, noticeDue, fmtBR } from '../../../../lib/plan.js';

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
    WHERE role = 'CLIENT' AND active AND reminders AND (plan_until IS NULL OR plan_until > now()) AND (plan_from IS NULL OR plan_from <= now())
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
  const expiry = await sendExpiryNotices();
  return NextResponse.json({ ok: true, today, checked: users.length, sent, skipped, failed, expiry });
}

/**
 * Avisos de fim de acesso: um e-mail quando faltam 60, 45 e 30 dias (cada um uma vez só).
 * Vai para todas as famílias ativas, mesmo com o lembrete diário desligado, porque é sobre a assinatura.
 * Quando a administração renova ou amplia o período, expiry_notice volta a NULL e os avisos recomeçam.
 */
async function sendExpiryNotices() {
  const rows = await q(`SELECT id, email, name, plan_from, plan_until, expiry_notice FROM users
    WHERE role = 'CLIENT' AND active AND plan_until IS NOT NULL AND plan_until > now() AND plan_until <= now() + interval '61 days'
      AND (plan_from IS NULL OR plan_from <= now())`);
  const support = process.env.SUPPORT_CONTACT || '';
  let sent = 0, failed = 0;
  for (const u of rows) {
    const { daysLeft } = planState(u);
    const due = noticeDue(daysLeft);
    if (!due || (u.expiry_notice != null && u.expiry_notice <= due)) continue;
    try {
      await sendMail(u.email, `Seu acesso ao Lumen Star Kids termina em ${daysLeft} dias`, layout({
        title: `Faltam ${daysLeft} dias para o fim do acesso`,
        paragraphs: [`Olá, ${u.name}!`, `O acesso da sua família ao Lumen Star Kids vai até ${fmtBR(u.plan_until)}.`,
          'Para as crianças continuarem a jornada pelas constelações sem interrupção, fale com a Escola Lumen e renove a assinatura.' + (support ? ` Contato: ${support}.` : ''),
          'O progresso das crianças fica guardado mesmo depois do vencimento.'],
        button: { label: 'Abrir o Lumen Star Kids', url: appUrl() },
      }));
      await q(`UPDATE users SET expiry_notice = $2 WHERE id = $1`, [u.id, due]);
      sent++;
    } catch (e) { failed++; console.error('expiry_notice_failed', u.id, e.message); }
  }
  // Acesso encerrado (venceu nos últimos 7 dias e ainda não foi avisado): expiry_notice = 0.
  const ended = await q(`SELECT id, email, name, plan_until FROM users
    WHERE role = 'CLIENT' AND active AND plan_until IS NOT NULL AND plan_until <= now() AND plan_until > now() - interval '7 days'
      AND (expiry_notice IS NULL OR expiry_notice <> 0)`);
  let endedSent = 0;
  for (const u of ended) {
    try {
      await sendMail(u.email, 'O acesso ao Lumen Star Kids foi encerrado', layout({
        title: 'O acesso da sua família terminou',
        paragraphs: [`Olá, ${u.name}!`, `O período de acesso ao Lumen Star Kids terminou em ${fmtBR(u.plan_until)} e o app foi bloqueado.`,
          'O progresso das crianças continua guardado e volta assim que a assinatura for renovada com a Escola Lumen.' + (support ? ` Contato: ${support}.` : '')],
      }));
      await q(`UPDATE users SET expiry_notice = 0 WHERE id = $1`, [u.id]);
      endedSent++;
    } catch (e) { failed++; console.error('ended_notice_failed', u.id, e.message); }
  }
  return { checked: rows.length, sent, ended: endedSent, failed };
}
