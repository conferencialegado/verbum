/* Verbum · conta com e-mail e senha, perfil (nome, foto, bio) e central de avisos. */
const AUTH = {
  async call(action, payload) {
    const res = await fetch(`${G.base()}/a/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(out.error || 'Não consegui entrar. Confira a internet.'), { status: res.status });
    return out;
  },
  logged: () => !!(data.account && data.account.login),
};


const CONTACT = (window.VERBUM_CONFIG && VERBUM_CONFIG.contactEmail) || '';
const fmtCode = c => String(c || '').replace(/(.{4})(?=.)/g, '$1-');
function codeHtml(code, gateMode) {
  return `
    <div class="au-card au-code">
      <div class="au-key">🔑</div>
      <h1>Seu código de recuperação</h1>
      <p>Se um dia você esquecer a senha, é com este código que você cria uma nova. <b>Anote ou tire um print</b> e guarde num lugar seguro.</p>
      <div class="au-codebox">${esc(fmtCode(code))}</div>
      <button class="pv-btn ghost" data-au="code-copy">Copiar código</button>
      <button class="pv-btn accent" data-au="${gateMode ? 'code-done' : 'close-code'}">Já guardei</button>
    </div>`;
}
const PRIVACY = `
  <h2>Termos de uso e Política de Privacidade</h2>
  <p><b>O que é o Verbum.</b> Um app gratuito para pastores e líderes cristãos: Bíblia, esboços, agenda, devocionais, conversas e mural.</p>
  <p><b>Quais dados guardamos.</b> Seu nome, nome de usuário, e-mail, celular, foto e bio; sua senha guardada de forma protegida (nunca em texto aberto); sua agenda, esboços, anotações e progresso nos devocionais (cópia de segurança); mensagens, grupos, amizades e publicações do mural; a inscrição de notificações do aparelho.</p>
  <p><b>Para que usamos.</b> Somente para o app funcionar: entrar na sua conta, levar seus dados para outro aparelho, entregar mensagens e lembretes. Não vendemos nem compartilhamos seus dados com anunciantes.</p>
  <p><b>Onde ficam.</b> Nos servidores da Cloudflare. O app fica no GitHub Pages. Quando você pergunta algo ao Lumen, um resumo da sua agenda, esboços e conversas é enviado à IA da Cloudflare só para gerar a resposta, sem ser guardado por ela.</p>
  <p><b>Responsável pelo Verbum.</b> A equipe responsável pelo app tem acesso ao cadastro (nome, nome de usuário, e-mail e celular) para administrar as contas e entrar em contato sobre o Verbum. Agenda, esboços, anotações e mensagens não fazem parte desse cadastro.</p>
  <p><b>Quem vê o quê.</b> Agenda, esboços e anotações: só você. Mensagens: as pessoas da conversa ou do grupo. Mural: seus amigos no Verbum.</p>
  <p><b>Seus direitos (LGPD).</b> Você pode ver e corrigir seus dados no Perfil e excluir sua conta a qualquer momento em Perfil → Excluir minha conta, o que apaga seu perfil, publicações e cópia de segurança. Mensagens que você enviou em grupos podem continuar visíveis para os outros participantes.</p>
  <p><b>Boa convivência.</b> Não publique conteúdo ofensivo, ilegal ou que não seja seu. Contas que fizerem isso podem ser removidas. Textos de devocionais publicados por autores precisam ter autorização.</p>
  <p><b>Contato.</b> ${CONTACT ? `Dúvidas sobre privacidade: <b>${CONTACT}</b>.` : 'Dúvidas sobre privacidade: fale com o responsável pelo Verbum.'}</p>`;
const privBox = document.createElement('div');
privBox.className = 'au-sheet au-priv';
privBox.hidden = true;
document.body.appendChild(privBox);
function openPrivacy() { privBox.hidden = false; privBox.innerHTML = `<section class="au-prof"><header><b>Privacidade</b><button data-au="pclose" aria-label="Fechar">✕</button></header><div class="au-ptext">${PRIVACY}</div></section>`; }
privBox.addEventListener('click', e => { if (e.target === privBox || e.target.closest('[data-au=pclose]')) { privBox.hidden = true; privBox.innerHTML = ''; } });
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }

// ---------- Tela de entrada ----------
const gate = document.createElement('div');
gate.className = 'au-gate';
gate.hidden = true;
document.body.appendChild(gate);
const AS = { mode: 'welcome', err: '', busy: false };

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
const ROLES = ['Pastor(a)', 'Pastor(a) auxiliar', 'Líder', 'Missionário(a)', 'Evangelista', 'Diácono / Diaconisa', 'Presbítero', 'Membro', 'Outro'];
const fmtTel = t => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : t; };
// Nome de usuário: minúsculas, sem acento e sem espaço, enquanto digita
const cleanUser = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^@+/, '').replace(/\s+/g, '.').replace(/[^a-z0-9._]/g, '').slice(0, 20);
const LOGO = '<div class="au-logo"><svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#f97316"/><path d="M24 16c-3.2-2.6-7.4-3.2-11.5-2.2v19.4c4.1-1 8.3-.4 11.5 2.2 3.2-2.6 7.4-3.2 11.5-2.2V13.8C31.4 12.8 27.2 13.4 24 16z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 16v19.4" stroke="#fff" stroke-width="2.4"/></svg></div>';
function gateHtml() {
  const demo = G.base() === 'demo:';
  const su = AS.mode === 'signup';
  if (AS.code) return codeHtml(AS.code, true);
  if (AS.mode === 'complete') {
    const acc = data.account || {};
    const f = AS.cf || {};
    const val = (k, d = '') => esc(f[k] !== undefined ? f[k] : d);
    return `
    <div class="au-card au-complete">
      <div class="au-key">✍️</div>
      <h1>Complete seu cadastro</h1>
      <p>Falta pouco! Esses dados ajudam seus amigos a te encontrarem e a equipe do Verbum a falar com você.</p>
      <form id="au-form" autocomplete="on">
        <label>Nome completo<input id="cf-name" autocomplete="name" placeholder="Ex.: Pr. Wesley Santos" value="${val('name', profile().name && profile().name !== acc.username ? profile().name : '')}"></label>
        <label>Celular (WhatsApp)<input id="cf-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(51) 99999-8888" value="${val('phone', acc.phone ? fmtTel(acc.phone) : '')}"></label>
        <div class="au-two">
          <label>Cidade<input id="cf-city" autocomplete="address-level2" placeholder="Campo Bom" value="${val('city', acc.city)}"></label>
          <label>Estado<select id="cf-state"><option value="">UF</option>${UFS.map(u => `<option ${(f.state || acc.state) === u ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
        </div>
        <label>Igreja <small>(opcional)</small><input id="cf-church" autocomplete="organization" placeholder="Ex.: Mevam Campo Bom" value="${val('church', acc.church)}"></label>
        <label>Função <small>(opcional)</small><select id="cf-role"><option value="">Escolha</option>${ROLES.map(r => `<option ${(f.role || acc.role) === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
        <label>Endereço <small>(opcional)</small><input id="cf-address" autocomplete="street-address" placeholder="Rua, número, bairro" value="${val('address', acc.address)}"></label>
        ${AS.err ? `<div class="au-err">${esc(AS.err)}</div>` : ''}
        <button class="au-primary" type="submit" ${AS.busy ? "disabled" : ""}>${AS.busy ? "Salvando…" : "Salvar e começar"}</button>
      </form>
    </div>`;
  }
  if (AS.mode === 'forgot') return `
    <div class="au-card">
      <button class="au-back" data-au="to-login" aria-label="Voltar"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <h1>Esqueci minha senha</h1>
      ${AS.sent ? `<p>Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira sua caixa de entrada e o spam.</p>
        <button class="au-primary" data-au="to-login">Voltar para Entrar</button>`
      : `<p>Digite seu e-mail ou @usuário. Vamos enviar um link para você criar uma nova senha.</p>
      <form id="au-form" novalidate>
        <label>E-mail ou nome de usuário<input id="au-login" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="voce@email.com ou @usuario" value="${esc(AS.login || '')}"></label>
        ${AS.err ? `<div class="au-err">${esc(AS.err)}</div>` : ''}
        <button class="au-primary" type="submit" ${AS.busy ? 'disabled' : ''}>${AS.busy ? 'Enviando…' : 'Enviar link'}</button>
      </form>`}
      <button class="au-switch" data-au="to-code">Tenho o <b>código de recuperação</b></button>
    </div>`;
  if (AS.mode === 'newpass') return `
    <div class="au-card">
      <h1>Criar nova senha</h1>
      <p>Para a conta ${esc(AS.login || '')}.</p>
      <form id="au-form" novalidate>
        <label>Nova senha<span class="au-pw"><input id="au-pass" type="password" autocomplete="new-password" placeholder="Pelo menos 6 caracteres"><button type="button" data-au="eye" aria-label="Mostrar senha">Mostrar</button></span></label>
        ${AS.err ? `<div class="au-err">${esc(AS.err)}</div>` : ''}
        <button class="au-primary" type="submit" ${AS.busy ? 'disabled' : ''}>${AS.busy ? 'Salvando…' : 'Salvar e entrar'}</button>
      </form>
    </div>`;
  if (AS.mode === 'reset') return `
    <div class="au-card">
      <h1>Criar nova senha</h1>
      <p>Use o <b>código de recuperação</b> que o Verbum mostrou quando você criou a conta (fica também em Perfil → Código de recuperação, no aparelho onde você já entrou).</p>
      <form id="au-form" autocomplete="on">
        <label>E-mail ou nome de usuário<input id="au-login" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="voce@email.com ou @usuario" value="${esc(AS.login || '')}"></label>
        <label>Código de recuperação<input id="au-code" autocapitalize="characters" autocomplete="one-time-code" placeholder="XXXX-XXXX-XXXX"></label>
        <label>Nova senha<input id="au-pass" type="password" autocomplete="new-password" placeholder="Pelo menos 6 caracteres"></label>
        ${AS.err ? `<div class="au-err">${esc(AS.err)}</div>` : ''}
        <button class="au-primary" type="submit" ${AS.busy ? "disabled" : ""}>${AS.busy ? "Aguarde…" : "Salvar nova senha e entrar"}</button>
      </form>
      <p class="au-fine">Perdeu o código? Peça ajuda ao responsável pelo Verbum${CONTACT ? ` em <b>${esc(CONTACT)}</b>` : ''}.</p>
      <button class="au-switch" data-au="to-login">← Voltar para <b>Entrar</b></button>
    </div>`;
  if (AS.mode === 'welcome') return `
    <div class="au-card au-welcome">
      <div class="au-hero">
        ${LOGO}
        <h1>Verbum</h1>
        <p>A Palavra, seus esboços e sua igreja<br>num só lugar.</p>
      </div>
      <div class="au-actions">
        ${demo ? '<div class="au-demo">Demonstração: use qualquer e-mail e senha.</div>' : ''}
        <button class="au-primary" data-au="to-login">Entrar</button>
        <button class="au-secondary" data-au="to-signup">Criar conta</button>
        <p class="au-fine">Ao continuar, você concorda com os <button class="au-inline" data-au="privacy">Termos e a Privacidade</button>.</p>
      </div>
    </div>`;
  return `
    <div class="au-card">
      <button class="au-back" data-au="to-welcome" aria-label="Voltar"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <h1>${su ? 'Criar conta' : 'Bem-vindo de volta'}</h1>
      <p>${su ? 'E-mail, nome de usuário e senha. Só isso.' : 'Entre com seu e-mail ou @usuário.'}</p>
      ${demo ? '<div class="au-demo">Demonstração: use qualquer e-mail e senha.</div>' : ''}
      <form id="au-form" autocomplete="on" novalidate>
        ${su ? `<label>E-mail<input id="au-login" type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="voce@email.com" value="${esc(AS.login || '')}"></label>
        <label>Nome de usuário<span class="au-at"><i>@</i><input id="au-user" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="prwesley" value="${esc(AS.user || '')}"></span><small class="au-hint" id="au-uhint">${AS.uhint || 'É como seus amigos vão te encontrar.'}</small></label>`
        : `<label>E-mail ou nome de usuário<input id="au-login" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="voce@email.com ou @usuario" value="${esc(AS.login || '')}"></label>`}
        <label>Senha<span class="au-pw"><input id="au-pass" type="password" autocomplete="${su ? 'new-password' : 'current-password'}" placeholder="${su ? 'Pelo menos 6 caracteres' : 'Sua senha'}"><button type="button" data-au="eye" aria-label="Mostrar senha">Mostrar</button></span></label>
        ${AS.err ? `<div class="au-err">${esc(AS.err)}${AS.errLogin ? ' <button type="button" class="au-inline" data-au="to-login">Entrar</button>' : ''}</div>` : ''}
        <button class="au-primary" type="submit" ${AS.busy ? 'disabled' : ''}>${AS.busy ? 'Aguarde…' : su ? 'Criar conta' : 'Entrar'}</button>
      </form>
      ${su ? '<button class="au-switch" data-au="to-login">Já tem conta? <b>Entrar</b></button>' : `<button class="au-switch" data-au="forgot">Esqueci minha senha</button>
      <button class="au-switch" data-au="to-signup">Não tem conta? <b>Criar conta</b></button>`}
    </div>`;
}
function showGate() { gate.hidden = false; gate.innerHTML = gateHtml(); document.body.classList.add('au-on'); }
function hideGate() { gate.hidden = true; gate.innerHTML = ''; document.body.classList.remove('au-on'); }

gate.addEventListener('click', async e => {
  const b = e.target.closest('[data-au]');
  if (!b) return;
  const a = b.dataset.au;
  if (a === 'switch' || a === 'to-signup') { AS.mode = 'signup'; AS.err = ''; AS.errLogin = false; showGate(); }
  else if (a === 'to-welcome') { AS.mode = 'welcome'; AS.err = ''; AS.errLogin = false; showGate(); }
  else if (a === 'eye') { const i = document.getElementById('au-pass'); i.type = i.type === 'password' ? 'text' : 'password'; }
  else if (a === 'forgot') { AS.mode = 'forgot'; AS.sent = false; AS.err = ''; showGate(); }
  else if (a === 'to-code') { AS.mode = 'reset'; AS.err = ''; showGate(); }
  else if (a === 'to-login') { AS.mode = 'login'; AS.err = ''; AS.errLogin = false; showGate(); }
  else if (a === 'privacy') openPrivacy();
  else if (a === 'code-copy') { b.textContent = (await copyText(fmtCode(AS.code))) ? 'Copiado ✓' : 'Anote o código acima'; }
  else if (a === 'code-done') { AS.code = ''; hideGate(); render(); }
});
// Confere se o @usuário está livre enquanto a pessoa digita
let userTimer = null;
gate.addEventListener('input', e => {
  if (e.target.id !== 'au-user') return;
  const c = cleanUser(e.target.value);
  if (c !== e.target.value) e.target.value = c;
  AS.user = c;
  const hint = document.getElementById('au-uhint');
  clearTimeout(userTimer);
  if (!hint) return;
  if (c.length < 3) { hint.textContent = 'Pelo menos 3 letras ou números.'; hint.className = 'au-hint'; return; }
  hint.textContent = 'Conferindo…'; hint.className = 'au-hint';
  userTimer = setTimeout(async () => {
    try {
      const o = G.base() === 'demo:' ? { valid: true, free: true } : await AUTH.call('check', { username: c });
      if (AS.user !== c) return;
      hint.textContent = !o.valid ? 'Comece e termine com letra ou número.' : o.free ? `✓ @${c} está disponível` : `@${c} já existe. Tente outro.`;
      hint.className = `au-hint ${o.valid && o.free ? 'ok' : 'bad'}`;
      AS.uhint = hint.textContent;
    } catch { hint.textContent = ''; }
  }, 350);
});
gate.addEventListener('submit', async e => {
  e.preventDefault();
  if (AS.mode === 'forgot') {
    const login = document.getElementById('au-login').value.trim().replace(/^@/, '');
    AS.login = login;
    if (!login) { AS.err = 'Digite seu e-mail ou @usuário.'; showGate(); return; }
    AS.busy = true; AS.err = ''; showGate();
    try {
      const o = G.base() === 'demo:' ? { email: true } : await AUTH.call('forgot', { login });
      AS.busy = false;
      if (o.email) AS.sent = true; else { AS.mode = 'reset'; AS.err = 'O envio por e-mail ainda não está ativo. Use o código de recuperação.'; }
    } catch (err) { AS.busy = false; AS.err = /fetch|network|load failed/i.test(err.message) ? 'Sem conexão. Tente de novo.' : err.message; }
    showGate();
    return;
  }
  if (AS.mode === 'complete') {
    const g = id => ((document.getElementById(id) || {}).value || '').trim();
    const f = AS.cf = { name: g('cf-name'), phone: g('cf-phone'), city: g('cf-city'), state: g('cf-state'), church: g('cf-church'), role: g('cf-role'), address: g('cf-address') };
    if (f.name.length < 2) { AS.err = 'Escreva seu nome.'; showGate(); return; }
    if (f.phone.replace(/\D/g, '').length < 10) { AS.err = 'Digite seu celular com DDD, ex.: (51) 99999-8888.'; showGate(); return; }
    if (f.city.length < 2) { AS.err = 'Escreva sua cidade.'; showGate(); return; }
    if (!f.state) { AS.err = 'Escolha seu estado.'; showGate(); return; }
    AS.busy = true; AS.err = ''; showGate();
    try {
      const o = await U.call('complete', f);
      const acc = data.account;
      Object.assign(acc, o.account || {}, { complete: true });
      const p = profile(); p.name = o.name || f.name; acc.regName = p.name;
      save(); AS.busy = false; AS.cf = null;
      if (acc.recovery && !acc.codeSeen) { acc.codeSeen = true; save(); AS.code = acc.recovery; showGate(); render(); return; }
      hideGate(); render();
    } catch (err) { AS.busy = false; AS.err = err.message; showGate(); }
    return;
  }
  const login = AS.mode === 'newpass' ? AS.login : document.getElementById('au-login').value.trim();
  const password = document.getElementById('au-pass').value;
  const nameEl = document.getElementById('au-name');
  const name = nameEl ? nameEl.value.trim() : '';
  AS.login = login;
  const user = cleanUser((document.getElementById('au-user') || {}).value || '');
  if (AS.mode === 'signup') AS.user = user;
  AS.errLogin = false;
  if (AS.mode === 'signup' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)) { AS.err = 'Confira o e-mail: parece incompleto.'; showGate(); return; }
  if (AS.mode === 'signup' && !/^[a-z0-9](?:[a-z0-9._]{1,18})[a-z0-9]$/.test(user)) { AS.err = 'O nome de usuário precisa ter de 3 a 20 letras ou números (pode usar . e _ no meio).'; showGate(); return; }
  if (password.length < 6) { AS.err = 'A senha precisa ter pelo menos 6 caracteres.'; showGate(); return; }
  const codeEl = document.getElementById('au-code');
  AS.busy = true; AS.err = ''; showGate();
  try {
    const p = profile();
    const prevUid = (data.account || {}).uid;
    const out = AS.mode === 'signup'
      ? await AUTH.call('signup', { login, password, username: user, color: p.color, uid: (data.account || {}).uid, device: G.device() })
      : AS.mode === 'reset'
        ? await AUTH.call('reset', { login, password, code: codeEl ? codeEl.value : '' })
        : AS.mode === 'newpass'
        ? await AUTH.call('reset-link', { login, password, token: AS.token })
        : await AUTH.call('login', { login, password });
    // Outra pessoa entrando neste aparelho: não mistura os dados pessoais
    if (AS.mode !== 'signup' && data._cloud && data._cloud.uid && data._cloud.uid !== out.uid) await cloudLogout();
    try { localStorage.setItem('verbum:device', out.key); } catch { /* ignora */ }
    data.account = { uid: out.uid, login: login.toLowerCase().replace(/^@/, ''), registered: false, username: out.username || user || '', phone: out.phone || '' };
    if (name) p.name = name;
    save();
    U.me = null;
    // Traz o perfil da conta (importante ao entrar em outro aparelho)
    try {
      const acc = await U.call('me');
      if (acc.profile && (AS.mode !== 'signup' || out.adopted || !name)) {
        p.name = acc.profile.name; p.photo = acc.profile.photo || ''; p.bio = acc.profile.bio || ''; p.color = acc.profile.color || p.color;
      }
      data.account.registered = true; data.account.regName = p.name; data.account.regColor = p.color;
      if (acc.account) { const a2 = acc.account; Object.assign(data.account, { login: a2.email || data.account.login, username: a2.username || data.account.username, phone: a2.phone || '', city: a2.city || '', state: a2.state || '', church: a2.church || '', role: a2.role || '', address: a2.address || '' }); }
      save();
    } catch { /* segue com o que tem */ }
    await U.sync().catch(() => {});
    if (out.recovery) data.account.recovery = out.recovery;
    save();
    await cloudSync({ adopt: AS.mode === 'signup' || prevUid === out.uid }).catch(() => {});
    resubscribePush();
    AS.busy = false;
    // Conta nova ou cadastro incompleto: abre "Complete seu cadastro"
    if (!data.account.phone || !data.account.city) { AS.mode = 'complete'; AS.err = ''; AS.cf = null; showGate(); render(); return; }
    if (out.recovery) { data.account.codeSeen = true; save(); AS.code = out.recovery; showGate(); render(); return; }
    hideGate();
    render();
  } catch (err) {
    AS.busy = false;
    AS.err = /fetch|network|load failed/i.test(err.message) ? 'Sem conexão com o servidor. Confira a internet e tente de novo.' : err.message;
    AS.errLogin = /Já existe uma conta/.test(AS.err);
    showGate();
  }
});

// Depois de entrar, o aparelho passa a receber as notificações desta conta
async function resubscribePush() {
  try {
    if (!G.base() || G.base() === 'demo:' || !('serviceWorker' in navigator) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    await fetch(`${G.base()}/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device: G.device(), sub: sub.toJSON(), items: [] }) });
    if (window.VerbumPush) VerbumPush.sync();
  } catch { /* ignora */ }
}

