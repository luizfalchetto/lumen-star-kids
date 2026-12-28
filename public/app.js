// Lumen Star Kids — Escola Lumen · desenvolvido por Stella Maris Technology
{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/></svg>';
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="13" rx="4" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
const PLAY = '▶';
const AVATARS = ['🐬', '🐢', '🐙', '🦄', '🐼', '🦊', '🐸', '🦁', '🐧', '🚀'];
const CHEERS = ['Great job!', 'Awesome!', 'Super!', 'Well done!', 'Yay!', 'Fantastic!'];
const REASONS = {
  replaced: 'Sua conta foi aberta em outro aparelho. Por segurança, ela só pode ficar aberta em um aparelho por vez.',
  admin_logout: 'Sua sessão foi encerrada pela Escola Lumen. Entre de novo.',
  password_reset: 'Sua senha foi redefinida. Entre com a nova senha que você recebeu.',
  blocked: 'Esta conta está bloqueada. Fale com a Escola Lumen.',
  expired: 'Sua sessão expirou. Entre de novo.',
  logout: '',
};

let BANK = [], PHASES = [], LESSONS = null;
let ME = null, KIDS = [], current = null, screen = 'home', sel = null, G = null, parentsOK = false, support = '';
let listening = false, recog = null, micCb = null, micText = '';
const saveTimers = {};

/* ---------- API ---------- */
async function api(path, opts = {}) {
  const r = await fetch(path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'content-type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  let j = {};
  try { j = await r.json(); } catch {}
  if (!r.ok) {
    const code = j.error?.code || 'error';
    if (!opts.noAuthRedirect && (r.status === 401 || code === 'blocked')) { sessionLost(code); throw Object.assign(new Error(code), { quiet: true }); }
    if (r.status === 402) { if (code === 'plan_not_started') { ME && (ME.planNotStarted = true); showNotStarted(); } else { ME && (ME.planExpired = true); showExpired(); } throw Object.assign(new Error(code), { quiet: true }); }
    throw Object.assign(new Error(code), { userMessage: j.error?.message || 'Algo deu errado. Tente de novo.' });
  }
  return j;
}
const msgOf = (e) => e.userMessage || 'Sem conexão. Verifique a internet e tente de novo.';

/* ---------- estado ---------- */
const kid = () => KIDS.find((k) => k.id === current) || null;
const ymd = (d) => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
function dayNum(k) {
  k = k || kid(); if (!k) return 1;
  const [y, m, d] = k.start.split('-').map(Number);
  const [ty, tm, td] = ymd(new Date()).split('-').map(Number);
  return Math.max(1, Math.min(300, Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(y, m - 1, d)) / 864e5) + 1));
}
const phaseOf = (d) => PHASES.find((x) => d >= x.from && d <= x.to);
const themeOf = (d) => BANK[(d - 1) % 30];
const Dd = (d) => { const k = kid(); k.days = k.days || {}; return (k.days[d] = k.days[d] || { stars: {} }); };
const isDone = (k, d) => { const x = (k.days || {})[d]; return !!(x && x.stars && x.stars.learn && x.stars.listen); };
const totalStars = (k) => Object.values(k.days || {}).reduce((a, x) => a + Object.values((x && x.stars) || {}).reduce((s, v) => s + v, 0), 0);
const fromServer = (k) => ({ id: k.id, name: k.name, avatar: k.avatar, age: k.age, rate: k.rate, start: k.start, classDays: k.classDays || [], days: (k.data && k.data.days) || {}, missed: (k.data && k.data.missed) || {}, learned: (k.data && k.data.learned) || {} });

function save(k) {
  k = k || kid(); if (!k) return;
  try { localStorage.setItem('esk_kid_' + k.id, JSON.stringify({ days: k.days, missed: k.missed, learned: k.learned, at: Date.now() })); } catch {}
  clearTimeout(saveTimers[k.id]);
  saveTimers[k.id] = setTimeout(() => {
    for (const x of Object.values(k.days || {})) if (x && x.chat && x.chat.length > 24) x.chat = x.chat.slice(-24);
    api('/api/kids/' + encodeURIComponent(k.id), { method: 'PUT', body: { data: { days: k.days, missed: k.missed, learned: k.learned }, rate: k.rate, age: k.age } })
      .then(() => { try { localStorage.removeItem('esk_kid_' + k.id); } catch {} })
      .catch(() => {});
  }, 1200);
}
function flushSaves() { for (const k of KIDS) if (saveTimers[k.id]) { clearTimeout(saveTimers[k.id]); saveTimers[k.id] = null; save(k); } }

function words(d) { const L = lessonFor(d), b = (L && L.bonus) || []; return themeOf(d).w.concat(b.filter((w) => w && w.en && w.emoji).slice(0, 2)); }
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s) => String(s).toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const later = (fn, ms) => { const g = G, s = screen; setTimeout(() => { if (G === g && screen === s) fn(); }, ms); };

/* ---------- som ---------- */
function toast(m) { let t = $('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.style.cssText = 'position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#0b1a3a;color:#fff;padding:14px 20px;border-radius:16px;font:700 16px Nunito,sans-serif;z-index:90;max-width:92vw;box-shadow:0 6px 24px #0005'; document.body.appendChild(t); } t.textContent = m; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = 'none'), 5000); }
let AC = null;
function voices() { try { return speechSynthesis.getVoices().filter((v) => /^en[-_]/i.test(v.lang)); } catch { return []; } }
let soundWarned = false;
function soundWarn(m) { if (soundWarned) return; soundWarned = true; toast(m); setTimeout(() => (soundWarned = false), 15000); }
function speak(text, rate) {
  rate = rate || (kid() && kid().rate) || 0.8;
  if (listening) return;
  if (!('speechSynthesis' in window)) { soundWarn('Este navegador não tem voz. Use o Chrome, o Edge ou o Safari atualizado.'); return; }
  const ss = speechSynthesis, parts = Array.isArray(text) ? text.map((x) => x.text) : [text];
  const vs = voices(), v = vs.find((x) => /en-US/i.test(x.lang) && /female|samantha|google us/i.test(x.name)) || vs.find((x) => /en-US/i.test(x.lang)) || vs[0];
  if (ss.speaking || ss.pending) ss.cancel();
  let started = false;
  parts.forEach((p) => {
    const u = new SpeechSynthesisUtterance(String(p)); u.lang = 'en-US'; if (v) u.voice = v; u.rate = rate; u.pitch = 1.1;
    u.onstart = () => { started = true; };
    u.onerror = (ev) => { if (!/interrupted|canceled/.test(ev.error || '')) soundWarn('O navegador não deixou tocar a voz (' + (ev.error || 'erro') + '). Toque em “Testar som”.'); };
    ss.speak(u);
  });
  if (ss.paused) ss.resume();
  setTimeout(() => { if (!started && !ss.speaking) soundWarn('Não consegui tocar a voz. Confira o volume e se o celular não está no silencioso, e toque em “Testar som”.'); }, 2500);
}
if ('speechSynthesis' in window) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); } catch {} }
function chime(ok) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const t = AC.currentTime; (ok ? [660, 880, 1320] : [300, 220]).forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + i * 0.09); g.gain.exponentialRampToValueAtTime(0.18, t + i * 0.09 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.25); o.connect(g).connect(AC.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.3); }); } catch {} }
function confetti() { const c = $('confetti'); for (let i = 0; i < 26; i++) { const e = document.createElement('i'); e.textContent = ['⭐', '🌟', '✨', '🎉'][i % 4]; e.style.left = Math.random() * 100 + 'vw'; e.style.animationDelay = Math.random() * 0.5 + 's'; c.appendChild(e); setTimeout(() => e.remove(), 2300); } }

