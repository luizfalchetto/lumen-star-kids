// Período de acesso das famílias (datas no horário de Brasília, UTC-3, sem horário de verão).
export const NOTICE_DAYS = [60, 45, 30];

export const ymdSP = (d = new Date()) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const isYmd = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T12:00:00Z'));
export const startOfDay = (ymd) => new Date(`${ymd}T00:00:00-03:00`);
export const endOfDay = (ymd) => new Date(`${ymd}T23:59:59-03:00`);
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
export const addYmd = (ymd, days) => new Date(Date.parse(ymd + 'T12:00:00Z') + days * 864e5).toISOString().slice(0, 10);
export const fmtBR = (d) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/** Valida e converte o período informado pela administração. */
export function parsePeriod(from, until) {
  const bad = (m) => { throw Object.assign(new Error('bad_period'), { status: 400, userMessage: m }); };
  if (!isYmd(from)) bad('Informe a data de início do acesso.');
  if (!isYmd(until)) bad('Informe a data de término do acesso.');
  if (until < from) bad('A data de término precisa ser depois da data de início.');
  if (dayDiff(from, until) > 3700) bad('O período máximo é de 10 anos.');
  return { planFrom: startOfDay(from), planUntil: endOfDay(until) };
}

/** Nova data de término somando dias ao término atual (ou a hoje, se já venceu). */
export function extendUntil(currentUntil, days) {
  const today = ymdSP();
  const base = currentUntil && ymdSP(currentUntil) >= today ? ymdSP(currentUntil) : today;
  return endOfDay(addYmd(base, days));
}

/** Situação do acesso: not_started, active ou expired; daysLeft = dias de calendário até o último dia. */
export function planState(u, now = new Date()) {
  if (u.plan_from && new Date(u.plan_from) > now) return { status: 'not_started', daysLeft: null };
  if (u.plan_until && new Date(u.plan_until) < now) return { status: 'expired', daysLeft: 0 };
  if (!u.plan_until) return { status: 'active', daysLeft: null };
  return { status: 'active', daysLeft: dayDiff(ymdSP(now), ymdSP(u.plan_until)) };
}

/** Qual aviso (60, 45 ou 30) cabe agora, ou null. */
export function noticeDue(daysLeft) {
  if (daysLeft == null || daysLeft < 0) return null;
  return [...NOTICE_DAYS].sort((a, b) => a - b).find((n) => daysLeft <= n) ?? null;
}