// ---------- Perfil ----------
const sheet = document.createElement('div');
sheet.className = 'au-sheet';
sheet.hidden = true;
document.body.appendChild(sheet);
const PS = { msg: '', pw: false };
const COLORS = ['#f97316', '#ef4444', '#eab308', '#10b981', '#3b82f6', '#a855f7', '#ec4899', '#64748b'];

function profileHtml() {
  const p = profile();
  return `
    <section class="au-prof" role="dialog" aria-label="Seu perfil">
      <header><b>Seu perfil</b><button data-au="close" aria-label="Fechar">✕</button></header>
      <label class="au-photo">${avatar(p.name, p.color, 96, p.photo)}<span>Trocar foto</span><input type="file" accept="image/*" id="au-photo" hidden></label>
      ${p.photo ? '<button class="au-link" data-au="photo-del">Remover foto</button>' : ''}
      <label>Nome<input id="au-pname" value="${esc(p.name || '')}" maxlength="40"></label>
      <label>Sobre você<textarea id="au-bio" rows="2" maxlength="160" placeholder="Ex.: Pastor na Mevam Campo Bom · Conferência Legado">${esc(p.bio || '')}</textarea></label>
      <div class="au-colors">${COLORS.map(c => `<button data-au="color" data-c="${c}" style="--c:${c}" class="${p.color === c ? 'on' : ''}" aria-label="Cor"></button>`).join('')}</div>
      <button class="pv-btn accent" data-au="save">Salvar perfil</button>
      ${PS.msg ? `<p class="au-ok">${esc(PS.msg)}</p>` : ''}
      <div class="au-acc">
        <div><small>Conta</small><b>${esc((data.account || {}).login || '')}</b></div>
        <label>Nome de usuário<span class="au-at"><i>@</i><input id="au-uname" autocapitalize="none" spellcheck="false" placeholder="escolha um nome de usuário" value="${esc((data.account || {}).username || '')}"></span></label>
        ${PS.pw ? `
          <input id="au-old" type="password" placeholder="Senha atual" autocomplete="current-password">
          <input id="au-new" type="password" placeholder="Nova senha (mín. 6)" autocomplete="new-password">
          <button class="pv-btn ghost sm" data-au="pw-save">Salvar nova senha</button>` : '<button class="au-link" data-au="pw">Alterar senha</button>'}
        <div class="au-cloud"><span>☁️</span><small>${esc(cloudStatus())}</small><button class="au-link" data-au="cloud-now">Salvar agora</button></div>
        ${PS.rc ? `
          <input id="au-rpass" type="password" placeholder="Sua senha" autocomplete="current-password">
          <button class="pv-btn ghost sm" data-au="rc-new">Gerar novo código de recuperação</button>` : `<button class="au-link" data-au="rc">Código de recuperação${(data.account || {}).recovery ? '' : ' (gerar)'}</button>`}
        <button class="au-link" data-au="privacy">Privacidade e termos</button>
        <button class="au-link danger" data-au="logout">Sair da conta</button>
        ${PS.del ? `
          <div class="au-del"><b>Excluir conta para sempre?</b><small>Apaga seu perfil, amizades, publicações e a cópia na nuvem. Não dá para desfazer.</small>
          <input id="au-dpass" type="password" placeholder="Digite sua senha para confirmar" autocomplete="current-password">
          <button class="pv-btn sm au-danger" data-au="del-go">Excluir minha conta</button></div>` : '<button class="au-link danger" data-au="del" style="opacity:.7">Excluir minha conta</button>'}
      </div>
    </section>`;
}
function openProfile() { PS.msg = ''; PS.rc = false; PS.del = false; sheet.hidden = false; sheet.innerHTML = profileHtml(); }
function closeProfile() { sheet.hidden = true; sheet.innerHTML = ''; }

