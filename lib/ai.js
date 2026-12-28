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