/* ---------- microfone (reconhecimento de voz do navegador) ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const hasMic = !!SR;
function micStart(btn, cb) {
  if (!hasMic) { toast('Este navegador não reconhece voz. Use o Chrome (Android ou computador), o Edge ou o Safari atualizado.'); return; }
  if (listening && recog) { recog.stop(); return; }
  try { speechSynthesis.cancel(); } catch {}
  micCb = cb; micText = '';
  recog = new SR(); recog.lang = 'en-US'; recog.interimResults = false; recog.maxAlternatives = 1; recog.continuous = false;
  recog.onresult = (e) => { micText = Array.from(e.results).map((r) => r[0].transcript).join(' ').trim(); };
  recog.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('O microfone foi bloqueado. Um adulto pode liberar nas permissões do navegador.');
    else if (e.error === 'no-speech') toast('Não ouvi nada. Fale mais pertinho do microfone!');
    else if (e.error === 'network') toast('O reconhecimento de voz precisa de internet.');
  };
  recog.onend = () => { listening = false; btn.classList.remove('on'); const f = micCb; micCb = null; if (f && micText) f(micText); };
  try { recog.start(); listening = true; btn.classList.add('on'); } catch { listening = false; toast('Não consegui abrir o microfone. Tente de novo.'); }
}

/* ---------- conta ---------- */
function showLogin(reason) {
  ME = null; KIDS = []; current = null; renderHero();
  $('app').innerHTML = `<div class="card auth"><h2>Entrar</h2>
  ${reason ? `<div class="banner" role="alert">${esc(reason)}</div>` : '<p class="pt">Use o e-mail e a senha que você recebeu da Escola Lumen.</p>'}
  <form id="loginForm"><label class="lb" for="le">E-mail</label><input type="email" id="le" autocomplete="username" required>
  <label class="lb" for="lp">Senha</label><input type="password" id="lp" autocomplete="current-password" required>
  <div class="err" id="lerr" role="alert"></div><button class="btn" type="submit" style="width:100%">Entrar</button></form>
  <p style="margin-top:12px"><button class="linkbtn" data-act="forgot">Esqueci minha senha</button></p>
  <p class="pt" style="font-size:14px;margin-top:14px">Uma conta pode ficar aberta em um aparelho por vez. Ao entrar aqui, ela sai dos outros aparelhos.</p></div>`;
  $('loginForm').onsubmit = async (e) => {
    e.preventDefault(); const b = e.submitter || $('loginForm').querySelector('button'); b.disabled = true; $('lerr').textContent = '';
    try { const j = await api('/api/auth/login', { method: 'POST', body: { email: $('le').value, password: $('lp').value }, noAuthRedirect: true }); await afterLogin(j); }
    catch (er) { if (!er.quiet) $('lerr').textContent = msgOf(er); b.disabled = false; }
  };
}
function showChangePwd(first) {
  $('app').innerHTML = `<div class="card auth"><h2>${first ? 'Crie sua senha' : 'Trocar senha'}</h2>
  <p class="pt">${first ? 'Primeiro acesso: troque a senha provisória por uma só sua.' : ''} Use 8 caracteres ou mais, com letras e números.</p>
  <form id="pwForm"><label class="lb" for="pc0">Senha atual${first ? ' (a provisória)' : ''}</label><input type="password" id="pc0" autocomplete="current-password" required>
  <label class="lb" for="pc1">Nova senha</label><input type="password" id="pc1" autocomplete="new-password" required minlength="8">
  <label class="lb" for="pc2">Repita a nova senha</label><input type="password" id="pc2" autocomplete="new-password" required minlength="8">
  <div class="err" id="perr" role="alert"></div><button class="btn" type="submit" style="width:100%">Salvar senha</button></form>
  ${first ? '' : '<p style="margin-top:12px"><button class="btn ghost small" data-go="parents">Voltar</button></p>'}</div>`;
  $('pwForm').onsubmit = async (e) => {
    e.preventDefault(); if ($('pc1').value !== $('pc2').value) { $('perr').textContent = 'As senhas novas não são iguais.'; return; }
    try { await api('/api/auth/password', { method: 'POST', body: { current: $('pc0').value, password: $('pc1').value } }); ME.user.mustChangePwd = false; toast('Senha salva!'); await loadKids(); }
    catch (er) { if (!er.quiet) $('perr').textContent = msgOf(er); }
  };
}
function stopAll() { try { speechSynthesis.cancel(); } catch {} try { window.__rec && window.__rec.abort(); } catch {} }
function showExpired() {
  renderHero();
  $('app').innerHTML = `<div class="card auth center"><div class="big-emoji">⏳</div><h2>O acesso da sua família terminou</h2>
  <p class="pt">${ME && ME.user && ME.user.planUntil ? 'O período foi até ' + esc(fmtD(ME.user.planUntil)) + '. ' : ''}O progresso das crianças continua guardado e volta assim que a assinatura for renovada. Para renovar, fale com a Escola Lumen${support ? ': <b>' + esc(support) + '</b>' : '.'}</p>
  <button class="btn ghost" data-act="logout">Sair da conta</button></div>`;
}
const fmtD = (d) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
function showNotStarted() {
  renderHero();
  const f = ME && ME.user && ME.user.planFrom;
  $('app').innerHTML = `<div class="card auth center"><div class="big-emoji">🗓️</div><h2>Seu acesso ainda não começou</h2>
  <p class="pt">O acesso da sua família ao Lumen Star Kids começa em <b>${f ? esc(fmtD(f)) : 'breve'}</b>. Até lá!</p>
  <button class="btn ghost" data-act="logout">Sair da conta</button></div>`;
}
/** Aviso de fim do acesso quando faltam 60 dias ou menos. */
function planBanner() {
  if (!ME || ME.daysLeft == null || ME.daysLeft > 60) return '';
  const d = ME.daysLeft, until = ME.user && ME.user.planUntil ? fmtD(ME.user.planUntil) : '';
  const txt = d === 0 ? 'O acesso da sua família termina hoje.' : `Faltam ${d} dia${d > 1 ? 's' : ''} para terminar o acesso da sua família${until ? ` (até ${until})` : ''}.`;
  return `<div class="card" role="status" style="border-color:${d <= 30 ? 'var(--coral)' : 'var(--gold)'}"><b>⏳ ${esc(txt)}</b> <span class="pt">Para continuar a jornada pelas constelações, fale com a Escola Lumen${support ? ': <b>' + esc(support) + '</b>' : ''} e renove a assinatura.</span></div>`;
}
function sessionLost(code) {
  if (code === 'no_session' && !ME) return showLogin('');
  flushSaves();
  showLogin(REASONS[code] ?? 'Sua sessão terminou. Entre de novo.');
}
async function afterLogin(j) {
  ME = j; support = j.support || support;
  if (j.planNotStarted) return showNotStarted();
  if (j.planExpired) return showExpired();
  if (j.user.mustChangePwd) return showChangePwd(true);
  await loadKids();
}
async function loadKids() {
  if (!LESSONS) LESSONS = await api('/api/lessons');
  const j = await api('/api/kids');
  KIDS = j.kids.map((k) => {
    const x = fromServer(k);
    try { const l = JSON.parse(localStorage.getItem('esk_kid_' + k.id) || 'null'); if (l && l.at > new Date(k.updatedAt).getTime()) { Object.assign(x, { days: l.days, missed: l.missed, learned: l.learned }); setTimeout(() => save(x), 0); } } catch {}
    return x;
  });
  try { current = localStorage.getItem('esk_current'); } catch {}
  if (!kid()) current = null;
  sel = null; screen = current ? 'home' : 'profiles'; render();
}
async function checkSession() {
  if (!ME) return;
  try {
    const j = await api('/api/me'); support = j.support || support; ME.daysLeft = j.daysLeft; ME.user = j.user;
    // Acesso encerrado ou ainda não iniciado: interrompe na hora, mesmo com o app aberto.
    if (j.planExpired && !ME.planExpired) { ME.planExpired = true; stopAll(); showExpired(); }
    else if (j.planNotStarted && !ME.planNotStarted) { ME.planNotStarted = true; stopAll(); showNotStarted(); }
  } catch {}
}
setInterval(checkSession, 30e3);
window.addEventListener('online', checkSession);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkSession(); else flushSaves(); });
window.addEventListener('pagehide', flushSaves);