async function squarePhoto(file) {
  const url = URL.createObjectURL(file);
  const img = await loadImage(url);
  URL.revokeObjectURL(url);
  const s = Math.min(img.width, img.height);
  const c = document.createElement('canvas'); c.width = c.height = 320;
  c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 320, 320);
  return c.toDataURL('image/jpeg', 0.85);
}

sheet.addEventListener('click', async e => {
  if (e.target === sheet) { closeProfile(); return; }
  const b = e.target.closest('[data-au]');
  if (!b) return;
  const a = b.dataset.au;
  const p = profile();
  if (a === 'close') closeProfile();
  else if (a === 'color') { p.color = b.dataset.c; sheet.innerHTML = profileHtml(); }
  else if (a === 'save') {
    p.name = document.getElementById('au-pname').value.trim().slice(0, 40) || p.name;
    p.bio = document.getElementById('au-bio').value.trim().slice(0, 160);
    save();
    const un = ((document.getElementById('au-uname') || {}).value || '').trim().replace(/^@/, '').toLowerCase();
    if (un && un !== (data.account.username || '')) {
      try { const o = await U.call('username', { username: un }); data.account.username = o.username; save(); }
      catch (err) { PS.msg = err.message; sheet.innerHTML = profileHtml(); return; }
    }
    try { await U.call('register', { name: p.name, color: p.color, bio: p.bio }); data.account.regName = p.name; data.account.regColor = p.color; save(); PS.msg = 'Perfil salvo ✓'; }
    catch { PS.msg = 'Salvo neste aparelho. Confira a internet para atualizar no servidor.'; }
    sheet.innerHTML = profileHtml(); render();
  } else if (a === 'photo-del') {
    try { const out = await U.call('photo', { img: '' }); p.photo = out.profile.photo; save(); } catch { /* ignora */ }
    sheet.innerHTML = profileHtml(); render();
  } else if (a === 'pw') { PS.pw = true; sheet.innerHTML = profileHtml(); }
  else if (a === 'pw-save') {
    try { await AUTH.call('password', { login: data.account.login, password: document.getElementById('au-old').value, newPassword: document.getElementById('au-new').value }); PS.msg = 'Senha alterada ✓'; PS.pw = false; }
    catch (err) { PS.msg = err.message; }
    sheet.innerHTML = profileHtml();
  } else if (a === 'cloud-now') { PS.msg = ''; await cloudSync(); sheet.innerHTML = profileHtml(); }
  else if (a === 'privacy') openPrivacy();
  else if (a === 'rc') {
    if ((data.account || {}).recovery) { sheet.innerHTML = `<section class="au-prof">${codeHtml(data.account.recovery, false)}<button class="au-link" data-au="rc-renew" style="margin:10px auto;display:block">Gerar um código novo</button></section>`; }
    else { PS.rc = true; sheet.innerHTML = profileHtml(); }
  } else if (a === 'rc-renew') { PS.rc = true; sheet.innerHTML = profileHtml(); }
  else if (a === 'code-copy') { b.textContent = (await copyText(fmtCode(data.account.recovery))) ? 'Copiado ✓' : 'Anote o código acima'; }
  else if (a === 'close-code') { sheet.innerHTML = profileHtml(); }
  else if (a === 'rc-new') {
    try {
      const out = await AUTH.call('recovery', { login: data.account.login, password: document.getElementById('au-rpass').value });
      data.account.recovery = out.recovery; save(); PS.rc = false;
      sheet.innerHTML = `<section class="au-prof">${codeHtml(out.recovery, false)}</section>`;
    } catch (err) { PS.msg = err.message; sheet.innerHTML = profileHtml(); }
  } else if (a === 'del') { PS.del = true; sheet.innerHTML = profileHtml(); }
  else if (a === 'del-go') {
    const pass = document.getElementById('au-dpass').value;
    if (!confirm('Tem certeza? Sua conta será excluída para sempre.')) return;
    try {
      await AUTH.call('delete', { login: data.account.login, password: pass });
      data.account = null;
      await cloudLogout();
      data.groups = []; data.profile = { color: p.color }; save();
      try { localStorage.removeItem('verbum:device'); } catch { /* ignora */ }
      U.me = null; U.tl = null;
      Object.keys(G.cache).forEach(k => delete G.cache[k]);
      closeProfile(); AS.mode = 'welcome'; showGate(); render();
    } catch (err) { PS.msg = err.message; sheet.innerHTML = profileHtml(); }
  } else if (a === 'logout') {
    if (!confirm('Sair da sua conta neste aparelho? Sua agenda e seus esboços ficam salvos na conta.')) return;
    await cloudLogout();
    data.account = null; data.groups = []; data.profile = { color: p.color }; save();
    try { localStorage.removeItem('verbum:device'); } catch { /* ignora */ }
    U.me = null; U.tl = null;
    Object.keys(G.cache).forEach(k => delete G.cache[k]);
    closeProfile(); AS.mode = 'welcome'; showGate(); render();
  }
});
sheet.addEventListener('change', async e => {
  if (e.target.id !== 'au-photo' || !e.target.files[0]) return;
  const p = profile();
  try {
    const img = await squarePhoto(e.target.files[0]);
    p.photo = img; sheet.innerHTML = profileHtml();
    const out = await U.call('photo', { img });
    p.photo = out.profile.photo; save(); PS.msg = 'Foto atualizada ✓';
  } catch { PS.msg = 'Não consegui enviar a foto. Confira a internet.'; }
  sheet.innerHTML = profileHtml(); render();
});

