// Monta content/lessons.json (entregue só a famílias logadas por /api/lessons) a partir de content/p1..p5.json (30 temas × 5 fases = 150 lições).
// Uso: node scripts/build-lessons.js
import fs from 'node:fs';
import { BANK } from '../lib/bank.js';

const phases = [];
for (let p = 1; p <= 5; p++) {
  const arr = JSON.parse(fs.readFileSync(new URL(`../content/p${p}.json`, import.meta.url), 'utf8'));
  if (arr.length !== 30) throw new Error(`fase ${p}: ${arr.length} lições (esperado 30)`);
  phases.push(arr.map((L, i) => {
    const core = BANK[i].w;
    const bonus = L.b.filter(([en, , em]) => !core.some((c) => c.en === en || c.emoji === em));
    for (const q of L.q) if (!(q[3] >= 0 && q[3] < q[2].length)) throw new Error(`fase ${p} tema ${i + 1}: resposta inválida`);
    return {
      bonus: bonus.map(([en, pt, emoji]) => ({ en, pt, emoji })),
      phrases: L.p.map(([en, pt, emoji]) => ({ en, pt, emoji })),
      story: { title: L.t, lines: L.l.map(([en, pt, emoji]) => ({ en, pt, emoji })) },
      questions: L.q.map(([q_en, q_pt, opts, answer]) => ({ q_en, q_pt, options: opts.map(([emoji, en]) => ({ emoji, en })), answer })),
    };
  }));
}
fs.writeFileSync(new URL('../content/lessons.json', import.meta.url), JSON.stringify({ version: 1, phases }));
console.log('lessons.json: 150 lições');