/* ---------- topo ---------- */
function renderHero() {
  const k = ME && !ME.planExpired ? kid() : null;
  $('who').classList.toggle('hidden', !k);
  $('parentsBtn').classList.toggle('hidden', !ME || ME.planExpired || (ME.user && ME.user.mustChangePwd));
  if (!k) { $('hello').innerHTML = 'Hello!<small>Eu sou a Estrelinha. Vamos aprender inglês?</small>'; $('sky').innerHTML = ''; $('count').innerHTML = ''; return; }
  $('who').textContent = k.avatar + ' ' + k.name;
  const t = dayNum(); if (sel == null || sel > t) sel = t;
  $('hello').innerHTML = `Hi, ${esc(k.name)}!<small>Dia ${sel} de 300 · Mês ${Math.floor((sel - 1) / 30) + 1} de 10 · ${esc(phaseOf(sel).pt)} · Tema: ${esc(themeOf(sel).t)}</small>`;
  const c0 = Math.floor((sel - 1) / 30) * 30 + 1; let h = ''; for (let i = c0; i < c0 + 30; i++) h += `<button class="st${isDone(k, i) ? ' done' : ''}${i === t ? ' today' : ''}" data-day="${i}" ${i > t ? 'disabled' : ''} aria-label="Dia ${i}${isDone(k, i) ? ' feito' : ''}">${STAR}</button>`;
  $('sky').innerHTML = h;
  const n = Object.keys(k.days || {}).filter((d) => isDone(k, d)).length;
  const nc = Math.floor((t - 1) / 30) + 1, cc = Math.floor((sel - 1) / 30) + 1;
  $('count').innerHTML = `${nc > 1 ? `<span class="row" style="gap:6px"><button class="chip" data-cons="-1" ${cc <= 1 ? 'disabled' : ''} aria-label="Constelação anterior">◀</button><button class="chip" data-cons="1" ${cc >= nc ? 'disabled' : ''} aria-label="Próxima constelação">▶</button></span>` : ''}<span><b>${Math.min(10, Math.floor((t - 1) / 30) + (t >= 300 && isDone(k, 300) ? 1 : 0))}</b> de 10 constelações</span><span><b>${totalStars(k)}</b> estrelas</span><span><b>${n}</b> dias feitos</span><span><b>${Object.keys(k.learned || {}).length}</b> palavras</span>`;
}

/* ---------- telas ---------- */
const app = () => $('app');
function go(s) { screen = s; G = null; if (listening && recog) recog.stop(); render(); window.scrollTo({ top: s === 'home' ? 0 : $('app').offsetTop - 10, behavior: 'smooth' }); }
function render() {
  renderHero();
  if (!ME) return showLogin('');
  if (ME.planNotStarted) return showNotStarted();
  if (ME.planExpired) return showExpired();
  if (!kid() && !['parents', 'newprof', 'password'].includes(screen)) screen = 'profiles';
  ({ profiles: rProfiles, home: rHome, learn: rLearn, listen: rListen, spell: rSpell, speak: rSpeak, story: rStory, chat: rChat, parents: rParents, newprof: rNewProf, password: () => showChangePwd(false) })[screen]();
}
function rProfiles() {
  app().innerHTML = planBanner() + `<div class="card"><h2>Quem vai brincar?</h2><div class="prof" style="margin-top:16px">${KIDS.map((p) => `<button class="tile" data-prof="${esc(p.id)}" style="flex-direction:column;justify-content:center"><span style="font-size:60px">${esc(p.avatar)}</span><b>${esc(p.name)}</b><small>${totalStars(p)} estrelas</small></button>`).join('')}
  <button class="tile" data-go="newprof" style="flex-direction:column;justify-content:center"><span style="font-size:60px">➕</span><b>Novo perfil</b><small>Para um adulto criar</small></button></div></div>`;
}
function rNewProf() {
  app().innerHTML = `<div class="card"><h2>Novo perfil</h2><p class="pt">Esta parte é para o responsável preencher.</p>
  <label class="lb" for="pn">Apelido da criança (não use o nome completo)</label><input type="text" id="pn" maxlength="16" placeholder="Ex.: Lulu" autocomplete="off">
  <label class="lb">Escolha um bichinho</label><div class="row" id="avs">${AVATARS.map((a, i) => `<button class="opt${i === 0 ? ' right' : ''}" style="min-height:64px;font-size:36px;width:72px" data-av="${a}" aria-pressed="${i === 0}">${a}</button>`).join('')}</div>
  <label class="lb" for="pa">Idade</label><select id="pa"><option value="4-6">4 a 6 anos (ainda não lê)</option><option value="7-9" selected>7 a 9 anos</option><option value="10-12">10 a 12 anos</option></select>
  <label class="row" style="margin-top:16px;font-weight:700;gap:10px;flex-wrap:nowrap"><input type="checkbox" id="pc" style="width:24px;height:24px;flex:none"> Sou o responsável pela criança e autorizo o uso do app conforme a <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a> (LGPD, art. 14).</label>
  <div class="err" id="nerr" role="alert"></div>
  <div class="row" style="margin-top:8px"><button class="btn" data-act="createprof">Criar perfil</button><button class="btn ghost" data-go="${KIDS.length ? 'profiles' : 'parents'}">Voltar</button></div></div>`;
}
const ACTS = [
  { k: 'learn', ic: '📚', bg: '#ffe1d8', t: 'Conhecer palavras', s: 'Ouça e repita', req: 1 },
  { k: 'listen', ic: '👂', bg: '#dbe8ff', t: 'Ouça e toque', s: 'Ache a figura certa', req: 1 },
  { k: 'spell', ic: '🔤', bg: '#fff1c7', t: 'Monte a palavra', s: 'Toque nas letras', min: 1 },
  { k: 'speak', ic: '🎤', bg: '#dcf7e9', t: 'Fale em inglês', s: 'A Estrelinha escuta' },
  { k: 'story', ic: '📖', bg: '#efe1ff', t: 'Historinha', s: 'Ouça e responda' },
  { k: 'chat', ic: '⭐', bg: '#ffe1ee', t: 'Conversar com a Estrelinha', s: 'Perguntas e respostas', min: 1 },
];
function rHome() {
  const p = kid(), x = (p.days || {})[sel] || { stars: {} }, ok = (a) => !(a.min && p.age === '4-6');
  const st = (n) => '★'.repeat(n || 0) + '☆'.repeat(3 - (n || 0));
  const grad = dayNum() >= 300 ? `<div class="card center" style="border-color:var(--gold)"><div class="big-emoji" style="font-size:80px">🎓⭐</div><h2>Formatura!</h2><p style="font-size:19px">${esc(p.name)} completou os 10 meses do Lumen Star Kids, com <b>${totalStars(p)}</b> estrelas e <b>${Object.keys(p.learned || {}).length}</b> palavras. Parabéns!</p><p class="pt">Dá para continuar revisando qualquer dia da constelação.</p></div>` : '';
  const aula = isClassToday(p) && sel === dayNum() ? `<div class="card" style="border-color:var(--gold)"><b>🎒 Hoje é dia de aula na Escola Lumen!</b> <span class="pt">A missão em casa é opcional hoje — mas a Estrelinha adora companhia.</span></div>` : '';
  app().innerHTML = planBanner() + grad + aula + `<div class="card"><div class="row" style="justify-content:space-between"><div><h2>Missão do dia ${sel}</h2><p class="pt" style="margin:4px 0 0">Faça as duas primeiras para acender a estrela de hoje. As outras dão estrelas extras!</p></div><button class="btn ghost small" data-act="testsound">🔊 Testar som</button>${isDone(p, sel) ? '<span class="btn blue" style="pointer-events:none">Estrela acesa ⭐</span>' : ''}</div></div>
  <div class="tiles">${ACTS.filter(ok).map((a) => `<button class="tile${a.req ? ' req' : ''}" data-go="${a.k}"><span class="ic" style="background:${a.bg}">${a.ic}</span><span><b>${a.t}</b><small>${a.s}</small><div class="stars3" aria-label="${(x.stars || {})[a.k] || 0} de 3 estrelas">${st((x.stars || {})[a.k])}</div></span></button>`).join('')}</div>`;
}
/* Conteúdo fixo (150 lições: 30 temas × 5 fases), revisado e igual para todas as crianças. */
function lessonFor(d) { const ph = phaseOf(d).n, i = (d - 1) % 30; return LESSONS && LESSONS.phases[ph - 1] && LESSONS.phases[ph - 1][i]; }
async function dayExtras(d) { const x = Dd(d); if (!x.c) { const L = lessonFor(d); if (L) x.c = L; } return x.c || lessonFor(d); }
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const wdSP = () => ({ Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[new Date().toLocaleDateString('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short' })]);
const isClassToday = (k) => (k.classDays || []).includes(wdSP());
function finish(k, stars, msg) {
  const x = Dd(sel); const was = isDone(kid(), sel); x.stars[k] = Math.max(x.stars[k] || 0, stars); save(); renderHero(); confetti(); chime(true);
  const now = isDone(kid(), sel);
  app().innerHTML = `<div class="card center"><div class="big-emoji">${'⭐'.repeat(stars)}</div><h2>${esc(msg || CHEERS[Math.floor(Math.random() * CHEERS.length)])}</h2>
  <p class="pt" style="font-size:19px">${now && !was ? 'Você acendeu a estrela de hoje na constelação!' : 'Você ganhou ' + stars + ' estrela' + (stars > 1 ? 's' : '') + '!'}</p>
  <div class="row" style="justify-content:center;margin-top:12px"><button class="btn" data-go="home">Voltar para a missão</button><button class="btn ghost" data-go="${k}">Jogar de novo</button></div></div>`;
  speak(stars === 3 ? 'Great job! Three stars!' : 'Well done!');
}
const learnWord = (w) => { const p = kid(); p.learned = p.learned || {}; p.learned[w.en] = 1; };
const miss = (w) => { const p = kid(); p.missed = p.missed || {}; p.missed[w.en] = (p.missed[w.en] || 0) + 1; };
const hit = (w) => { const p = kid(); if (p.missed && p.missed[w.en]) { p.missed[w.en]--; if (p.missed[w.en] <= 0) delete p.missed[w.en]; } };
const progress = (i, n) => `<div class="prog" aria-label="${i} de ${n}"><i style="width:${(i / n) * 100}%"></i></div>`;
const backBtn = () => `<button class="btn ghost small" data-go="home">← Missão</button>`;