// Botão do perfil no topo
function topAvatar() {
  const box = document.querySelector('.top-actions');
  if (!box) return;
  let btn = document.getElementById('au-top');
  if (!btn) { btn = document.createElement('button'); btn.id = 'au-top'; btn.className = 'au-top'; btn.setAttribute('aria-label', 'Seu perfil'); box.prepend(btn); btn.addEventListener('click', () => (AUTH.logged() ? openProfile() : showGate())); }
  const p = profile();
  btn.innerHTML = avatar(p.name, p.color, 34, p.photo);
}

// ---------- Avisos: pedidos, convites e notificações da conta ----------
const _notices = noticesView;
const ICONS = { request: '🤝', friend: '🙌', group: '👥', devo: '📖', msg: '💬' };
noticesView = function () {
  const me = U.me || {};
  const reqs = Object.entries(me.requests || {});
  const inbox = me.inbox || [];
  if (inbox.some(n => !n.read) && !AUTH.markReq) {
    AUTH.markReq = setTimeout(() => { U.call('inbox-read').catch(() => {}); inbox.forEach(n => { n.read = true; }); AUTH.markReq = null; updateBadge(); }, 2500);
  }
  return `
    ${AUTH.logged() && (reqs.length || inbox.length) ? `
      <div class="pv-head"><div><div class="pv-date">Sua conta</div><h1 class="pv-title">Avisos</h1></div></div>
      ${reqs.length ? `<div class="pv-section" style="margin-top:4px">Pedidos de amizade</div>
        ${reqs.map(([uid, r]) => `
          <article class="au-note req">${avatar(r.name, r.color, 44, r.photo)}
            <div style="flex:1;min-width:0"><b>${esc(r.name)}</b><small>quer ser seu amigo · ${timeAgo(r.at)}</small></div>
            <button class="pv-btn accent sm" data-action="req-accept" data-uid="${uid}">Aceitar</button>
            <button class="pv-btn ghost sm" data-action="req-decline" data-uid="${uid}">Recusar</button>
          </article>`).join('')}` : ''}
      ${inbox.length ? `<div class="pv-section">Notificações</div>
        ${inbox.map(n => `
          <article class="au-note ${n.read ? '' : 'new'}" ${n.code && n.type !== 'devo' ? `data-action="group-open" data-code="${n.code}" role="button"` : ''}>
            <span class="au-ic">${n.from ? avatar(n.from.name, n.from.color, 40, n.from.photo) : ''}<i>${ICONS[n.type] || '🔔'}</i></span>
            <div style="flex:1;min-width:0"><p>${esc(n.text)}</p><small>${timeAgo(n.at)}</small>
              ${n.type === 'devo' && devoById(n.series) ? `<div class="pv-row" style="margin-top:8px">
                <button class="pv-btn accent sm" data-action="devo-read" data-id="${n.series}" data-day="${n.day || 0}" data-group="${n.code}">▶ Ler agora</button>
                <button class="pv-btn ghost sm" data-action="group-open" data-code="${n.code}">Abrir grupo</button></div>` : ''}
            </div>
          </article>`).join('')}` : ''}
      <div class="pv-section">Lembretes da agenda</div>` : ''}
    ${AUTH.logged() && (reqs.length || inbox.length) ? _notices().replace('<h1>Avisos</h1>', '') : _notices()}`;
};

