// Regras de progresso compartilhadas pelo servidor (lembretes e certificados).
import { dayNum } from './kids.js';

export const isDone = (data, d) => { const x = ((data && data.days) || {})[d]; return !!(x && x.stars && x.stars.learn && x.stars.listen); };
export const daysDoneIn = (data, from, to) => Object.keys((data && data.days) || {}).filter((d) => +d >= from && +d <= to && isDone(data, d)).length;
export const totalStars = (data) => Object.values((data && data.days) || {}).reduce((a, x) => a + Object.values((x && x.stars) || {}).reduce((s, v) => s + (+v || 0), 0), 0);
export const wordsLearned = (data) => Object.keys((data && data.learned) || {}).length;

/** Dia da semana em São Paulo (0 = domingo). */
export const weekdaySP = (date = new Date()) => ({ Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[date.toLocaleDateString('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short' })]);
export const classDaysOf = (k) => String(k.class_days || '').split(',').filter((x) => /^[0-6]$/.test(x)).map(Number);
export const isClassDay = (k, date = new Date()) => classDaysOf(k).includes(weekdaySP(date));

/** Certificados disponíveis: cada constelação (mês) cujo período já terminou e com pelo menos 1 dia feito; formatura ao chegar no dia 300. */
export function certificatesFor(k) {
  const t = dayNum(k), out = [];
  for (let m = 1; m <= 10; m++) {
    const from = (m - 1) * 30 + 1, to = m * 30;
    if (t >= to) { const n = daysDoneIn(k.data, from, to); if (n > 0) out.push({ kind: 'month', month: m, daysDone: n }); }
  }
  if (t >= 300) out.push({ kind: 'final', month: 10, daysDone: daysDoneIn(k.data, 1, 300) });
  return out;
}