function rLearn() {
  if (!G) { const ex = lessonFor(sel); const ph = phaseOf(sel).n; G = { i: 0, list: words(sel).concat(ph > 1 && ex && ex.phrases ? ex.phrases.slice(0, 3) : []) }; }
  const w = G.list[G.i];
  app().innerHTML = `<div class="card center">${backBtn()}${progress(G.i, G.list.length)}
  <div class="big-emoji">${esc(w.emoji)}</div><div class="word">${esc(w.en)}</div><p class="pt" style="font-size:20px;margin:6px 0 14px">${esc(w.pt)}</p>
  <div class="row" style="justify-content:center"><button class="btn blue" data-act="sayw">${PLAY} Ouvir</button><button class="btn ghost" data-act="slow">🐢 Devagar</button>${hasMic ? `<button class="mic" data-act="micw" aria-label="Repetir falando">${MIC}</button>` : ''}</div>
  <div class="cheer" id="cheer" role="status"></div>
  <button class="btn" data-act="nextw" style="margin-top:8px">${G.i + 1 < G.list.length ? 'Próxima →' : 'Terminar ⭐'}</button></div>`;
  learnWord(w); speak(w.en);
}
function rListen() {
  if (!G) { const base = words(sel), p = kid(); const rev = Object.keys(p.missed || {}).map((en) => BANK.flatMap((t) => t.w).find((w) => w.en === en)).filter((w) => w && !base.some((b) => b.en === w.en)).slice(0, 2); G = { i: 0, list: shuffle(base).slice(0, 6).concat(rev), score: 0, tried: false }; }
  if (G.i >= G.list.length) { const r = G.score / G.list.length; return finish('listen', r >= 0.85 ? 3 : r >= 0.6 ? 2 : 1); }
  const w = G.list[G.i], pool = shuffle(words(sel).concat(BANK[sel % 30].w).filter((x) => x.en !== w.en && x.emoji !== w.emoji)).slice(0, 3);
  G.opts = shuffle([w].concat(pool)); G.tried = false;
  app().innerHTML = `<div class="card center">${backBtn()}${progress(G.i, G.list.length)}
  <h3>Escute e toque na figura certa</h3><div class="row" style="justify-content:center;margin-top:10px"><button class="btn blue" data-act="sayl">${PLAY} Ouvir de novo</button><button class="btn ghost" data-act="slowl">🐢 Devagar</button></div>
  <div class="opts">${G.opts.map((o, k) => `<button class="opt" data-opt="${k}" aria-label="Opção ${k + 1}">${esc(o.emoji)}</button>`).join('')}</div><div class="cheer" id="cheer" role="status"></div></div>`;
  setTimeout(() => speak(w.en), 250);
}
function rSpell() {
  if (!G) { const ws = shuffle(words(sel).filter((w) => /^[a-z]{2,9}$/.test(w.en))).slice(0, 4); G = { i: 0, list: ws, errs: 0 }; }
  if (G.i >= G.list.length) return finish('spell', G.errs <= 2 ? 3 : G.errs <= 6 ? 2 : 1);
  const w = G.list[G.i];
  if (!G.tiles) { const extra = kid().age === '10-12' ? shuffle('abcdefghilmnoprstu'.split('').filter((c) => !w.en.includes(c))).slice(0, 2) : []; G.tiles = shuffle(w.en.split('').concat(extra)).map((c) => ({ c, used: false })); G.pos = 0; }
  app().innerHTML = `<div class="card center">${backBtn()}${progress(G.i, G.list.length)}
  <div class="big-emoji" style="font-size:100px">${esc(w.emoji)}</div><p class="pt" style="margin:0">${esc(w.pt)}</p>
  <div class="row" style="justify-content:center;margin-top:8px"><button class="btn blue small" data-act="says">${PLAY} Ouvir</button></div>
  <div class="slots">${w.en.split('').map((c, k) => `<div class="slot${k < G.pos ? ' f' : ''}">${k < G.pos ? esc(c) : ''}</div>`).join('')}</div>
  <div class="letters">${G.tiles.map((t, k) => `<button class="letter${t.used ? ' used' : ''}" data-tile="${k}" aria-label="Letra ${esc(t.c)}">${esc(t.c)}</button>`).join('')}</div><div class="cheer" id="cheer" role="status"></div></div>`;
}
function rSpeak() {
  if (!hasMic) { app().innerHTML = `<div class="card center">${backBtn()}<div class="big-emoji">🎤</div><h3>Este navegador não reconhece voz</h3><p class="pt">Use o Chrome (Android ou computador), o Edge ou o Safari atualizado.</p></div>`; return; }
  if (!G) { const ex = lessonFor(sel), ph = phaseOf(sel).n; const list = ph === 1 || !ex || !ex.phrases ? shuffle(words(sel)).slice(0, 5) : shuffle(words(sel)).slice(0, 3).concat(ex.phrases.slice(0, 2)); G = { i: 0, list, good: 0, tries: 0 }; }
  if (G.i >= G.list.length) return finish('speak', G.good >= G.list.length - 1 ? 3 : G.good >= G.list.length / 2 ? 2 : 1);
  const w = G.list[G.i];
  app().innerHTML = `<div class="card center">${backBtn()}${progress(G.i, G.list.length)}
  <div class="big-emoji">${esc(w.emoji)}</div><div class="word">${esc(w.en)}</div><p class="pt">${esc(w.pt)}</p>
  <div class="row" style="justify-content:center"><button class="btn blue" data-act="sayk">${PLAY} Ouvir</button><button class="mic" data-act="mick" aria-label="Falar">${MIC}</button></div>
  <p class="pt" id="heard" style="min-height:28px"></p><div class="cheer" id="cheer" role="status">Toque no microfone e fale!</div>
  <button class="btn ghost small" data-act="skipk">Pular</button></div>`;
  speak(w.en);
}
function judgeSpeak(text) {
  if (screen !== 'speak' || !G) return;
  const w = G.list[G.i], t = norm(w.en), h = norm(text); $('heard').textContent = text ? 'Eu ouvi: “' + text + '”' : '';
  const tw = t.split(' '), hw = h.split(' '), ok = tw.filter((x) => hw.includes(x)).length / tw.length >= 0.75;
  const c = $('cheer'); G.tries++;
  if (ok) { G.good++; hit(w); c.className = 'cheer ok'; c.textContent = CHEERS[G.i % CHEERS.length]; chime(true); speak(CHEERS[G.i % CHEERS.length]); later(() => { G.i++; G.tries = 0; rSpeak(); }, 1600); }
  else { miss(w); c.className = 'cheer no'; c.textContent = G.tries >= 3 ? 'Quase! Vamos para a próxima.' : 'Quase! Ouça e tente de novo.'; chime(false); if (G.tries >= 3) later(() => { G.i++; G.tries = 0; rSpeak(); }, 1600); else setTimeout(() => speak(w.en, 0.7), 500); }
  save();
}
async function rStory() {
  app().innerHTML = `<div class="card center">${backBtn()}<div class="big-emoji">📖</div><p class="pt">Abrindo a historinha…</p></div>`;
  let c; try { c = await dayExtras(sel); } catch (e) { if (e.quiet) return; app().innerHTML = `<div class="card center">${backBtn()}<p>${esc(msgOf(e))}</p><button class="btn" data-go="story">Tentar de novo</button></div>`; return; }
  if (!c || !c.story || screen !== 'story') return;
  G = { q: -1, score: 0, c };
  const showPt = kid().age !== '10-12';
  app().innerHTML = `<div class="card story">${backBtn()}<h2 style="margin-top:10px">${esc(c.story.title)}</h2>
  <div class="row" style="margin:12px 0"><button class="btn blue" data-act="readstory">${PLAY} Ouvir a história</button><button class="btn ghost" data-act="ptstory">Ver em português</button></div>
  ${c.story.lines.map((l, k) => `<p><span class="em">${esc(l.emoji)}</span><button class="btn ghost small" data-sayline="${k}" aria-label="Ouvir frase">${PLAY}</button> <b>${esc(l.en)}</b><br><span class="pt ptl ${showPt ? '' : 'hidden'}">${esc(l.pt)}</span></p>`).join('')}
  <button class="btn" data-act="storyq" style="margin-top:10px">Responder as perguntas →</button></div>`;
}
function rStoryQ() {
  const qs = G.c.questions || []; G.q++; if (G.q >= qs.length) return finish('story', G.score === qs.length ? 3 : G.score ? 2 : 1);
  const q0 = qs[G.q], ord = shuffle(q0.options.map((o, i) => i)); const q = { ...q0, options: ord.map((i) => q0.options[i]), answer: ord.indexOf(q0.answer) }; G.cur = q; G.tried = false;
  app().innerHTML = `<div class="card center">${backBtn()}${progress(G.q, qs.length)}<h3>${esc(q.q_en)}</h3><p class="pt">${esc(q.q_pt)}</p><button class="btn blue small" data-act="sayq">${PLAY} Ouvir</button>
  <div class="opts">${q.options.map((o, k) => `<button class="opt" data-sq="${k}">${esc(o.emoji)}<small>${esc(o.en)}</small></button>`).join('')}</div><div class="cheer" id="cheer" role="status"></div></div>`;
  speak(q.q_en);
}
/* Conversa com a Estrelinha: diálogo fixo com as palavras e frases do dia (sem IA). */
const ASK = [['What is this?', 'O que é isto?'], ['And this one?', 'E este aqui?'], ['Look! What can you see?', 'Olha! O que você vê?'], ['What is it?', 'O que é?'], ['One more! What is this?', 'Mais um! O que é isto?']];
function chatScript(d) {
  const L = lessonFor(d), ph = phaseOf(d).n;
  const base = shuffle(words(d)), items = (ph > 1 && L && L.phrases ? L.phrases.slice(0, 3) : []).concat(base).slice(0, 5);
  const pool = BANK.flatMap((t) => t.w).concat(base);
  return items.map((w, i) => {
    const others = shuffle(pool.filter((o) => o.en !== w.en && o.emoji !== w.emoji)).slice(0, 2);
    return { w, ask: ASK[i % ASK.length], opts: shuffle([w, ...others]) };
  });
}
function rChat() {
  if (!G) G = { turns: chatScript(sel), i: 0, good: 0, tries: 0, log: [] };
  if (G.i >= G.turns.length) return finish('chat', G.good >= 4 ? 3 : G.good >= 2 ? 2 : 1, 'Bye bye! See you tomorrow! 👋');
  const T = G.turns[G.i];
  const bubble = (en, pt) => `<div class="msg ai"><button class="btn ghost small" data-say="${esc(en)}" aria-label="Ouvir">${PLAY}</button> ${esc(en)}${pt ? `<div class="help">${esc(pt)}</div>` : ''}</div>`;
  const hello = G.i === 0 ? bubble("Hi! I'm Estrelinha. Let's talk!", 'Oi! Eu sou a Estrelinha. Vamos conversar!') : '';
  app().innerHTML = `<div class="card">${backBtn()}${progress(G.i, G.turns.length)}<h3 style="margin-top:10px">Converse com a Estrelinha</h3><p class="pt">Responda em inglês: fale no microfone ou toque na figura certa.</p>
  <div class="chat" id="chatBox">${G.log.join('')}${hello}${bubble(T.ask[0], T.ask[1])}<div class="big-emoji" style="text-align:center">${esc(T.w.emoji)}</div></div>
  ${hasMic ? `<div class="row" style="justify-content:center;margin-top:10px"><button class="mic" data-act="micc" aria-label="Falar">${MIC}</button></div><p class="pt center" id="heard" style="min-height:24px"></p>` : ''}
  <div class="opts">${T.opts.map((o, k) => `<button class="opt" data-co="${k}">${esc(o.emoji)}<small>${esc(o.en)}</small></button>`).join('')}</div>
  <div class="cheer" id="cheer" role="status"></div></div>`;
  const b = $('chatBox'); b.scrollTop = b.scrollHeight;
  speak((G.i === 0 ? "Hi! I'm Estrelinha. Let's talk! " : '') + T.ask[0]);
}
function chatAnswer(ok, said) {
  if (screen !== 'chat' || !G || G.busy) return;
  const T = G.turns[G.i], c = $('cheer'); G.tries++;
  const me = `<div class="msg me">${esc(said || T.w.en)}</div>`;
  if (ok) {
    G.busy = true; if (G.tries === 1) G.good++; hit(T.w); chime(true);
    const yes = `Yes! It's ${T.w.en}! 🎉`; c.className = 'cheer ok'; c.textContent = yes; speak(yes);
    G.log.push(`<div class="msg ai">${esc(T.ask[0])}</div>`, me, `<div class="msg ai">${esc(yes)}</div>`);
    later(() => { G.i++; G.tries = 0; G.busy = false; rChat(); }, 1700);
  } else {
    miss(T.w); chime(false); c.className = 'cheer no';
    if (G.tries >= 2) { G.busy = true; const tip = `It's ${T.w.en}. Say it with me: ${T.w.en}!`; c.textContent = 'Quase! É “' + T.w.en + '” (' + T.w.pt + ').'; speak(tip); G.log.push(`<div class="msg ai">${esc(T.ask[0])}</div>`, `<div class="msg ai">${esc(tip)}</div>`); later(() => { G.i++; G.tries = 0; G.busy = false; rChat(); }, 2600); }
    else { c.textContent = 'Quase! Ouça de novo e tente outra vez.'; setTimeout(() => speak(T.ask[0]), 700); }
  }
  save();
}
function judgeChat(text) {
  if (screen !== 'chat' || !G) return;
  const T = G.turns[G.i], h = norm(text || ''), tw = norm(T.w.en).split(' ');
  if ($('heard')) $('heard').textContent = text ? 'Eu ouvi: “' + text + '”' : '';
  if (!text) return;
  chatAnswer(tw.filter((x) => h.split(' ').includes(x)).length / tw.length >= 0.75, text);
}
function rParents() {
  if (!parentsOK) {
    const a = 3 + Math.floor(Math.random() * 6), b = 4 + Math.floor(Math.random() * 6); G = { sum: a * b };
    app().innerHTML = `<div class="card auth"><h2>Área dos pais</h2><p class="pt">Para entrar, responda: quanto é ${a} × ${b}?</p><div class="row" style="flex-wrap:nowrap"><input type="number" id="pq" inputmode="numeric" aria-label="Resposta"><button class="btn" data-act="pok">Entrar</button></div><p style="margin-top:14px"><button class="btn ghost small" data-go="${kid() ? 'home' : 'profiles'}">Voltar</button></p></div>`;
    return;
  }
  const u = ME.user, until = u.planUntil ? fmtD(u.planUntil) : 'sem data de término', from = u.planFrom ? fmtD(u.planFrom) : '';
  app().innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><h2>Área dos pais</h2><button class="btn ghost small" data-go="${kid() ? 'home' : 'profiles'}">Voltar</button></div>
  <p><b>${esc(u.name)}</b> · ${esc(u.email)}<br><span class="pt">Acesso ${from ? 'de ' + esc(from) + ' ' : ''}até ${esc(until)}${ME.daysLeft != null ? ` · faltam ${ME.daysLeft} dias` : ''}</span></p>
  <p class="pt">A missão diária leva de 10 a 15 minutos. Fique por perto, principalmente na conversa e no microfone.</p>
  <label class="row" style="gap:10px;font-weight:700;margin:6px 0 12px;flex-wrap:nowrap"><input type="checkbox" id="remOn" ${ME.reminders !== false ? 'checked' : ''} style="width:22px;height:22px;flex:none"> Receber lembrete diário por e-mail para praticar com as crianças (não é enviado nos dias de aula)</label>
  <div class="row"><button class="btn ghost small" data-go="password">Trocar senha</button><button class="btn ghost small" data-act="logout">Sair da conta</button></div></div>
  ${KIDS.map((p) => { const n = Object.keys(p.days || {}).filter((d) => isDone(p, d)).length, ms = Object.entries(p.missed || {}).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return `<div class="card"><h3>${esc(p.avatar)} ${esc(p.name)} <small class="pt">· ${esc(p.age)} anos</small></h3>
    <p>Dia ${dayNum(p)} de 300 · Mês ${Math.floor((dayNum(p) - 1) / 30) + 1} de 10 · <b>${n}</b> dias feitos · <b>${totalStars(p)}</b> estrelas · <b>${Object.keys(p.learned || {}).length}</b> palavras vistas</p>
    <p><b>Dias de aula na escola:</b> ${(p.classDays || []).length ? p.classDays.map((d) => WD[d]).join(', ') : 'ainda não informados pela escola'}</p>
    ${certsHTML(p)}
    <p><b>Palavras para reforçar:</b> ${ms.length ? ms.map((m) => esc(m[0])).join(', ') : 'nenhuma por enquanto'}</p>
    <label class="lb" for="r${esc(p.id)}">Velocidade da voz</label><select id="r${esc(p.id)}" data-rate="${esc(p.id)}">${[[0.65, 'Bem devagar'], [0.8, 'Devagar'], [0.95, 'Normal']].map(([r, l]) => `<option value="${r}" ${Math.abs((p.rate || 0.8) - r) < 0.01 ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <label class="lb" for="a${esc(p.id)}">Faixa de idade</label><select id="a${esc(p.id)}" data-age="${esc(p.id)}">${['4-6', '7-9', '10-12'].map((k) => `<option value="${k}" ${p.age === k ? 'selected' : ''}>${k} anos</option>`).join('')}</select>
    <div class="row" style="margin-top:14px"><button class="btn blue small" data-report="${esc(p.id)}">Relatório da Estrelinha</button><button class="btn ghost small" data-del="${esc(p.id)}">Apagar perfil</button></div><div id="rep${esc(p.id)}"></div></div>`; }).join('') || '<div class="card">Nenhum perfil ainda.</div>'}
  <div class="card"><button class="btn" data-go="newprof">Criar novo perfil</button></div>`;
}
function certsFor(p) {
  const t = dayNum(p), out = [];
  for (let m = 1; m <= 10; m++) { const from = (m - 1) * 30 + 1, to = m * 30; if (t >= to && Object.keys(p.days || {}).some((d) => +d >= from && +d <= to && isDone(p, d))) out.push({ kind: 'month', month: m }); }
  if (t >= 300) out.push({ kind: 'final', month: 10 });
  return out;
}
function certsHTML(p) {
  const cs = certsFor(p);
  return `<p style="margin-bottom:6px"><b>Certificados:</b> ${cs.length ? '' : 'o primeiro é liberado ao completar a constelação 1 (30 dias).'}</p>${cs.length ? `<div class="row" style="margin-bottom:10px">${cs.map((c) => `<a class="btn ghost small" href="/api/certificate?kidId=${encodeURIComponent(p.id)}&kind=${c.kind}&month=${c.month}" target="_blank" rel="noopener">${c.kind === 'final' ? '🎓 Formatura' : '⭐ Constelação ' + c.month}</a>`).join('')}</div>` : ''}`;
}
function showForgot() {
  app().innerHTML = `<div class="card auth"><h2>Esqueci minha senha</h2><p class="pt">Digite o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.</p>
  <form id="fgForm"><label class="lb" for="fge">E-mail</label><input type="email" id="fge" autocomplete="username" required>
  <div class="err" id="fgerr" role="alert"></div><button class="btn" type="submit" style="width:100%">Enviar link</button></form>
  <p style="margin-top:12px"><button class="linkbtn" data-act="tologin">Voltar para entrar</button></p></div>`;
  $('fgForm').onsubmit = async (e) => {
    e.preventDefault(); $('fgerr').textContent = '';
    try { const j = await api('/api/auth/forgot', { method: 'POST', body: { email: $('fge').value }, noAuthRedirect: true });
      app().innerHTML = `<div class="card auth center"><div class="big-emoji" style="font-size:80px">📬</div><h2>Confira seu e-mail</h2><p>${esc(j.message)}</p><p class="pt">Não chegou? Olhe a caixa de spam.</p><button class="btn ghost" data-act="tologin">Voltar para entrar</button></div>`; }
    catch (er) { $('fgerr').textContent = msgOf(er); }
  };
}
function showReset(token) {
  app().innerHTML = `<div class="card auth"><h2>Criar nova senha</h2><p class="pt">Use 8 caracteres ou mais, com letras e números.</p>
  <form id="rsForm"><label class="lb" for="rs1">Nova senha</label><input type="password" id="rs1" autocomplete="new-password" required minlength="8">
  <label class="lb" for="rs2">Repita a nova senha</label><input type="password" id="rs2" autocomplete="new-password" required minlength="8">
  <div class="err" id="rserr" role="alert"></div><button class="btn" type="submit" style="width:100%">Salvar nova senha</button></form></div>`;
  $('rsForm').onsubmit = async (e) => {
    e.preventDefault(); if ($('rs1').value !== $('rs2').value) { $('rserr').textContent = 'As senhas não são iguais.'; return; }
    try { await api('/api/auth/reset', { method: 'POST', body: { token, password: $('rs1').value }, noAuthRedirect: true }); history.replaceState(null, '', '/'); showLogin('Senha criada! Agora é só entrar com o seu e-mail e a nova senha.'); }
    catch (er) { $('rserr').textContent = msgOf(er); }
  };
}
/** Relatório para os pais, montado a partir do progresso registrado (sem IA). */
function report(id) {
  const el = $('rep' + id), p = KIDS.find((k) => k.id === id); if (!el || !p) return;
  const days = Object.keys(p.days || {}).map(Number), done = days.filter((d) => isDone(p, d)).sort((a, b) => a - b);
  const stars = Object.values(p.days || {}).reduce((s, x) => s + Object.values((x && x.stars) || {}).reduce((a, b) => a + (+b || 0), 0), 0);
  const today = Math.max(1, ...days, 1), th = themeOf(today), ph = phaseOf(today);
  let streak = 0; for (let d = today; d >= 1 && isDone(p, d); d--) streak++;
  const games = ['learn', 'listen', 'spell', 'speak', 'story', 'chat'], names = { learn: 'conhecer palavras', listen: 'ouvir e tocar', spell: 'montar palavras', speak: 'falar em inglês', story: 'historinha', chat: 'conversa' };
  const avg = Object.fromEntries(games.map((g) => { const v = done.map((d) => (p.days[d].stars || {})[g] || 0); return [g, v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0]; }));
  const weak = games.filter((g) => done.length >= 3 && avg[g] < 2).map((g) => names[g]);
  const miss = Object.entries(p.missed || {}).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w]) => w);
  const L = lessonFor(today), tw = th.w.slice(0, 3).map((w) => w.en);
  const resumo = done.length
    ? `${p.name} completou ${done.length} missão${done.length > 1 ? 'ões' : ''} e juntou ${stars} estrelas. ${streak > 1 ? `Está há ${streak} dias seguidos praticando — ótimo ritmo!` : 'Praticar um pouquinho todo dia faz muita diferença.'} Fase atual: ${ph.n} de 5, tema “${th.t}”.`
    : `${p.name} ainda não completou nenhuma missão. Que tal começar hoje com o tema “${th.t}”? São só uns 10 minutinhos.`;
  const casa = [
    `Mostre objetos da casa e pergunte em inglês: “What is this?”. Palavras de hoje: ${tw.join(', ')}.`,
    miss.length ? `Repitam juntos, em voz alta, as palavras que ${p.name} ainda erra: ${miss.slice(0, 3).join(', ')}.` : `Peça para ${p.name} ensinar a você 3 palavras novas que aprendeu.`,
    L && L.story ? `Leiam juntos a historinha “${L.story.title}” e façam as vozes dos personagens.` : 'Cantem uma música infantil em inglês juntos.',
  ];
  if (weak.length) casa.push(`Dê uma atenção extra a: ${weak.join(', ')} — são as atividades com menos estrelas.`);
  el.innerHTML = `<div class="card" style="margin-top:12px"><p>${esc(resumo)}</p>${miss.length ? `<p><b>Reforçar:</b> ${esc(miss.join(' · '))}</p>` : ''}<p><b>Para brincar em casa:</b></p><ul>${casa.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}

/* ---------- eventos ---------- */
document.addEventListener('click', async (e) => {
  const t = e.target;
  const say = t.closest('[data-say]'); if (say) { speak(say.dataset.say); return; }
  const cs = t.closest('[data-cons]'); if (cs) { const t0 = dayNum(), c = Math.floor((sel - 1) / 30) + Number(cs.dataset.cons); sel = Math.min(t0, c * 30 + 1); if (Math.floor((t0 - 1) / 30) === c) sel = t0; go('home'); return; }
  const dy = t.closest('[data-day]'); if (dy) { sel = +dy.dataset.day; go('home'); return; }
  const pr = t.closest('[data-prof]'); if (pr) { current = pr.dataset.prof; try { localStorage.setItem('esk_current', current); } catch {} sel = null; go('home'); return; }
  const av = t.closest('[data-av]'); if (av) { document.querySelectorAll('[data-av]').forEach((b) => { b.classList.remove('right'); b.setAttribute('aria-pressed', 'false'); }); av.classList.add('right'); av.setAttribute('aria-pressed', 'true'); return; }
  const gg = t.closest('[data-go]'); if (gg) { go(gg.dataset.go); return; }
  const op = t.closest('[data-opt]');
  if (op && G && screen === 'listen') {
    const w = G.list[G.i], o = G.opts[+op.dataset.opt], c = $('cheer');
    if (o.en === w.en) { op.classList.add('right'); if (!G.tried) { G.score++; hit(w); } c.className = 'cheer ok'; c.textContent = CHEERS[G.i % CHEERS.length]; chime(true); document.querySelectorAll('[data-opt]').forEach((b) => (b.disabled = true)); later(() => { G.i++; rListen(); }, 1100); }
    else { op.classList.add('wrong'); op.disabled = true; if (!G.tried) miss(w); G.tried = true; c.className = 'cheer no'; c.textContent = 'Tente de novo!'; chime(false); setTimeout(() => speak(w.en, 0.7), 400); }
    save(); return;
  }
  const co = t.closest('[data-co]');
  if (co && G && screen === 'chat') { const T = G.turns[G.i], o = T.opts[+co.dataset.co], ok = o.en === T.w.en; co.classList.add(ok ? 'right' : 'wrong'); if (!ok) co.disabled = true; chatAnswer(ok, o.en); return; }
  const sq = t.closest('[data-sq]');
  if (sq && G) { const q = G.cur || G.c.questions[G.q], c = $('cheer'); if (+sq.dataset.sq === +q.answer) { sq.classList.add('right'); if (!G.tried) G.score++; c.className = 'cheer ok'; c.textContent = 'Yes!'; chime(true); later(rStoryQ, 1100); } else { sq.classList.add('wrong'); sq.disabled = true; G.tried = true; c.className = 'cheer no'; c.textContent = 'Tente de novo!'; chime(false); } return; }
  const tl = t.closest('[data-tile]');
  if (tl && G && screen === 'spell') {
    const w = G.list[G.i], tile = G.tiles[+tl.dataset.tile];
    if (tile.c === w.en[G.pos]) { tile.used = true; G.pos++; chime(true); if (G.pos >= w.en.length) { learnWord(w); speak(w.en); rSpell(); const c = $('cheer'); c.className = 'cheer ok'; c.textContent = CHEERS[G.i % CHEERS.length]; later(() => { G.i++; G.tiles = null; rSpell(); }, 1300); } else rSpell(); }
    else { G.errs++; miss(w); tl.classList.add('wrong'); chime(false); setTimeout(() => tl.classList.remove('wrong'), 400); }
    save(); return;
  }
  const sl = t.closest('[data-sayline]'); if (sl && G) { speak(G.c.story.lines[+sl.dataset.sayline].en); return; }
  const rp = t.closest('[data-report]'); if (rp) { report(rp.dataset.report); return; }
  const dl = t.closest('[data-del]');
  if (dl) {
    if (!dl.dataset.confirm) { dl.dataset.confirm = 1; dl.textContent = 'Toque de novo para apagar de vez'; return; }
    try { await api('/api/kids/' + encodeURIComponent(dl.dataset.del), { method: 'DELETE' }); KIDS = KIDS.filter((p) => p.id !== dl.dataset.del); if (current === dl.dataset.del) current = null; rParents(); renderHero(); }
    catch (er) { if (!er.quiet) toast(msgOf(er)); }
    return;
  }
  const a = t.closest('[data-act]'); if (!a) return; const act = a.dataset.act;
  if (act === 'createprof') {
    const avb = document.querySelector('[data-av].right'); a.disabled = true;
    try { const j = await api('/api/kids', { method: 'POST', body: { name: $('pn').value.trim(), avatar: avb ? avb.dataset.av : AVATARS[0], age: $('pa').value, consent: $('pc').checked } });
      const k = fromServer(j.kid); KIDS.push(k); current = k.id; try { localStorage.setItem('esk_current', current); } catch {} sel = null; go('home'); }
    catch (er) { a.disabled = false; if (!er.quiet) $('nerr').textContent = msgOf(er); }
  }
  else if (act === 'forgot') showForgot();
  else if (act === 'tologin') showLogin('');
  else if (act === 'logout') { flushSaves(); try { await api('/api/auth/logout', { method: 'POST', body: {} }); } catch {} parentsOK = false; showLogin(''); }
  else if (act === 'testsound') { chime(true); soundWarned = false; setTimeout(() => speak('Hello! I am Estrelinha. Can you hear me?'), 400); }
  else if (act === 'sayw' || act === 'sayl' || act === 'says' || act === 'sayk') speak(G.list[G.i].en);
  else if (act === 'slow' || act === 'slowl') speak(G.list[G.i].en, 0.6);
  else if (act === 'nextw') { G.i++; if (G.i >= G.list.length) finish('learn', 3); else rLearn(); }
  else if (act === 'micw') { const w = G.list[G.i]; micStart(a, (txt) => { const c = $('cheer'); if (!c || screen !== 'learn') return; const ok = norm(txt).includes(norm(w.en).split(' ')[0]); c.className = 'cheer ' + (ok ? 'ok' : 'no'); c.textContent = ok ? CHEERS[G.i % CHEERS.length] : 'Quase! Eu ouvi “' + txt + '”. Tente de novo!'; chime(ok); ok ? hit(w) : miss(w); save(); }); }
  else if (act === 'mick') micStart(a, (txt) => judgeSpeak(txt));
  else if (act === 'skipk') { G.i++; G.tries = 0; rSpeak(); }
  else if (act === 'readstory') speak(G.c.story.lines.map((l) => ({ text: l.en })));
  else if (act === 'ptstory') document.querySelectorAll('.ptl').forEach((x) => x.classList.toggle('hidden'));
  else if (act === 'storyq') rStoryQ();
  else if (act === 'sayq') speak(G.c.questions[G.q].q_en);
  else if (act === 'micc') micStart(a, (txt) => judgeChat(txt));
  else if (act === 'pok') { if (+$('pq').value === G.sum) { parentsOK = true; rParents(); } else toast('Resposta errada. Peça ajuda a um adulto!'); }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'pq') document.querySelector('[data-act=pok]').click();
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'remOn') { const on = e.target.checked; api('/api/me/reminders', { method: 'POST', body: { on } }).then(() => { ME.reminders = on; toast(on ? 'Lembretes diários ativados.' : 'Lembretes diários desativados.'); }).catch((er) => { if (!er.quiet) toast(msgOf(er)); }); return; }
  const r = e.target.dataset.rate, ag = e.target.dataset.age;
  if (r) { const k = KIDS.find((p) => p.id === r); k.rate = +e.target.value; save(k); }
  if (ag) { const k = KIDS.find((p) => p.id === ag); k.age = e.target.value; save(k); }
});

/* ---------- instalação (PWA) ---------- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('installBtn').classList.remove('hidden'); });
window.addEventListener('appinstalled', () => { installEvt = null; $('installBtn').classList.add('hidden'); toast('App instalado! Procure a Estrelinha na tela inicial.'); });
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (isIOS && !standalone) $('installBtn').classList.remove('hidden');
$('installBtn').onclick = async () => {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; $('installBtn').classList.add('hidden'); }
  else if (isIOS) toast('No iPhone/iPad: toque em Compartilhar (quadrado com seta) e depois em “Adicionar à Tela de Início”.');
};
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

/* ---------- início ---------- */
(async () => {
  try { const b = await fetch('/api/bank').then((r) => r.json()); BANK = b.bank; PHASES = b.phases; }
  catch { $('app').innerHTML = '<div class="card center"><p>Sem conexão com a internet. Conecte-se e abra o app de novo.</p></div>'; return; }
  const resetToken = new URLSearchParams(location.search).get('reset');
  if (resetToken) { renderHero(); return showReset(resetToken); }
  try { const j = await api('/api/me'); await afterLogin(j); }
  catch (e) { if (!e.quiet) showLogin(''); }
})();
}