const _badge = updateBadge;
updateBadge = function () {
  _badge();
  const btn = document.querySelector('.tabbar button[data-tab="notices"]');
  if (!btn || !U.me) return;
  const extra = Object.keys(U.me.requests || {}).length + (U.me.inbox || []).filter(n => !n.read).length;
  if (!extra) return;
  const old = btn.querySelector('.tab-badge');
  const local = old ? parseInt(old.textContent, 10) || 0 : 0;
  old?.remove();
  const b = document.createElement('span');
  b.className = 'tab-badge';
  const n = local + extra;
  b.textContent = n > 9 ? '9+' : n;
  btn.append(b);
};

Object.assign(actions, {
  'req-accept': async el => {
    try { const out = await U.call('accept', { from: el.dataset.uid }); await U.sync(); await G.refresh(out.code); state.tab = 'community'; state.comTab = 'groups'; state.groupOpen = out.code; }
    catch { state.gErr = 'Não consegui aceitar. Confira a internet.'; }
    render();
  },
  'req-decline': async el => {
    try { await U.call('decline', { from: el.dataset.uid }); delete U.me.requests[el.dataset.uid]; } catch { /* ignora */ }
    render();
  },
  'friend-email': async () => {
    const login = ((document.getElementById('f-email') || {}).value || '').trim().replace(/^@/, '');
    if (!login) return;
    try { const out = await U.call('request', { login }); state.gErr = null; window.VerbumShare && VerbumShare.toast(out.already ? `Vocês já são amigos` : `Pedido enviado para ${out.name} ✓`); }
    catch (err) { state.gErr = err.message; }
    render();
  },
});

