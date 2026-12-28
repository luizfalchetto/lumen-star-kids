import { route, requireUser, json } from '../../../lib/auth.js';
import lessons from '../../../content/lessons.json';

// O conteúdo das 300 aulas só vai para famílias com acesso ativo (nada de download livre por robôs).
export const GET = route(async () => {
  await requireUser();
  const r = json(lessons);
  r.headers.set('Cache-Control', 'private, no-store');
  return r;
});
