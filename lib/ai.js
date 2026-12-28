import crypto from 'node:crypto';
import { q } from './db.js';

const MODEL = process.env.AI_MODEL || 'claude-haiku-5-5';
const DAILY = Number(process.env.AI_DAILY_LIMIT || 40);

export const AGES = {
  '4-6': '4 to 6 years old, cannot read yet (rely on pictures and audio)',
  '7-9': '7 to 9 years old, early reader',
  '10-12': '10 to 12 years old, reads well',
};
export const SAFE =
  'Audience: a Brazilian child. Everything must be wholesome, cheerful and age-appropriate: no scary, violent, sad or romantic content, no brands or copyrighted characters, and never ask about personal information (full name, school, address, photos, contacts).';

/** Checks the account's daily AI limit (São Paulo calendar day) and returns a function that counts one successful call. */
export async function useQuota(user) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const count = user.ai_day === today ? user.ai_count : 0;
  if (count >= DAILY) {
    throw Object.assign(new Error('ai_limit'), { status: 429, userMessage: 'A Estrelinha já trabalhou muito hoje! Volte amanhã para mais historinhas e conversas.' });
  }
  return () => q(`UPDATE users SET ai_day = $2, ai_count = CASE WHEN ai_day = $2 THEN ai_count + 1 ELSE 1 END WHERE id = $1`, [user.id, today]);
}

export async function claude({ system, messages, maxTokens = 900 }) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw Object.assign(new Error('ai_not_configured'), { status: 503, userMessage: 'A IA ainda não foi configurada no servidor.' });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45e3);
  try {
    const r = await fetch((process.env.AI_BASE_URL || 'https://api.anthropic.com') + '/v1/messages', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages }),
    });
    if (!r.ok) {
      const t = await r.text();
      console.error('anthropic_error', r.status, t.slice(0, 500));
      throw Object.assign(new Error('ai_failed'), { status: 502, userMessage: 'Não consegui falar com a Estrelinha agora. Tente de novo.' });
    }
    const j = await r.json();
    return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  } finally {
    clearTimeout(timer);
  }
}

export function parseJson(text) {
  const t = String(text).trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw Object.assign(new Error('ai_bad_json'), { status: 502, userMessage: 'A resposta veio incompleta. Tente de novo.' });
  return JSON.parse(t.slice(a, b + 1));
}


/** Keeps only short plain-text strings from client-supplied lists before they reach a prompt. */
export const clean = (s, n = 60) => String(s ?? '').replace(/[\u0000-\u001f<>{}]/g, ' ').slice(0, n).trim();


/* ---------- Proteções da Estrelinha ---------- */

// Respostas da Estrelinha são assinadas: o histórico que volta do navegador não pode ser forjado
// (quem tentar inventar "falas da Estrelinha" para manipular a IA tem essas falas descartadas).
const chatKey = () => crypto.createHash('sha256').update('lsk-chat:' + (process.env.CHAT_SIGN_SECRET || process.env.ANTHROPIC_API_KEY || '')).digest();
export const signReply = (kidId, text) => crypto.createHmac('sha256', chatKey()).update(String(kidId) + '\n' + text).digest('base64url');
export function validReply(kidId, text, sig) {
  if (typeof sig !== 'string' || typeof text !== 'string') return false;
  const a = Buffer.from(signReply(kidId, text)), b = Buffer.from(sig);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Dados pessoais que a criança digitar não saem do servidor (nem chegam à IA).
export const redactPersonal = (s) => String(s ?? '')
  .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[link]')
  .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[e-mail]')
  .replace(/(?:\+?\d[\s().-]*){8,}/g, '[número]')
  .replace(/@\w{3,}/g, '[perfil]');

// Palavras que nunca devem aparecer numa resposta para criança (inglês e português).
const BAD = /(?<!\p{L})(kill|kills|killed|killing|blood|bloody|gun|guns|weapon|weapons|bomb|sex|sexy|drug|drugs|beer|wine|vodka|alcohol|cigarette|smoke|suicide|dead|death|knife|naked|nude|kiss|kissing|boyfriend|girlfriend|hate|stupid|idiot|dumb|shut up|matar|mata|morte|morrer|morto|sangue|arma|armas|bomba|faca|sexo|droga|drogas|cerveja|vinho|cigarro|suicídio|pelado|pelada|nu|nua|beijo|namorado|namorada|ódio|odeio|idiota|burro|burra|cala a boca|segredo|não conte)(?!\p{L})/iu;

/** Limpa a resposta da IA antes de chegar à criança; null = resposta bloqueada. */
export function safeReply(t) {
  const s = redactPersonal(String(t ?? '')).replace(/<[^>]*>/g, '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 1200);
  if (!s || BAD.test(s)) return null;
  return s;
}
export const FALLBACK_REPLY = "Let's talk about today's words! ⭐ Which one do you like?\n---\nVamos falar das palavras de hoje! ⭐ Qual você mais gosta?";
