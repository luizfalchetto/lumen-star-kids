import { route, readJson, requireUser, json } from '../../../../lib/auth.js';
import { ownKid, dayNum } from '../../../../lib/kids.js';
import { limitIp } from '../../../../lib/security.js';
import { useQuota, claude, parseJson, AGES, clean, redactPersonal } from '../../../../lib/ai.js';

export const maxDuration = 60;

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = await readJson(req);
  await limitIp('ai', 80, 3600, 'Muitos pedidos à Estrelinha. Espere um pouco e tente de novo.');
  const k = await ownKid(u, b.kidId);
  const counted = await useQuota(u);
  const data = k.data || {};
  const days = data.days || {};
  const done = Object.values(days).filter((x) => x && x.stars && x.stars.learn && x.stars.listen).length;
  const recent = Object.fromEntries(Object.entries(days).slice(-7).map(([d, x]) => [d, (x && x.stars) || {}]));
  const missed = Object.keys(data.missed || {}).slice(0, 10).map((w) => clean(w, 30)).join(', ') || 'none';
  const text = await claude({
    system: "You are a children's English teacher writing a short, warm note to a Brazilian parent, in Portuguese. Reply with ONLY valid JSON.",
    messages: [{
      role: 'user',
      content: `Child: ${AGES[k.age]}. Day ${dayNum(k)} of a 10-month (300-day) course. Days completed: ${done}. Stars per activity on recent days: ${JSON.stringify(recent)}. Words often missed: ${missed}. Words seen: ${Object.keys(data.learned || {}).length}.
JSON: {"resumo":"2-3 frases encorajadoras e honestas","reforcar":["2-3 itens"],"em_casa":["3 brincadeiras rápidas para os pais fazerem em casa com as palavras"]}`,
    }],
    maxTokens: 700,
  });
  await counted();
  // Relatório para os pais: sem links, e-mails, telefones ou HTML vindos da IA.
  const report = JSON.parse(JSON.stringify(parseJson(text), (_, v) => (typeof v === 'string' ? redactPersonal(v).replace(/<[^>]*>/g, '').slice(0, 1500) : v)));
  return json({ report });
});
