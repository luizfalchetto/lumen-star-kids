import { one } from './db.js';

export const AGES_OK = ['4-6', '7-9', '10-12'];
export const AVATARS = ['🐬', '🐢', '🐙', '🦄', '🐼', '🦊', '🐸', '🦁', '🐧', '🚀'];
export const MAX_KIDS = Number(process.env.MAX_KIDS || 4);

export const publicKid = (k) => ({ id: k.id, name: k.name, avatar: k.avatar, age: k.age, rate: k.rate, start: k.start, data: k.data, updatedAt: k.updated_at,
  classDays: String(k.class_days || '').split(',').filter((x) => /^[0-6]$/.test(x)).map(Number) });

export async function ownKid(user, id) {
  const k = await one(`SELECT * FROM kids WHERE id = $1 AND user_id = $2`, [String(id || ''), user.id]);
  if (!k) throw Object.assign(new Error('not_found'), { status: 404, userMessage: 'Perfil não encontrado.' });
  return k;
}

export function dayNum(k) {
  const [y, m, d] = k.start.split('-').map(Number);
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  now.setHours(0, 0, 0, 0);
  return Math.max(1, Math.min(300, Math.round((now - new Date(y, m - 1, d)) / 864e5) + 1));
}
