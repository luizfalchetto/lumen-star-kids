import { route, readJson, requireUser, json } from '../../../../lib/auth.js';
import { ownKid, dayNum } from '../../../../lib/kids.js';
import { themeOf, phaseOf } from '../../../../lib/bank.js';
import { limitIp } from '../../../../lib/security.js';
import { useQuota, claude, parseJson, AGES, SAFE, clean } from '../../../../lib/ai.js';

export const maxDuration = 60;

export const POST = route(async (req) => {
  const u = await requireUser();
  const b = await readJson(req);
  await limitIp('ai', 80, 3600, 'Muitos pedidos à Estrelinha. Espere um pouco e tente de novo.');
  const k = await ownKid(u, b.kidId);
  const d = Math.max(1, Math.min(dayNum(k), Number(b.day) || 1));
  const counted = await useQuota(u);
  const ph = phaseOf(d);
  const th = themeOf(d);
  const miss = Object.entries((k.data && k.data.missed) || {}).sort((a, c) => c[1] - a[1]).slice(0, 6).map((e) => clean(e[0], 30)).join(', ') || 'none';
  const lines = k.age === '4-6' ? 4 : k.age === '7-9' ? 5 : 6;
  const text = await claude({
    system: `You create English mini-lessons for kids. ${SAFE} Reply with ONLY valid JSON, no markdown.`,
    messages: [{
      role: 'user',
      content: `Child: ${AGES[k.age]}. Day ${d} of a 10-month (300-day) course. Phase ${ph.n}: ${ph.en}. Theme: ${th.t}. Core words: ${th.w.map((w) => w.en).join(', ')}. Words this child often misses (reuse them): ${miss}.
JSON: {"bonus":[{"en":"","pt":"","emoji":"ONE emoji that clearly shows the word"}] (2 new concrete words on the theme, not in the core list),
"phrases":[{"en":"","pt":"","emoji":"1-2 emoji"}] (${ph.n === 1 ? '3 tiny chunks of 2-3 words' : '4 short sentences'} using the core words),
"story":{"title":"","lines":[{"en":"","pt":"","emoji":"1-3 emoji"}]} (${lines} lines, ${ph.n === 1 ? '3-6 words each' : '5-10 words each'}, using core words, cute animal or kid characters with simple names, happy ending),
"questions":[{"q_en":"","q_pt":"","options":[{"emoji":"","en":""}],"answer":0}] (2 questions about the story answerable by picture, 3 options each, vary the answer index)}`,
    }],
    maxTokens: 1500,
  });
  const c = parseJson(text);
  await counted();
  return json({ day: d, extras: c });
});
