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
 <p class="err" id="le" role="alert"></p><button class="btn gold" style="width:100%">Entrar</button></form></div>`;
 $('lf').onsubmit=async e=>{e.preventDefault();$('le').textContent='';try{const j=await api('/api/admin/login',{method:'POST',body:{email:$('ae').value,password:$('ap').value},login:true});if(j.mustChangePwd)pwView(true);else load()}catch(er){$('le').textContent=er.message}}}
function pwView(first){$('out').classList.remove('hidden');
 $('main').innerHTML=`<div class="card auth"><h1>${first?'Crie sua senha':'Trocar senha'}</h1><p class="mut">${first?'Primeiro acesso: por segurança, troque a senha provisória antes de continuar. ':''}Use 10 caracteres ou mais, com letras e números, sem sequências óbvias.</p>
 <form id="pf"><label for="p0">Senha atual${first?' (a provisória)':''}</label><input id="p0" type="password" autocomplete="current-password" required>
 <label for="p1" style="margin-top:10px">Nova senha</label><input id="p1" type="password" autocomplete="new-password" required minlength="10">
 <label for="p2" style="margin-top:10px">Repita a nova senha</label><input id="p2" type="password" autocomplete="new-password" required minlength="10">
 <p class="err" id="pe" role="alert"></p><button class="btn gold" style="width:100%">Salvar nova senha</button></form>${first?'':'<p><button class="btn ghost" id="pb">Voltar</button></p>'}</div>`;
 if(!first)$('pb').onclick=()=>view();
 $('pf').onsubmit=async e=>{e.preventDefault();$('pe').textContent='';if($('p1').value!==$('p2').value){$('pe').textContent='As senhas novas não são iguais.';return}
  try{await api('/api/auth/password',{method:'POST',body:{current:$('p0').value,password:$('p1').value},login:true});load()}catch(er){$('pe').textContent=er.message}}}
const ACTIONS={admin_login:'Entrada no painel',admin_login_failed:'Tentativa de entrada recusada',admin_password_changed:'Senha da administração trocada',client_created:'Conta criada',client_renew:'Plano renovado',client_block:'Conta bloqueada',client_unblock:'Conta desbloqueada',client_logout:'Sessão derrubada',client_reset:'Nova senha gerada',client_edit:'Conta editada',client_deleted:'Conta excluída'};
async function loadAudit(){const el=document.getElementById('audit');if(!el)return;try{const ev=(await api('/api/admin/audit')).events;
 el.innerHTML=ev.length?`<table><thead><tr><th>Quando</th><th>O quê</th><th>Conta</th><th>Detalhe</th></tr></thead><tbody>${ev.map(x=>`<tr${x.action==='admin_login_failed'?' style="color:var(--bad)"':''}><td data-l="Quando">${esc(new Date(x.at).toLocaleString('pt-BR'))}</td><td data-l="O quê">${esc(ACTIONS[x.action]||x.action)}</td><td data-l="Conta">${esc(x.target||'')}</td><td data-l="Detalhe">${esc(x.detail||'')}</td></tr>`).join('')}</tbody></table>`:'<p class="mut">Nada registrado ainda.</p>'}catch{}}
async function load(){try{USERS=(await api('/api/admin/users')).users}catch{return}$('out').classList.remove('hidden');$('chpw').classList.remove('hidden');view()}
function status(u){if(!u.active)return'<span class="tag t-bad">Bloqueada</span>';if(u.planUntil&&new Date(u.planUntil)<new Date())return'<span class="tag t-bad">Plano vencido</span>';
 if(u.planUntil&&new Date(u.planUntil)-new Date()<7*864e5)return'<span class="tag t-warn">Vence em breve</span>';return'<span class="tag t-ok">Ativa</span>'}
function view(created){
 const now=Date.now(),active=USERS.filter(u=>u.active&&(!u.planUntil||new Date(u.planUntil)>now)).length,online=USERS.filter(u=>u.session&&now-new Date(u.session.lastSeen)<5*6e4).length,soon=USERS.filter(u=>u.active&&u.planUntil&&new Date(u.planUntil)>now&&new Date(u.planUntil)-now<7*864e5).length;
 const list=USERS.filter(u=>!filter||(u.name+' '+u.email).toLowerCase().includes(filter));
 $('main').innerHTML=`
 <div class="card"><div class="stats"><div><b>${USERS.length}</b><span class="mut">contas</span></div><div><b>${active}</b><span class="mut">ativas</span></div><div><b>${soon}</b><span class="mut">vencem em 7 dias</span></div><div><b>${online}</b><span class="mut">usando agora</span></div></div></div>
 ${created?`<div class="card" style="border-color:var(--gold)" role="status"><h2>${esc(created.title)}</h2><p>Envie estes dados ao responsável <b>${esc(created.user.name)}</b>. A senha aparece só agora; no primeiro acesso ele cria uma senha própria.</p>
  <p>Endereço: <b>${esc(location.origin)}</b><br>E-mail: <b>${esc(created.user.email)}</b><br>Senha provisória: <span class="pw">${esc(created.pw)}</span></p>
  <button class="btn ghost" id="copy">Copiar mensagem</button></div>`:''}
 <div class="card"><h2>Cadastrar cliente</h2><form id="nf" class="grid">
  <div><label for="nn">Nome do responsável</label><input id="nn" required maxlength="80"></div>
  <div><label for="ne">E-mail</label><input id="ne" type="email" required maxlength="160"></div>
  <div><label for="nd">Plano</label><select id="nd"><option value="7">Teste · 7 dias</option><option value="30" selected>Mensal · 30 dias</option><option value="90">Trimestral · 90 dias</option><option value="365">Anual · 365 dias</option></select></div>
  <div><label for="no">Observação (opcional)</label><input id="no" maxlength="300" placeholder="Ex.: pagou via Pix"></div>
  <div><button class="btn gold" style="width:100%">Criar conta</button></div></form><p class="err" id="ne2" role="alert"></p></div>
 <div class="card"><div class="bar" style="padding:0 0 8px"><h2 style="margin:0">Clientes</h2><span class="sp"></span><input id="fl" placeholder="Buscar nome ou e-mail" style="max-width:260px" value="${esc(filter)}"></div>
 <table><thead><tr><th>Cliente</th><th>Situação</th><th>Plano até</th><th>Sessão</th><th>Perfis</th><th>Ações</th></tr></thead><tbody>
 ${list.map(u=>`<tr><td><b>${esc(u.name)}</b><div class="mut">${esc(u.email)}</div>${u.notes?`<div class="mut">${esc(u.notes)}</div>`:''}</td>
  <td data-l="Situação">${status(u)}${u.mustChangePwd?'<div class="mut">Ainda não trocou a senha</div>':''}</td>
  <td data-l="Plano até">${fmt(u.planUntil)}</td>
  <td data-l="Sessão">${u.session?`${esc(device(u.session.device))} · ${ago(u.session.lastSeen)}`:'<span class="mut">desconectado</span>'}</td>
  <td data-l="Perfis">${u.kids} · IA hoje: ${u.aiToday}</td>
  <td><div class="acts">
   <select data-renew="${esc(u.id)}" aria-label="Renovar plano"><option value="">Renovar…</option><option value="30">+30 dias</option><option value="90">+90 dias</option><option value="365">+365 dias</option></select>
   ${u.session?`<button class="btn ghost" data-a="logout" data-id="${esc(u.id)}">Derrubar sessão</button>`:''}
   <button class="btn ghost" data-a="reset" data-id="${esc(u.id)}">Nova senha</button>
   ${u.active?`<button class="btn ghost" data-a="block" data-id="${esc(u.id)}">Bloquear</button>`:`<button class="btn ghost" data-a="unblock" data-id="${esc(u.id)}">Desbloquear</button>`}
   <button class="btn bad" data-del="${esc(u.id)}">Excluir</button></div></td></tr>`).join('')||'<tr><td colspan="6" class="mut">Nenhum cliente ainda.</td></tr>'}
 </tbody></table></div>
 <details class="card"><summary style="cursor:pointer;font-weight:700;min-height:32px">Atividade e segurança (últimos 100 registros)</summary><p class="mut">Entradas no painel, tentativas recusadas e ações nas contas. Tentativas recusadas em vermelho.</p><div id="audit"><p class="mut">Carregando…</p></div></details>`;
 loadAudit();
 $('nf').onsubmit=async e=>{e.preventDefault();$('ne2').textContent='';try{const j=await api('/api/admin/users',{method:'POST',body:{name:$('nn').value,email:$('ne').value,days:+$('nd').value,notes:$('no').value}});USERS.unshift(j.user);view({title:'Conta criada',user:j.user,pw:j.tempPassword})}catch(er){if(er.message!=='auth')$('ne2').textContent=er.message}};
 $('fl').oninput=e=>{filter=e.target.value.toLowerCase();const p=e.target.selectionStart;view();$('fl').focus();$('fl').setSelectionRange(p,p)};
 if(created)$('copy').onclick=()=>{navigator.clipboard.writeText(`Olá, ${created.user.name}! Seu acesso ao Lumen Star Kids está pronto.\n\nEndereço: ${location.origin}\nE-mail: ${created.user.email}\nSenha provisória: ${created.pw}\n\nNo primeiro acesso você vai criar sua própria senha. Para instalar no celular, abra o endereço e toque em "Instalar app" (no iPhone: Compartilhar > Adicionar à Tela de Início).\n\nEscola Lumen`).then(()=>{$('copy').textContent='Copiado!'})};
}
async function act(id,action,extra={}){const u=USERS.find(x=>x.id===id);
 try{const j=await api('/api/admin/users/'+encodeURIComponent(id),{method:'PATCH',body:{action,...extra}});Object.assign(u,j.user);view(j.tempPassword?{title:'Senha redefinida',user:j.user,pw:j.tempPassword}:null)}catch(er){if(er.message!=='auth')alertBox(er.message)}}
function alertBox(m){const d=document.createElement('div');d.className='card';d.setAttribute('role','alert');d.style.cssText='position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9;border-color:var(--bad)';d.textContent=m;document.body.appendChild(d);setTimeout(()=>d.remove(),4000)}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]');if(b){if(b.dataset.a==='block'&&!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmar bloqueio';return}if(b.dataset.a==='reset'&&!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmar nova senha';return}act(b.dataset.id,b.dataset.a);return}
 const d=e.target.closest('[data-del]');if(d){if(!d.dataset.ok){d.dataset.ok=1;d.textContent='Excluir conta e dados das crianças?';return}
  try{await api('/api/admin/users/'+encodeURIComponent(d.dataset.del),{method:'DELETE'});USERS=USERS.filter(u=>u.id!==d.dataset.del);view()}catch(er){if(er.message!=='auth')alertBox(er.message)}}
});
document.addEventListener('change',e=>{const r=e.target.dataset.renew;if(r&&e.target.value)act(r,'renew',{days:+e.target.value})});
$('chpw').onclick=()=>pwView(false);
$('out').onclick=async()=>{try{await api('/api/auth/logout',{method:'POST',body:{}})}catch{}loginView('')};
load().catch(()=>{});
}
