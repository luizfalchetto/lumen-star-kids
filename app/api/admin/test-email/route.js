import { route, json } from '../../../../lib/auth.js';
import { requireAdmin } from '../../../../lib/admin.js';
import { sendMail, layout, appUrl, mailMissing } from '../../../../lib/mail.js';
import { rateLimit } from '../../../../lib/security.js';

export const GET = route(async () => {
  await requireAdmin();
  return json({ missing: mailMissing(), cron: !!process.env.CRON_SECRET, appUrl: appUrl() });
});

export const POST = route(async () => {
  const admin = await requireAdmin();
  await rateLimit(`test_email:${admin.id}`, 5, 3600);
  await sendMail(admin.email, 'Teste de e-mail · Lumen Star Kids', layout({
    title: 'O envio de e-mails está funcionando!',
    paragraphs: ['Este é um e-mail de teste do painel do Lumen Star Kids.', 'Os lembretes diários e o "Esqueci minha senha" vão usar esta mesma configuração.'],
    button: { label: 'Abrir o painel', url: `${appUrl()}/admin` },
  }));
  return json({ ok: true, to: admin.email });
});
