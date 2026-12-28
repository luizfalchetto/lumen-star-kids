# Lumen Star Kids — Escola Lumen

Desenvolvido por Stella Maris Technology.

Programa de inglês de 10 meses (300 dias, uma constelação por mês) para crianças de 4 a 12 anos, instalável no celular e no PC (PWA), com:
- contas cadastradas por você no painel **/admin** (validade do plano, bloquear, renovar, nova senha, excluir);
- **uma sessão por vez**: ao entrar num aparelho novo, o anterior é desconectado com aviso;
- perfis das crianças, progresso salvo no servidor, IA (historinha, conversa e relatório) rodando no servidor com limite diário por conta;
- LGPD: consentimento do responsável por perfil, Política de Privacidade (/privacidade) e Termos (/termos).

## Publicar no Vercel (primeira vez)

No seu computador (precisa do Node 20+):

```bash
cd lumen-star-kids  # ou clone: git clone https://github.com/luizfalchetto/lumen-star-kids
npm install
npx vercel login
npx vercel --prod
```
Responda: *Set up and deploy?* → **Y** · escopo → sua conta · *Link to existing project?* → **N** · nome → **lumen-star-kids** · pasta → **./** · *Modify settings?* → **N**.

Depois, no painel do Vercel (vercel.com → projeto lumen-star-kids):

1. **Storage → Create Database → Neon (Postgres) → plano Free → Connect** ao projeto (todas as environments). Isso cria `DATABASE_URL` e `DATABASE_URL_UNPOOLED` sozinho.
2. **Settings → Environment Variables**, adicione (Production e Preview):
   - `ADMIN_EMAIL` — e-mail da administração da Escola Lumen
   - `ADMIN_INITIAL_PASSWORD` — senha provisória do primeiro acesso (marque como *Sensitive*); a troca é obrigatória no primeiro login
   - `ANTHROPIC_API_KEY` — chave criada em console.anthropic.com (marque como *Sensitive*)
   - `SUPPORT_CONTACT` — ex.: `WhatsApp (22) 9xxxx-xxxx`
3. **Deployments → ⋯ no último → Redeploy.** As tabelas do banco são criadas sozinhas.
4. Abra `https://SEU-DOMINIO/admin`, entre com o ADMIN_EMAIL e a senha provisória, crie a senha definitiva e cadastre o primeiro cliente.

## Como funciona a venda
- No /admin você cria a conta (nome, e-mail, plano de 7/30/90/365 dias). Aparece uma **senha provisória** e um botão **Copiar mensagem** pronto para mandar no WhatsApp.
- No primeiro acesso o cliente troca a senha. Quando o plano vence, o app trava (o progresso fica guardado) até você **Renovar**.
- O cobrança fica por sua conta (ex.: Pix); depois dá para integrar Mercado Pago/Stripe.

## Antes de vender
- Preencha o **CNPJ** e o **e-mail de contato** em `public/privacidade.html` e `public/termos.html` (estão marcados com [preencher]). Vale uma revisão de um advogado, por ser app infantil.
- Na Anthropic, defina um limite mensal de gasto (console.anthropic.com → Billing → Limits).

## Rodar localmente
Copie `.env.example` para `.env.local`, preencha `DATABASE_URL` (qualquer Postgres) e rode `npm install && npm run dev`.

---
Publicado no Vercel a partir do GitHub (branch main): cada envio para o main gera uma nova versão no ar.

## Segurança

- **Senhas:** guardadas só como hash bcrypt. Mínimo de 8 caracteres para famílias e 10 para a administração, com letras e números; senhas comuns, repetitivas ou que contenham o e-mail são recusadas.
- **Primeiro acesso:** senha provisória obrigatoriamente trocada (famílias e administração). Ao trocar a senha, o token da sessão é renovado.
- **Sessão única por conta:** entrar em outro aparelho derruba o anterior. Sessão da administração expira em 12 h; das famílias, em 30 dias.
- **Cookie de sessão:** `__Host-`, HttpOnly, Secure, SameSite=Strict.
- **Força bruta:** bloqueio da conta por 15 min após 5 senhas erradas + limite por IP (10 logins/15 min para famílias, 5 para a administração).
- **Limites de uso:** IA por conta/dia e por IP/hora; criação de perfis e salvamentos limitados por conta.
- **Requisições:** só JSON do próprio site (Origin e Sec-Fetch-Site contra CSRF); corpo limitado a 512 KB; SQL sempre parametrizado; texto de usuário/IA sempre escapado.
- **Cabeçalhos:** Content-Security-Policy restritiva, HSTS, X-Frame-Options DENY, COOP/CORP, Permissions-Policy; painel e API fora dos buscadores.
- **Isolamento:** cada família só acessa os próprios perfis; o painel exige administrador com senha já trocada.
- **Auditoria:** entradas no painel, tentativas recusadas e ações nas contas ficam registradas (painel → "Atividade e segurança"). IPs guardados só como hash.
- **Dependências:** Next.js e React em versões corrigidas; `postcss` fixado (`npm audit`: 0 vulnerabilidades).
