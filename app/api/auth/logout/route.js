import { route, endSession, json } from '../../../../lib/auth.js';

export const POST = route(async () => endSession(json({ ok: true })));
