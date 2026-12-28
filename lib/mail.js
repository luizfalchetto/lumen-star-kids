import nodemailer from 'nodemailer';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Endereço público do app (para links nos e-mails). */
export function appUrl() {
  const u = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
  return u.replace(/\/$/, '');
}

export function mailMissing() {
  return ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter((k) => !process.env[k]);
}

let transport = null;
function getTransport() {
  if (transport) return transport;
  const port = Number(process.env.SMTP_PORT || 465);
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transport;
}

/** Monta o e-mail no visual da Escola Lumen. `paragraphs` são textos simples (escapados aqui). */
export function layout({ title, paragraphs = [], button, footer }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#0b1a3a">${esc(p)}</p>`).join('');
  const btn = button ? `<p style="margin:22px 0"><a href="${esc(button.url)}" style="background:#ff7a59;color:#fff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:12px;display:inline-block">${esc(button.label)}</a></p>` : '';
  const html = `<!doctype html><html><body style="margin:0;background:#eaf6ff;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eaf6ff;padding:24px 0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:18px;overflow:hidden">
<tr><td style="background:#0b1a3a;padding:18px 24px;color:#fff;font-weight:700;font-size:15px">⭐ Escola Lumen · Lumen Star Kids</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 16px;font-size:22px;color:#0b1a3a">${esc(title)}</h1>${body}${btn}
${footer ? `<p style="margin:18px 0 0;font-size:12px;color:#56617a">${footer}</p>` : ''}</td></tr>
<tr><td style="padding:14px 24px;background:#f4f8fc;font-size:11px;color:#56617a">Escola Lumen · desenvolvido por Stella Maris Technology</td></tr>
</table></td></tr></table></body></html>`;
  const footText = footer ? footer.replace(/<a href="([^"]+)">([^<]+)<\/a>/g, '$2: $1').replace(/<[^>]+>/g, '') : '';
  const text = [title, '', ...paragraphs, button ? `\n${button.label}: ${button.url}` : '', footText ? `\n${footText}` : ''].join('\n');
  return { html, text };
}

export async function sendMail(to, subject, { html, text }) {
  const missing = mailMissing();
  if (missing.length) throw Object.assign(new Error('mail_not_configured'), { status: 503, userMessage: `E-mail ainda não configurado no servidor (faltam: ${missing.join(', ')}).` });
  await getTransport().sendMail({ from: process.env.MAIL_FROM || `Escola Lumen <${process.env.SMTP_USER}>`, to, subject, html, text });
}
