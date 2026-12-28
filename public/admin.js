// Painel de administração — Escola Lumen · Lumen Star Kids
{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let USERS=[],filter='';
async function api(path,opts={}){const r=await fetch(path,{method:opts.method||'GET',headers:opts.body?{'content-type':'application/json'}:{},body:opts.body?JSON.stringify(opts.body):undefined,cache:'no-store'});let j={};try{j=await r.json()}catch{}
 if(!r.ok){if(j.error?.code==='must_change_password'&&!opts.login){pwView(true);throw new Error('auth')}if((r.status===401||r.status===403)&&!opts.login){loginView(r.status===401&&j.error?.code==='replaced'?'Você entrou no painel em outro aparelho.':'');throw new Error('auth')}throw new Error(j.error?.message||'Erro. Tente de novo.')}return j}
const fmt=d=>d?new Date(d).toLocaleDateString('pt-BR'):'—';
const ago=d=>{if(!d)return'';const m=Math.round((Date.now()-new Date(d))/6e4);return m<2?'agora':m<60?m+' min atrás':m<1440?Math.round(m/60)+' h atrás':Math.round(m/1440)+' dias atrás'};
const device=ua=>!ua?'':/iphone|ipad/i.test(ua)?'iPhone/iPad':/android/i.test(ua)?'Android':/windows/i.test(ua)?'Windows':/mac os/i.test(ua)?'Mac':'Outro';
function loginView(msg){$('out').classList.add('hidden');$('chpw').classList.add('hidden');
 $('main').innerHTML=`<div class="card auth"><h1>Painel de clientes</h1><p class="mut">${msg?esc(msg):'Entre com o e-mail e a senha da administração.'}</p>
 <form id="lf"><label for="ae">E-mail</label><input id="ae" type="email" autocomplete="username" required><label for="ap" style="margin-top:10px">Senha</label><input id="ap" type="password" autocomplete="current-password" required>
 <p class="err" id="le" role="alert"></p><button class="btn gold" style="width:100%">Entrar</button></form><p><button class="btn ghost" id="fgl" style="width:100%">Esqueci minha senha</button></p></div>`;
 $('fgl').onclick=forgotView;
 $('lf').onsubmit=async e=>{e.preventDefault();$('le').textContent='';try{const j=await api('/api/admin/login',{method:'POST',body:{email:$('ae').value,password:$('ap').value},login:true});if(j.mustChangePwd)pwView(true);else load()}catch(er){$('le').textContent=er.message}}}
function forgotView(){$('main').innerHTML=`<div class="card auth"><h1>Esqueci minha senha</h1><p class="mut">Vamos enviar um link para o e-mail da administração. Ele vale por 30 minutos.</p>
 <form id="ff"><label for="fe">E-mail</label><input id="fe" type="email" autocomplete="username" required><p class="err" id="fer" role="alert"></p><button class="btn gold" style="width:100%">Enviar link</button></form><p><button class="btn ghost" id="fb" style="width:100%">Voltar</button></p></div>`;
 $('fb').onclick=()=>loginView('');
 $('ff').onsubmit=async e=>{e.preventDefault();$('fer').textContent='';try{const j=await api('/api/auth/forgot',{method:'POST',body:{email:$('fe').value},login:true});$('main').innerHTML=`<div class="card auth"><h1>Confira o e-mail</h1><p>${esc(j.message)}</p><p class="mut">Não chegou? Olhe a caixa de spam.</p><button class="btn ghost" id="fb2">Voltar</button></div>`;$('fb2').onclick=()=>loginView('')}catch(er){$('fer').textContent=er.message}}}
function resetView(token){$('main').innerHTML=`<div class="card auth"><h1>Criar nova senha</h1><p class="mut">Use 10 caracteres ou mais, com letras e números.</p>
 <form id="rf"><label for="r1">Nova senha</label><input id="r1" type="password" autocomplete="new-password" required minlength="10"><label for="r2" style="margin-top:10px">Repita a nova senha</label><input id="r2" type="password" autocomplete="new-password" required minlength="10">
 <p class="err" id="rer" role="alert"></p><button class="btn gold" style="width:100%">Salvar nova senha</button></form></div>`;
 $('rf').onsubmit=async e=>{e.preventDefault();$('rer').textContent='';if($('r1').value!==$('r2').value){$('rer').textContent='As senhas não são iguais.';return}
  try{await api('/api/auth/reset',{method:'POST',body:{token,password:$('r1').value},login:true});history.replaceState(null,'','/admin');loginView('Senha criada! Entre com a nova senha.')}catch(er){$('rer').textContent=er.message}}}
const WD=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
async function kidsView(uid,cell){cell.innerHTML='<p class="mut">Carregando alunos…</p>';
 try{const ks=(await api('/api/admin/users/'+encodeURIComponent(uid)+'/kids')).kids;
  cell.innerHTML=ks.length?ks.map(k=>`<div style="border-top:1px solid var(--line);padding:10px 0"><b>${esc(k.avatar)} ${esc(k.name)}</b> <span class="mut">· ${esc(k.age)} anos · dia ${esc(k.day)} de 300 · ${esc(k.done)} dias feitos</span>
   <div class="mut" style="margin:6px 0 4px">Dias de aula na escola (sem lembrete de prática nesses dias):</div>
   <div class="acts" role="group" aria-label="Dias de aula de ${esc(k.name)}">${WD.map((d,i)=>`<label style="display:inline-flex;gap:4px;align-items:center;min-height:34px;padding:0 8px;border:1px solid var(--line);border-radius:8px"><input type="checkbox" data-cd="${esc(k.id)}" value="${i}" ${k.classDays.includes(i)?'checked':''}>${d}</label>`).join('')}</div>
   <div class="acts" style="margin-top:8px">${[...Array(10)].map((_,i)=>`<a class="btn ghost" href="/api/certificate?kidId=${encodeURIComponent(k.id)}&kind=month&month=${i+1}" target="_blank" rel="noopener" title="${k.certificates.some(c=>c.kind==='month'&&c.month===i+1)?'Liberado para a família':'Ainda não liberado para a família'}">${k.certificates.some(c=>c.kind==='month'&&c.month===i+1)?'⭐':'☆'} Const. ${i+1}</a>`).join('')}<a class="btn ghost" href="/api/certificate?kidId=${encodeURIComponent(k.id)}&kind=final" target="_blank" rel="noopener">🎓 Formatura</a></div></div>`).join(''):'<p class="mut">Esta família ainda não criou perfis de crianças.</p>'}
 catch(er){if(er.message!=='auth')cell.innerHTML=`<p class="err">${esc(er.message)}</p>`}}
async function mailCard(){const el=document.getElementById('mailst');if(!el)return;try{const s=await api('/api/admin/test-email');
 el.innerHTML=(s.missing.length?`<p class="err">E-mail ainda não configurado. Faltam no Vercel: ${esc(s.missing.join(', '))}.</p>`:'<p>✅ Envio de e-mail configurado.</p>')+(s.cron?'<p>✅ Lembrete diário ativo (todo dia às 18h, exceto nos dias de aula de cada aluno).</p>':'<p class="err">Lembrete diário inativo: falta CRON_SECRET no Vercel.</p>')+(s.missing.length?'':'<button class="btn ghost" id="tmail">Enviar e-mail de teste para mim</button> <span class="mut" id="tmr"></span>');
 const b=document.getElementById('tmail');if(b)b.onclick=async()=>{b.disabled=true;$('tmr').textContent='Enviando…';try{const j=await api('/api/admin/test-email',{method:'POST',body:{}});$('tmr').textContent='Enviado para '+j.to+'. Confira a caixa de entrada.'}catch(er){$('tmr').textContent=er.message}b.disabled=false}}catch{}}
function pwView(first){$('out').classList.remove('hidden');
 $('main').innerHTML=`<div class="card auth"><h1>${first?'Crie sua senha':'Trocar senha'}</h1><p class="mut">${first?'Primeiro acesso: por segurança, troque a senha provisória antes de continuar. ':''}Use 10 caracteres ou mais, com letras e números, sem sequências óbvias.</p>
 <form id="pf"><label for="p0">Senha atual${first?' (a provisória)':''}</label><input id="p0" type="password" autocomplete="current-password" required>
 <label for="p1" style="margin-top:10px">Nova senha</label><input id="p1" type="password" autocomplete="new-password" required minlength="10">
 <label for="p2" style="margin-top:10px">Repita a nova senha</label><input id="p2" type="password" autocomplete="new-password" required minlength="10">
 <p class="err" id="pe" role="alert"></p><button class="btn gold" style="width:100%">Salvar nova senha</button></form>${first?'':'<p><button class="btn ghost" id="pb">Voltar</button></p>'}</div>`;
 if(!first)$('pb').onclick=()=>view();
 $('pf').onsubmit=async e=>{e.preventDefault();$('pe').textContent='';if($('p1').value!==$('p2').value){$('pe').textContent='As senhas novas não são iguais.';return}
  try{await api('/api/auth/password',{method:'POST',body:{current:$('p0').value,password:$('p1').value},login:true});load()}catch(er){$('pe').textContent=er.message}}}
const ACTIONS={admin_login:'Entrada no painel',admin_login_failed:'Tentativa de entrada recusada',admin_password_changed:'Senha da administração trocada',client_created:'Conta criada',client_renew:'Acesso renovado',ai_reply_blocked:'Resposta da IA bloqueada pelo filtro',client_period:'Período de acesso alterado',class_days_set:'Dias de aula definidos',certificate_issued:'Certificado emitido',admin_reset_requested:'Pedido de nova senha (administração)',admin_password_reset:'Senha da administração redefinida por e-mail',client_block:'Conta bloqueada',client_unblock:'Conta desbloqueada',client_logout:'Sessão derrubada',client_reset:'Nova senha gerada',client_edit:'Conta editada',client_deleted:'Conta excluída'};
async function loadAudit(){const el=document.getElementById('audit');if(!el)return;try{const ev=(await api('/api/admin/audit')).events;
 el.innerHTML=ev.length?`<table><thead><tr><th>Quando</th><th>O quê</th><th>Conta</th><th>Detalhe</th></tr></thead><tbody>${ev.map(x=>`<tr${x.action==='admin_login_failed'?' style="color:var(--bad)"':''}><td data-l="Quando">${esc(new Date(x.at).toLocaleString('pt-BR'))}</td><td data-l="O quê">${esc(ACTIONS[x.action]||x.action)}</td><td data-l="Conta">${esc(x.target||'')}</td><td data-l="Detalhe">${esc(x.detail||'')}</td></tr>`).join('')}</tbody></table>`:'<p class="mut">Nada registrado ainda.</p>'}catch{}}
async function load(){try{USERS=(await api('/api/admin/users')).users}catch{return}$('out').classList.remove('hidden');$('chpw').classList.remove('hidden');view()}
const ymd=d=>new Date(d).toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
const addD=(s,n)=>new Date(Date.parse(s+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
function status(u){if(!u.active)return'<span class="tag t-bad">Bloqueada</span>';if(u.planStatus==='not_started')return`<span class="tag t-warn">Começa em ${esc(fmt(u.planFrom))}</span>`;if(u.planStatus==='expired')return'<span class="tag t-bad">Acesso vencido</span>';
 if(u.daysLeft!=null&&u.daysLeft<=60)return`<span class="tag ${u.daysLeft<=30?'t-bad':'t-warn'}">Vence em ${esc(u.daysLeft)} dias</span>${u.noticeSent?`<div class="mut">Aviso de ${esc(u.noticeSent)} dias enviado</div>`:''}`;return'<span class="tag t-ok">Ativa</span>'}
function periodEditor(u){return `<div class="grid" style="margin-top:8px"><div><label for="pf-${esc(u.id)}">Acesso de</label><input type="date" id="pf-${esc(u.id)}" value="${esc(u.planFrom?ymd(u.planFrom):ymd(u.createdAt))}"></div>
 <div><label for="pu-${esc(u.id)}">até</label><input type="date" id="pu-${esc(u.id)}" value="${esc(u.planUntil?ymd(u.planUntil):'')}"></div>
 <div><button class="btn gold" data-period="${esc(u.id)}" style="width:100%">Salvar período</button></div></div><p class="mut">Ao aumentar a data de término, os avisos de 60, 45 e 30 dias recomeçam.</p>`}
function view(created){
 const now=Date.now(),active=USERS.filter(u=>u.active&&(!u.planUntil||new Date(u.planUntil)>now)).length,online=USERS.filter(u=>u.session&&now-new Date(u.session.lastSeen)<5*6e4).length,soon=USERS.filter(u=>u.active&&u.planStatus==='active'&&u.daysLeft!=null&&u.daysLeft<=60).length;
 const list=USERS.filter(u=>!filter||(u.name+' '+u.email).toLowerCase().includes(filter));
 $('main').innerHTML=`
 <div class="card"><div class="stats"><div><b>${USERS.length}</b><span class="mut">contas</span></div><div><b>${active}</b><span class="mut">ativas</span></div><div><b>${soon}</b><span class="mut">vencem em até 60 dias</span></div><div><b>${online}</b><span class="mut">usando agora</span></div></div></div>
 ${created?`<div class="card" style="border-color:var(--gold)" role="status"><h2>${esc(created.title)}</h2><p>Envie estes dados ao responsável <b>${esc(created.user.name)}</b>. A senha aparece só agora; no primeiro acesso ele cria uma senha própria.</p>
  <p>Endereço: <b>${esc(location.origin)}</b><br>E-mail: <b>${esc(created.user.email)}</b><br>Senha provisória: <span class="pw">${esc(created.pw)}</span></p>
  <button class="btn ghost" id="copy">Copiar mensagem</button></div>`:''}
 <div class="card"><h2>Cadastrar cliente</h2><form id="nf" class="grid">
  <div><label for="nn">Nome do responsável</label><input id="nn" required maxlength="80"></div>
  <div><label for="ne">E-mail</label><input id="ne" type="email" required maxlength="160"></div>
  <div><label for="nfrom">Acesso de</label><input id="nfrom" type="date" required value="${esc(ymd(new Date()))}"></div>
  <div><label for="nuntil">até</label><input id="nuntil" type="date" required value="${esc(addD(ymd(new Date()),29))}"></div>
  <div><label for="nd">Atalho de duração</label><select id="nd"><option value="">Escolher…</option><option value="30">30 dias</option><option value="90">3 meses</option><option value="180">6 meses</option><option value="300">10 meses (programa completo)</option><option value="365">1 ano</option></select></div>
  <div><label for="no">Observação (opcional)</label><input id="no" maxlength="300" placeholder="Ex.: pagou via Pix"></div>
  <div><button class="btn gold" style="width:100%">Criar conta</button></div></form><p class="err" id="ne2" role="alert"></p></div>
 <div class="card"><div class="bar" style="padding:0 0 8px"><h2 style="margin:0">Clientes</h2><span class="sp"></span><input id="fl" placeholder="Buscar nome ou e-mail" style="max-width:260px" value="${esc(filter)}"></div>
 <table><thead><tr><th>Cliente</th><th>Situação</th><th>Acesso</th><th>Sessão</th><th>Perfis</th><th>Ações</th></tr></thead><tbody>
 ${list.map(u=>`<tr><td><b>${esc(u.name)}</b><div class="mut">${esc(u.email)}</div>${u.notes?`<div class="mut">${esc(u.notes)}</div>`:''}</td>
  <td data-l="Situação">${status(u)}${u.mustChangePwd?'<div class="mut">Ainda não trocou a senha</div>':''}</td>
  <td data-l="Acesso">${u.planFrom?esc(fmt(u.planFrom))+' → ':''}${esc(fmt(u.planUntil))}</td>
  <td data-l="Sessão">${u.session?`${esc(device(u.session.device))} · ${ago(u.session.lastSeen)}`:'<span class="mut">desconectado</span>'}</td>
  <td data-l="Perfis">${u.kids} · IA hoje: ${u.aiToday}</td>
  <td><div class="acts">
   <select data-renew="${esc(u.id)}" aria-label="Renovar plano"><option value="">Renovar (somar dias)…</option><option value="30">+30 dias</option><option value="90">+90 dias</option><option value="365">+365 dias</option></select>
   ${u.session?`<button class="btn ghost" data-a="logout" data-id="${esc(u.id)}">Derrubar sessão</button>`:''}
   <button class="btn ghost" data-pe="${esc(u.id)}">Período de acesso</button>
   <button class="btn ghost" data-kids="${esc(u.id)}">Alunos e dias de aula</button>
   <button class="btn ghost" data-a="reset" data-id="${esc(u.id)}">Nova senha</button>
   ${u.active?`<button class="btn ghost" data-a="block" data-id="${esc(u.id)}">Bloquear</button>`:`<button class="btn ghost" data-a="unblock" data-id="${esc(u.id)}">Desbloquear</button>`}
   <button class="btn bad" data-del="${esc(u.id)}">Excluir</button></div></td></tr><tr class="hidden" id="pr-${esc(u.id)}"><td colspan="6">${periodEditor(u)}</td></tr><tr class="hidden" id="kr-${esc(u.id)}"><td colspan="6"><div id="kc-${esc(u.id)}"></div></td></tr>`).join('')||'<tr><td colspan="6" class="mut">Nenhum cliente ainda.</td></tr>'}
 </tbody></table></div>
 <div class="card"><h2>E-mails e lembretes</h2><div id="mailst"><p class="mut">Verificando…</p></div></div>
 <details class="card"><summary style="cursor:pointer;font-weight:700;min-height:32px">Atividade e segurança (últimos 100 registros)</summary><p class="mut">Entradas no painel, tentativas recusadas e ações nas contas. Tentativas recusadas em vermelho.</p><div id="audit"><p class="mut">Carregando…</p></div></details>`;
 loadAudit();mailCard();
 $('nf').onsubmit=async e=>{e.preventDefault();$('ne2').textContent='';try{const j=await api('/api/admin/users',{method:'POST',body:{name:$('nn').value,email:$('ne').value,from:$('nfrom').value,until:$('nuntil').value,notes:$('no').value}});USERS.unshift(j.user);view({title:'Conta criada',user:j.user,pw:j.tempPassword})}catch(er){if(er.message!=='auth')$('ne2').textContent=er.message}};
 $('fl').oninput=e=>{filter=e.target.value.toLowerCase();const p=e.target.selectionStart;view();$('fl').focus();$('fl').setSelectionRange(p,p)};
 if(created)$('copy').onclick=()=>{navigator.clipboard.writeText(`Olá, ${created.user.name}! Seu acesso ao Lumen Star Kids está pronto.\n\nEndereço: ${location.origin}\nE-mail: ${created.user.email}\nSenha provisória: ${created.pw}\nAcesso: de ${fmt(created.user.planFrom)} até ${fmt(created.user.planUntil)}\n\nNo primeiro acesso você vai criar sua própria senha. Para instalar no celular, abra o endereço e toque em "Instalar app" (no iPhone: Compartilhar > Adicionar à Tela de Início).\n\nEscola Lumen`).then(()=>{$('copy').textContent='Copiado!'})};
}
async function act(id,action,extra={}){const u=USERS.find(x=>x.id===id);
 try{const j=await api('/api/admin/users/'+encodeURIComponent(id),{method:'PATCH',body:{action,...extra}});Object.assign(u,j.user);view(j.tempPassword?{title:'Senha redefinida',user:j.user,pw:j.tempPassword}:null)}catch(er){if(er.message!=='auth')alertBox(er.message)}}
function alertBox(m){const d=document.createElement('div');d.className='card';d.setAttribute('role','alert');d.style.cssText='position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9;border-color:var(--bad)';d.textContent=m;document.body.appendChild(d);setTimeout(()=>d.remove(),4000)}
document.addEventListener('click',async e=>{
 const pe=e.target.closest('[data-pe]');if(pe){document.getElementById('pr-'+pe.dataset.pe).classList.toggle('hidden');return}
 const ps=e.target.closest('[data-period]');if(ps){const id=ps.dataset.period;act(id,'period',{from:document.getElementById('pf-'+id).value,until:document.getElementById('pu-'+id).value});return}
 const kb=e.target.closest('[data-kids]');if(kb){const id=kb.dataset.kids,row=document.getElementById('kr-'+id);row.classList.toggle('hidden');if(!row.classList.contains('hidden'))kidsView(id,document.getElementById('kc-'+id));return}
 const b=e.target.closest('[data-a]');if(b){if(b.dataset.a==='block'&&!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmar bloqueio';return}if(b.dataset.a==='reset'&&!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmar nova senha';return}act(b.dataset.id,b.dataset.a);return}
 const d=e.target.closest('[data-del]');if(d){if(!d.dataset.ok){d.dataset.ok=1;d.textContent='Excluir conta e dados das crianças?';return}
  try{await api('/api/admin/users/'+encodeURIComponent(d.dataset.del),{method:'DELETE'});USERS=USERS.filter(u=>u.id!==d.dataset.del);view()}catch(er){if(er.message!=='auth')alertBox(er.message)}}
});
document.addEventListener('change',async e=>{
 if(e.target.id==='nd'&&e.target.value){$('nuntil').value=addD($('nfrom').value||ymd(new Date()),+e.target.value-1);return}
 const cd=e.target.closest('[data-cd]');if(cd){const id=cd.dataset.cd,days=[...document.querySelectorAll(`[data-cd="${CSS.escape(id)}"]:checked`)].map(x=>+x.value);
  try{await api('/api/admin/kids/'+encodeURIComponent(id),{method:'PATCH',body:{classDays:days}});cd.parentElement.style.borderColor='var(--ok)';setTimeout(()=>cd.parentElement.style.borderColor='',800)}catch(er){if(er.message!=='auth')alertBox(er.message)}return}const r=e.target.dataset.renew;if(r&&e.target.value)act(r,'renew',{days:+e.target.value})});
$('chpw').onclick=()=>pwView(false);
$('out').onclick=async()=>{try{await api('/api/auth/logout',{method:'POST',body:{}})}catch{}loginView('')};
{const t=new URLSearchParams(location.search).get('reset');if(t)resetView(t);else load().catch(()=>{});}
}
