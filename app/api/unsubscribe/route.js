import { q } from '../../../lib/db.js';

const page = (msg) => new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lembretes · Lumen Star Kids</title></head>
<body style="font-family:Arial,sans-serif;background:#eaf6ff;color:#0b1a3a;display:grid;place-items:center;min-height:90vh;margin:0"><div style="background:#fff;border-radius:18px;padding:28px;max-width:420px;text-align:center"><p style="font-size:40px;margin:0">⭐</p><h1 style="font-size:22px">${msg}</h1><p><a href="/" style="color:#0b1a3a">Voltar ao app</a></p></div></body></html>`,
  { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

export async function GET(req) {
  const token = new URL(req.url).searchParams.get('u') || '';
  if (token.length < 20) return page('Link inválido.');
  const r = await q(`UPDATE users SET reminders = FALSE WHERE unsub_token = $1 RETURNING id`, [token]);
  return page(r.length ? 'Pronto! Você não vai mais receber os lembretes diários. Dá para ativar de novo na Área dos pais.' : 'Link inválido.');
}
