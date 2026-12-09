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

// ---------- Tela de entrada ----------
const gate = document.createElement('div');
gate.className = 'au-gate';
gate.hidden = true;
document.body.appendChild(gate);
const AS = { mode: 'signup', err: '', busy: false };

function gateHtml() {
  const demo = G.base() === 'demo:';
  const su = AS.mode === 'signup';
  return `
    <div class="au-card">
      <div class="au-logo"><svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="13" fill="#f97316"/><path d="M24 16c-3.2-2.6-7.4-3.2-11.5-2.2v19.4c4.1-1 8.3-.4 11.5 2.2 3.2-2.6 7.4-3.2 11.5-2.2V13.8C31.4 12.8 27.2 13.4 24 16z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 16v19.4" stroke="#fff" stroke-width="2.4"/></svg></div>
      <h1>${su ? 'Crie sua conta' : 'Bem-vindo de volta'}</h1>
      <p>${su ? 'Seu perfil, seus amigos, conversas e o mural ficam ligados à sua conta, em qualquer aparelho.' : 'Entre com o e-mail e a senha da sua conta Verbum.'}</p>
      ${demo ? '<div class="au-demo">Modo demonstração: use qualquer e-mail e senha para ver como funciona.</div>' : ''}
      <form id="au-form" autocomplete="on">
        ${su ? `<label>Seu nome<input id="au-name" autocomplete="name" placeholder="Ex.: Pr. Wesley Santos" value="${esc(profile().name || '')}"></label>` : ''}
        <label>E-mail<input id="au-login" type="email" autocomplete="email" inputmode="email" placeholder="voce@email.com" value="${esc(AS.login || '')}"></label>
        <label>Senha<input id="au-pass" type="password" autocomplete="${su ? 'new-password' : 'current-password'}" placeholder="${su ? 'Pelo menos 6 caracteres' : 'Sua senha'}"></label>
        ${AS.err ? `<div class="au-err">${esc(AS.err)}</div>` : ''}
        <button class="pv-btn accent" type="submit" ${AS.busy ? 'disabled' : ''}>${AS.busy ? 'Aguarde…' : su ? 'Criar conta' : 'Entrar'}</button>
      </form>
      <button class="au-switch" data-au="switch">${su ? 'Já tenho conta · <b>Entrar</b>' : 'Ainda não tenho conta · <b>Criar conta</b>'}</button>
    </div>`;
}
function showGate() { gate.hidden = false; gate.innerHTML = gateHtml(); document.body.classList.add('au-on'); }
function hideGate() { gate.hidden = true; gate.innerHTML = ''; document.body.classList.remove('au-on'); }

gate.addEventListener('click', e => {
  if (e.target.closest('[data-au=switch]')) { AS.mode = AS.mode === 'signup' ? 'login' : 'signup'; AS.err = ''; showGate(); }
});
gate.addEventListener('submit', async e => {
  e.preventDefault();
  const login = document.getElementById('au-login').value.trim();
  const password = document.getElementById('au-pass').value;
  const nameEl = document.getElementById('au-name');
  const name = nameEl ? nameEl.value.trim() : '';
  AS.login = login;
  if (AS.mode === 'signup' && !name) { AS.err = 'Escreva seu nome.'; showGate(); return; }
  AS.busy = true; AS.err = ''; showGate();
  try {
    const p = profile();
    const out = AS.mode === 'signup'
      ? await AUTH.call('signup', { login, password, name, color: p.color, uid: (data.account || {}).uid, device: G.device() })
      : await AUTH.call('login', { login, password });
    try { localStorage.setItem('verbum:device', out.key); } catch { /* ignora */ }
    data.account = { uid: out.uid, login: login.toLowerCase(), registered: false };
    if (name) p.name = name;
    save();
    U.me = null;
    // Traz o perfil da conta (importante ao entrar em outro aparelho)
    try {
      const acc = await U.call('me');
      if (acc.profile && (AS.mode === 'login' || out.adopted || !name)) {
        p.name = acc.profile.name; p.photo = acc.profile.photo || ''; p.bio = acc.profile.bio || ''; p.color = acc.profile.color || p.color;
      }
      data.account.registered = true; data.account.regName = p.name; data.account.regColor = p.color;
      save();
    } catch { /* segue com o que tem */ }
    await U.sync().catch(() => {});
    resubscribePush();
    AS.busy = false;
    hideGate();
    render();
  } catch (err) {
    AS.busy = false; AS.err = err.message; showGate();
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
        ${PS.pw ? `
          <input id="au-old" type="password" placeholder="Senha atual" autocomplete="current-password">
          <input id="au-new" type="password" placeholder="Nova senha (mín. 6)" autocomplete="new-password">
          <button class="pv-btn ghost sm" data-au="pw-save">Salvar nova senha</button>` : '<button class="au-link" data-au="pw">Alterar senha</button>'}
        <button class="au-link danger" data-au="logout">Sair da conta</button>
      </div>
    </section>`;
}
function openProfile() { PS.msg = ''; sheet.hidden = false; sheet.innerHTML = profileHtml(); }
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
  } else if (a === 'logout') {
    if (!confirm('Sair da sua conta neste aparelho?')) return;
    data.account = null; data.groups = []; data.profile = { color: p.color }; save();
    try { localStorage.removeItem('verbum:device'); } catch { /* ignora */ }
    U.me = null; U.tl = null;
    Object.keys(G.cache).forEach(k => delete G.cache[k]);
    closeProfile(); AS.mode = 'login'; showGate(); render();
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
    const login = ((document.getElementById('f-email') || {}).value || '').trim();
    if (!login) return;
    try { const out = await U.call('request', { login }); state.gErr = null; window.VerbumShare && VerbumShare.toast(out.already ? `Vocês já são amigos` : `Pedido enviado para ${out.name} ✓`); }
    catch (err) { state.gErr = err.message; }
    render();
  },
});

// Sincroniza a conta de tempos em tempos (avisos, pedidos, conversas)
setInterval(() => { if (AUTH.logged() && !document.hidden) U.sync().then(() => { updateBadge(); if (state.tab === 'notices') softRender(); }).catch(() => {}); }, 45000);

// Início: exige conta (cada pessoa com seu login e senha)
const _renderAuth = render;
render = function () { _renderAuth(); topAvatar(); };
if (!AUTH.logged()) { AS.mode = data.account && data.account.uid ? 'signup' : 'signup'; showGate(); }
else U.sync().then(() => { updateBadge(); render(); }).catch(() => {});
render();