// Mantém o cadastro geral em dia (contas antigas entram ao abrir o app)
function regSync() {
  if (!AUTH.logged() || G.base() === 'demo:') return;
  const day = new Date().toISOString().slice(0, 10);
  const acc = data.account;
  if (acc.regDay === day && acc.username && acc.phone && acc.city && !acc.checkAdmin) return;
  U.call('reg-sync', { login: acc.login }).then(o => {
    acc.regDay = day;
    acc.admin = !!o.admin;
    if (o.account) { acc.username = o.account.username || ''; acc.phone = o.account.phone || ''; if (o.account.email) acc.login = o.account.email; Object.assign(acc, { church: o.account.church || '', role: o.account.role || '', address: o.account.address || '' }); }
    save();
    // Contas antigas: pede @usuário e celular uma vez
    if (o.account) Object.assign(acc, { city: o.account.city || acc.city || '', state: o.account.state || acc.state || '' });
    save();
    if (o.account && (!acc.phone || !acc.city) && gate.hidden) { AS.mode = 'complete'; AS.err = ''; showGate(); }
  }).catch(() => {});
}
setTimeout(regSync, 3000);

// Sincroniza a conta de tempos em tempos (avisos, pedidos, conversas)
setInterval(() => { if (AUTH.logged() && !document.hidden) U.sync().then(() => { updateBadge(); if (state.tab === 'notices') softRender(); }).catch(() => {}); }, 45000);

// Início: exige conta (cada pessoa com seu login e senha)
const _renderAuth = render;
render = function () { _renderAuth(); topAvatar(); };
const resetHash = location.hash.match(/^#nova-senha=([A-Za-z0-9]+)&e=([^&]+)/);
if (resetHash) {
  AS.mode = 'newpass'; AS.token = resetHash[1]; AS.login = decodeURIComponent(resetHash[2]);
  history.replaceState(null, '', location.pathname);
  showGate();
} else if (!AUTH.logged()) { AS.mode = 'welcome'; showGate(); }
else U.sync().then(() => { updateBadge(); render(); }).catch(() => {});
render();
