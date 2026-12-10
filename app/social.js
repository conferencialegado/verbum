/* Verbum · social: conta, amigos, conversas em tempo real (estilo WhatsApp) e mural (estilo X).
   Carregado depois de views.js: substitui groupsHome, groupView e feedView. */

const U = {
  me: null,          // { profile, friends, chats }
  tl: null,          // timeline
  tlAt: 0,
  ws: null, wsCode: null,
  uid() {
    data.account = data.account || {};
    if (!data.account.uid) {
      const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
      data.account.uid = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => abc[b % abc.length]).join('');
      save();
    }
    return data.account.uid;
  },
  async call(action, payload = {}) {
    const res = await fetch(`${G.base()}/u/${action}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device: G.device(), uid: U.uid(), ...payload }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(out.error || `erro ${res.status}`), { status: res.status });
    return out;
  },
  async ensure() {
    const p = profile();
    if (!p.name) return false;
    if (!data.account || !data.account.registered || data.account.regName !== p.name || data.account.regColor !== p.color) {
      await U.call('register', { name: p.name, color: p.color, bio: p.bio || '' });
      data.account.registered = true; data.account.regName = p.name; data.account.regColor = p.color;
      save();
    }
    return true;
  },
  async sync() {
    if (!(await U.ensure())) return;
    U.me = await U.call('me');
    const known = new Map((data.groups || []).map(g => [g.code, g]));
    Object.entries(U.me.chats || {}).forEach(([code, c]) => {
      const g = known.get(code) || { code, name: '', seen: 0 };
      g.kind = c.kind;
      if (c.kind === 'dm') { const f = (U.me.friends || {})[c.uid]; g.uid = c.uid; g.name = f ? f.name : g.name; g.color = f ? f.color : g.color; }
      known.set(code, g);
    });
    // grupos antigos (entrados por convite) também passam a ficar na conta
    for (const g of known.values()) if (!U.me.chats[g.code] && g.kind !== 'dm') U.call('addchat', { code: g.code }).catch(() => {});
    data.groups = [...known.values()];
    save();
  },
  friendLink() { return `${(window.VERBUM_CONFIG || {}).appUrl || location.href.split('#')[0]}#amigo-${U.uid()}`; },
};

const chatName = (g, c) => g && g.kind === 'dm'
  ? (g.name || (c && (c.members.find(m => !m.me) || {}).name) || 'Conversa')
  : ((c && c.info.name) || (g && g.name) || 'Grupo');
const chatPhoto = (g, c) => {
  if (!g || g.kind !== 'dm') return '';
  const f = U.me && U.me.friends && g.uid ? U.me.friends[g.uid] : null;
  return (f && f.photo) || (c && (c.members.find(m => !m.me) || {}).photo) || '';
};
const chatColor = (g, c) => g && g.kind === 'dm' ? (g.color || (c && (c.members.find(m => !m.me) || {}).color) || '#334155') : '#1e293b';
const lastOf = code => { const c = G.cache[code]; return c && [...c.msgs].reverse().find(m => m.kind !== 'post'); };

// ---------- Conta (primeiro acesso) ----------
function accountGate() {
  return `
    <div class="pv-welcome">
      <div class="pv-eyebrow">Sua conta no Verbum</div>
      <h2>Entre para conversar com seus amigos</h2>
      <p class="pv-muted">Crie sua conta com e-mail e senha. Seu perfil, amigos, conversas e mural ficam guardados nela.</p>
      <button class="pv-btn accent" data-action="open-gate">Entrar ou criar conta</button>
    </div>`;
}
actions['open-gate'] = () => showGate();

// ---------- Lista de conversas ----------
function groupsHome() {
  if (!G.base()) return serverOff();
  if (!data.account || !data.account.login) return accountGate();
  if (!U.me && !U.syncing) { U.syncing = true; U.sync().then(() => { (data.groups || []).forEach(g => G.refresh(g.code).then(() => softRender()).catch(() => {})); softRender(); }).catch(() => {}).finally(() => { U.syncing = false; }); }
  U.pending = U.pending || new Set();
  (data.groups || []).forEach(g => {
    if (!G.cache[g.code] && !U.pending.has(g.code)) {
      U.pending.add(g.code);
      G.refresh(g.code).then(() => softRender()).catch(() => {}).finally(() => U.pending.delete(g.code));
    }
  });
  poll();
  const p = profile();
  const friends = Object.entries((U.me && U.me.friends) || {}).map(([uid, f]) => ({ uid, ...f }));
  const chats = (data.groups || []).slice().sort((a, b) => ((lastOf(b.code) || {}).at || 0) - ((lastOf(a.code) || {}).at || 0));
  const msg = `Vamos ser amigos no Verbum? Toque para me adicionar: ${U.friendLink()}`;
  return `
    <div class="pv-me">${avatar(p.name, p.color, 44, p.photo)}
      <div style="flex:1;min-width:0"><b>${esc(p.name)}</b><small>${friends.length} ${friends.length === 1 ? 'amigo' : 'amigos'}</small></div>
      <button class="pv-btn ghost sm" data-action="soc-menu">＋</button>
    </div>
    ${state.socMenu ? `
      <div class="pv-sheet">
        <b>Adicionar amigo</b>
        <p class="pv-muted" style="margin:0">Envie seu link. Quando a pessoa tocar, vocês viram amigos e a conversa abre.</p>
        <div class="pv-row">
          <a class="pv-btn accent sm" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Enviar meu link no WhatsApp</a>
          <button class="pv-btn ghost sm" data-action="copy-invite" data-text="${esc(U.friendLink())}">Copiar link</button>
        </div>
        <div class="pv-row"><input class="pv-in" id="f-email" type="email" placeholder="Ou digite o e-mail ou @usuário da pessoa" style="flex:1"><button class="pv-btn ghost sm" data-action="friend-email">Pedir amizade</button></div>
        <div class="pv-row"><input class="pv-in" id="g-code" placeholder="Colou um link de amigo ou de grupo? Cole aqui" style="flex:1"><button class="pv-btn ghost sm" data-action="soc-paste">Entrar</button></div>
        <hr class="pv-hr">
        <b>Novo grupo</b>
        <input class="pv-in" id="g-name" placeholder="Nome do grupo (ex.: Pastores Legado)">
        ${friends.length ? `<div class="pv-pick">${friends.map(f => `
          <label><input type="checkbox" class="g-friend" value="${f.uid}"> ${avatar(f.name, f.color, 26, f.photo)} ${esc(f.name)}</label>`).join('')}</div>`
          : '<p class="pv-muted" style="margin:0">Adicione amigos para colocá-los no grupo. Depois dá para convidar por link também.</p>'}
        <button class="pv-btn accent" data-action="group-create">Criar grupo</button>
      </div>` : ''}
    ${state.gErr ? `<p class="pv-err">${esc(state.gErr)}</p>` : ''}
    ${chats.length ? `<div class="pv-glist">${chats.map(g => {
      const c = G.cache[g.code];
      const last = lastOf(g.code);
      const un = G.unread(g.code);
      const name = chatName(g, c);
      return `
        <button class="pv-gitem" data-action="group-open" data-code="${g.code}">
          ${g.kind === 'dm' ? avatar(name, chatColor(g, c), 50, chatPhoto(g, c)) : `<span class="pv-av group" style="--s:50px">${esc(initials(name))}</span>`}
          <span class="pv-gtext"><b>${esc(name)}</b>
            <small>${last ? `${last.kind === 'system' ? '' : `${esc(last.mine ? 'Você' : (g.kind === 'dm' ? '' : (last.name || '').split(' ')[0]))}${last.mine || g.kind !== 'dm' ? ': ' : ''}`}${esc(last.text.slice(0, 70))}` : g.kind === 'dm' ? 'Conversa' : 'Grupo'}</small></span>
          <span class="pv-gside">${last ? `<small>${timeAgo(last.at)}</small>` : ''}${un ? `<i>${un}</i>` : ''}</span>
        </button>`;
    }).join('')}</div>` : `
      <div class="pv-empty"><b>Converse com seus amigos</b>
        <span>Toque em ＋ para enviar seu link de amizade ou criar um grupo.</span></div>`}
  `;
}

// ---------- Conversa (individual ou grupo) em tempo real ----------
function connectWs(code) {
  if (U.wsCode === code && U.ws && U.ws.readyState <= 1) return;
  if (U.ws) { try { U.ws.close(); } catch { /* ignora */ } }
  U.wsCode = code;
  try {
    const ws = new WebSocket(`${G.base().replace(/^http/, 'ws')}/g/ws?code=${code}&device=${encodeURIComponent(G.device())}`);
    U.ws = ws;
    ws.onmessage = e => {
      let d; try { d = JSON.parse(e.data); } catch { return; }
      if (d.type !== 'msg') return;
      const c = G.cache[code];
      if (!c || c.msgs.some(m => m.id === d.msg.id)) return;
      c.msgs.push(d.msg);
      if (state.groupOpen === code) softRender();
    };
    ws.onclose = () => { if (state.groupOpen === code && U.ws === ws) setTimeout(() => { if (state.groupOpen === code) connectWs(code); }, 2500); };
  } catch { /* sem WebSocket: segue com a atualização periódica */ }
}

function groupView() {
  if (!G.base()) return serverOff();
  const code = state.groupOpen;
  const c = G.cache[code];
  const g = (data.groups || []).find(x => x.code === code);
  if (g) { const last = c && c.msgs.length ? c.msgs[c.msgs.length - 1].at : 0; if (last > (g.seen || 0)) { g.seen = last; save(); } }
  if (!c) G.refresh(code).then(() => softRender()).catch(err => { state.gErr = err.status === 403 ? 'Você não faz parte desta conversa.' : 'Não consegui abrir. Confira a internet.'; softRender(); });
  connectWs(code);
  poll();
  const isDm = (g && g.kind === 'dm') || (c && c.info.kind === 'dm');
  const name = chatName(g, c);
  const r = c && c.info.reading;
  const rd = r && devoById(r.series);
  const invite = `${(window.VERBUM_CONFIG || {}).appUrl || location.href.split('#')[0]}#convite-${code}`;
  const msgs = c ? c.msgs.filter(m => m.kind !== 'post') : [];
  const readCount = r && c ? ((c.progress || {})[`${r.series}:${r.day}`] || []).length : 0;
  const friends = Object.entries((U.me && U.me.friends) || {}).map(([uid, f]) => ({ uid, ...f }));
  let lastDay = '';
  return `
    <div class="pv-ghead">
      <button class="pv-back flat" data-action="group-close" aria-label="Voltar">←</button>
      ${isDm ? avatar(name, chatColor(g, c), 38, chatPhoto(g, c)) : `<span class="pv-av group" style="--s:38px">${esc(initials(name))}</span>`}
      <div style="flex:1;min-width:0" ${isDm ? '' : 'data-action="g-info" role="button"'}><b>${esc(name)}</b>
        <small>${isDm ? (U.ws && U.ws.readyState === 1 ? 'conectado' : 'conversa') : c ? c.members.map(m => esc(m.me ? 'Você' : m.name.split(' ')[0])).join(', ') : 'Carregando…'}</small></div>
      ${isDm ? '' : `<button class="pv-btn ghost sm" data-action="g-info">Info</button>`}
    </div>
    ${state.gErr ? `<p class="pv-err">${esc(state.gErr)}</p>` : ''}
    ${!isDm && state.gInfo && c ? `
      <div class="pv-sheet">
        <b>${c.members.length} participantes</b>
        <div class="pv-members">${c.members.map(m => `<span>${avatar(m.name, m.color, 34, m.photo)}<small>${esc(m.me ? 'Você' : m.name.split(' ')[0])}</small></span>`).join('')}</div>
        ${friends.length ? `<b>Adicionar amigos</b><div class="pv-pick">${friends.filter(f => !c.members.some(m => m.name === f.name)).map(f => `
          <label><input type="checkbox" class="g-friend" value="${f.uid}"> ${avatar(f.name, f.color, 26, f.photo)} ${esc(f.name)}</label>`).join('') || '<span class="pv-muted">Todos os seus amigos já estão aqui.</span>'}</div>
          <button class="pv-btn accent sm" data-action="g-add-friends">Adicionar ao grupo</button>` : ''}
        <div class="pv-row">
          <a class="pv-btn ghost sm" href="https://wa.me/?text=${encodeURIComponent(`Entre no grupo "${name}" no Verbum: ${invite}`)}" target="_blank" rel="noopener">Convidar por link</a>
          <button class="pv-btn ghost sm" data-action="g-reading-pick">📖 Leitura do grupo</button>
        </div>
      </div>` : ''}
    ${!isDm && r ? `
      <article class="pv-greading" style="${rd ? cover(rd) : 'background:#1e293b'}">
        <small>Leitura do grupo · ${esc(r.author || '')}</small>
        <b>${esc(r.title)}</b>
        <span>Dia ${r.day + 1}${rd && rd.days[r.day] ? ` · ${esc(rd.days[r.day].title)}` : ''} · ${readCount} de ${c.members.length} leram</span>
        <div class="pv-row">
          ${rd ? `<button class="pv-btn light sm" data-action="devo-read" data-id="${rd.id}" data-day="${r.day}" data-group="${code}">▶ Ler agora</button>` : ''}
          ${rd && r.day < rd.days.length - 1 ? `<button class="pv-btn glass sm" data-action="group-nextday" data-code="${code}">Avançar para o dia ${r.day + 2}</button>` : ''}
        </div>
      </article>` : ''}
    <div class="pv-chat wa">${msgs.length ? msgs.map(m => {
      const day = new Date(m.at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
      const sep = day !== lastDay ? `<div class="pv-daysep"><span>${day === new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' }) ? 'Hoje' : day}</span></div>` : '';
      lastDay = day;
      return sep + (m.kind === 'system'
        ? `<div class="pv-sys">${esc(m.text)}</div>`
        : `<div class="pv-msg ${m.mine ? 'mine' : ''}">
            <div class="pv-bubble">${m.mine || isDm ? '' : `<b style="color:${esc(m.color)}">${esc(m.name)}</b>`}${esc(m.text)}<small>${new Date(m.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small></div></div>`);
    }).join('') : '<div class="pv-sys">Diga olá 👋</div>'}</div>
    <div class="pv-compose">
      <input class="pv-in" id="chat-input" placeholder="Mensagem" value="${esc(state.chatDraft || '')}" autocomplete="off" enterkeyhint="send">
      <button class="pv-send" data-action="chat-send" aria-label="Enviar">➤</button>
    </div>
  `;
}

// ---------- Mural (timeline estilo X) ----------
async function loadTimeline() {
  if (U.loadingTl) return;
  U.loadingTl = true;
  try { await U.ensure(); const out = await U.call('timeline'); U.tl = out.posts; U.tlAt = Date.now(); }
  catch { U.tlErr = true; }
  U.loadingTl = false;
  if (state.tab === 'community' && state.comTab === 'feed') softRender();
}

function feedView() {
  if (!G.base()) return serverOff();
  if (!data.account || !data.account.login) return accountGate();
  if (!U.tl || Date.now() - U.tlAt > 30000) loadTimeline();
  const p = profile();
  const d = state.draft || {};
  return `
    <div class="x-compose">
      ${avatar(p.name, p.color, 42, p.photo)}
      <div style="flex:1;min-width:0">
        <textarea class="x-text" id="post-input" rows="${d.img ? 2 : 3}" maxlength="600" placeholder="${d.quote ? 'Escreva a frase que vai por cima da foto' : 'O que Deus falou com você hoje?'}">${esc(state.postDraft || '')}</textarea>
        ${d.img ? `<div class="x-prev"><img src="${d.preview || d.img}" alt="Prévia"><button data-action="x-img-del" aria-label="Remover foto">✕</button></div>` : ''}
        <div class="x-bar">
          <label class="x-ico" title="Foto">📷<input type="file" accept="image/*" id="x-photo" hidden></label>
          ${d.img ? `<button class="x-chip ${d.quote ? 'on' : ''}" data-action="x-quote">${d.quote ? '✓ ' : ''}Frase na foto</button>` : ''}
          <span style="flex:1"></span>
          <button class="pv-btn accent sm" data-action="x-post" ${state.posting ? 'disabled' : ''}>${state.posting ? 'Publicando…' : 'Publicar'}</button>
        </div>
      </div>
    </div>
    ${!U.tl ? '<div class="pv-sys">Carregando o mural…</div>' : U.tl.length ? U.tl.map(postX).join('') : `
      <div class="pv-empty"><b>O mural é feito por você e seus amigos</b><span>Publique uma frase ou uma foto. Os posts dos seus amigos aparecem aqui.</span></div>`}
  `;
}

function postX(p) {
  const share = `${p.text ? `${p.text}\n\n` : ''}— ${p.author.name}, no Verbum`;
  return `
    <article class="x-post">
      ${avatar(p.author.name, p.author.color, 42, p.author.mine ? profile().photo : p.author.photo)}
      <div class="x-body">
        <header><b>${esc(p.mine ? profile().name : p.author.name)}</b><span>· ${timeAgo(p.at)}</span></header>
        ${p.text ? `<p>${esc(p.text)}</p>` : ''}
        ${p.img ? `<img class="x-img" loading="lazy" src="${esc(photoSrc(p.img))}" alt="Foto publicada por ${esc(p.author.name)}">` : ''}
        <footer>
          <button class="${p.liked ? 'liked' : ''}" data-action="x-like" data-owner="${p.author.uid}" data-post="${p.id}">${p.liked ? '♥' : '♡'} ${p.likes || ''}</button>
          <a href="https://wa.me/?text=${encodeURIComponent(share)}" target="_blank" rel="noopener">↗ Compartilhar</a>
          ${p.mine ? `<button data-action="x-del" data-post="${p.id}">Excluir</button>` : ''}
        </footer>
      </div>
    </article>`;
}

// Foto: reduz para enviar rápido; "frase na foto" monta uma arte com a frase por cima
function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function shrink(src, max = 1280) {
  const img = await loadImage(src);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}
async function quoteArt(src, text, author) {
  const img = await loadImage(src);
  const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const k = Math.max(W / img.width, H / img.height);
  const w = img.width * k, h = img.height * k;
  x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  const gr = x.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(0,0,0,0.25)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0.75)');
  x.fillStyle = gr; x.fillRect(0, 0, W, H);
  const words = (text || '').trim().split(/\s+/);
  let size = words.join(' ').length > 160 ? 52 : words.join(' ').length > 90 ? 62 : 74;
  x.font = `400 ${size}px Literata, Georgia, serif`;
  const lines = []; let line = '';
  for (const wd of words) { const t = line ? `${line} ${wd}` : wd; if (x.measureText(t).width > W - 180 && line) { lines.push(line); line = wd; } else line = t; }
  if (line) lines.push(line);
  const lh = size * 1.32;
  let y = H / 2 - (lines.length * lh) / 2 + size * 0.4;
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = 18;
  x.font = `300 ${size * 2.4}px Georgia, serif`; x.globalAlpha = 0.5; x.fillText('“', W / 2, y - size * 0.9); x.globalAlpha = 1;
  x.font = `400 ${size}px Literata, Georgia, serif`;
  lines.forEach(l => { x.fillText(l, W / 2, y); y += lh; });
  x.shadowBlur = 0;
  x.font = '700 30px system-ui, sans-serif'; x.fillStyle = 'rgba(255,255,255,0.85)';
  x.fillText(`— ${author}`, W / 2, y + 40);
  x.font = '800 24px system-ui, sans-serif'; x.fillStyle = 'rgba(255,255,255,0.55)';
  x.fillText('VERBUM', W / 2, H - 60);
  return c.toDataURL('image/jpeg', 0.84);
}

document.addEventListener('change', async e => {
  if (e.target.id !== 'x-photo' || !e.target.files || !e.target.files[0]) return;
  const f = e.target.files[0];
  const url = URL.createObjectURL(f);
  try { state.draft = { ...(state.draft || {}), img: await shrink(url, 1600), quote: false }; } catch { state.gErr = 'Não consegui abrir esta foto.'; }
  URL.revokeObjectURL(url);
  softRender();
});

async function updateQuotePreview() {
  const d = state.draft;
  if (!d || !d.img || !d.quote) return;
  d.preview = await quoteArt(d.img, state.postDraft || 'Sua frase aqui', profile().name || '');
  softRender();
}
let quoteTimer;
document.addEventListener('input', e => {
  if (e.target.id === 'post-input' && state.draft && state.draft.quote) { clearTimeout(quoteTimer); quoteTimer = setTimeout(updateQuotePreview, 500); }
});

// ---------- Ações ----------
Object.assign(actions, {
  'acc-create': async () => {
    const n = ((document.getElementById('acc-name') || {}).value || '').trim();
    if (!n) return;
    profile().name = n.slice(0, 40); save();
    state.gErr = null;
    try { await U.sync(); } catch { state.gErr = 'Não consegui criar sua conta. Confira a internet.'; }
    render();
  },
  'soc-menu': () => { state.socMenu = !state.socMenu; state.gErr = null; render(); },
  'soc-paste': () => {
    const raw = ((document.getElementById('g-code') || {}).value || '').trim();
    const fm = raw.match(/amigo-([a-z0-9]{10})/i);
    if (fm) { befriend(fm[1].toLowerCase()); return; }
    const gm = raw.match(/([a-z0-9]{10})\s*$/i);
    if (gm) { joinGroup(gm[1].toLowerCase()).then(() => U.call('addchat', { code: gm[1].toLowerCase() }).catch(() => {})); return; }
    state.gErr = 'Link inválido. Cole o link completo que você recebeu.'; render();
  },
  'group-create': async () => {
    const name = ((document.getElementById('g-name') || {}).value || '').trim();
    if (!name) { state.gErr = 'Dê um nome ao grupo.'; render(); return; }
    const picked = [...document.querySelectorAll('.g-friend:checked')].map(i => i.value);
    try {
      await U.ensure();
      const out = await G.call('create', { groupName: name });
      await U.call('addchat', { code: out.code });
      if (picked.length) await U.call('friends-add-to-group', { code: out.code, friends: picked });
      data.groups = [...(data.groups || []), { code: out.code, name, seen: 0, kind: 'group' }];
      save(); state.socMenu = false; state.groupOpen = out.code; state.gErr = null;
      await G.refresh(out.code);
    } catch { state.gErr = 'Não consegui criar o grupo. Confira a internet.'; }
    render(); window.scrollTo(0, document.body.scrollHeight);
  },
  'g-info': () => { state.gInfo = !state.gInfo; render(); },
  'g-add-friends': async () => {
    const picked = [...document.querySelectorAll('.g-friend:checked')].map(i => i.value);
    if (!picked.length) return;
    try { await U.call('friends-add-to-group', { code: state.groupOpen, friends: picked }); await G.refresh(state.groupOpen); state.gInfo = false; }
    catch { state.gErr = 'Não consegui adicionar. Confira a internet.'; }
    render();
  },
  'g-reading-pick': () => { state.groupOpen = null; state.gInfo = false; state.comTab = 'devos'; render(); window.scrollTo(0, 0); },
  'group-close': () => { state.groupOpen = null; state.gErr = null; state.gInfo = false; if (U.ws) { try { U.ws.close(); } catch { /* ignora */ } U.ws = null; U.wsCode = null; } render(); },
  'x-quote': async () => { state.draft.quote = !state.draft.quote; state.draft.preview = null; render(); if (state.draft.quote) updateQuotePreview(); },
  'x-img-del': () => { state.draft = null; render(); },
  'x-post': async () => {
    const text = (state.postDraft || '').trim();
    const d = state.draft || {};
    if (!text && !d.img) return;
    state.posting = true; render();
    try {
      let img = d.img || null;
      if (img && d.quote) img = await quoteArt(d.img, text, profile().name || '');
      await U.ensure();
      await U.call('post', { text: d.quote ? '' : text, img });
      state.postDraft = ''; state.draft = null;
      await loadTimeline();
    } catch { state.gErr = 'Não foi publicado. Confira a internet.'; }
    state.posting = false;
    render();
  },
  'x-like': async el => {
    const p = (U.tl || []).find(x => x.id === el.dataset.post);
    if (p) { p.liked = !p.liked; p.likes = (p.likes || 0) + (p.liked ? 1 : -1); softRender(); }
    try { await U.call('like', { owner: el.dataset.owner, post: el.dataset.post }); } catch { /* ignora */ }
  },
  'x-del': async el => {
    U.tl = (U.tl || []).filter(x => x.id !== el.dataset.post); render();
    try { await U.call('delpost', { post: el.dataset.post }); } catch { /* ignora */ }
  },
});

// Envio de mensagem: usa o mesmo canal; o WebSocket entrega na hora para todos
async function befriend(fid) {
  if (!G.base()) return;
  state.tab = 'community'; state.comTab = 'groups';
  if (!profile().name) { render(); state.pendingFriend = fid; return; }
  try {
    await U.ensure();
    if (fid === U.uid()) { state.gErr = 'Este é o seu próprio link de amizade.'; render(); return; }
    const fp = await U.call('profile', { uid: fid });
    if (!fp.profile) throw Object.assign(new Error(), { status: 404 });
    if (!confirm(`Adicionar ${fp.profile.name} como amigo no Verbum?`)) { render(); return; }
    const out = await U.call('befriend', { friend: fid });
    await U.sync();
    await G.refresh(out.code);
    state.groupOpen = out.code; state.socMenu = false; state.gErr = null;
  } catch (err) { state.gErr = err.status === 404 ? 'Este link de amizade não existe.' : 'Não consegui adicionar o amigo. Confira a internet.'; }
  render();
}

// Depois de criar a conta, conclui a amizade pendente (quando a pessoa abriu um link de amigo)
const _accCreate = actions['acc-create'];
actions['acc-create'] = async el => { await _accCreate(el); if (state.pendingFriend) { const f = state.pendingFriend; state.pendingFriend = null; befriend(f); } };

(function handleFriendLink() {
  const m = location.hash.match(/^#amigo-([a-z0-9]{10})$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  setTimeout(() => befriend(m[1]), 400);
})();
window.addEventListener('hashchange', () => { const m = location.hash.match(/^#amigo-([a-z0-9]{10})$/); if (m) befriend(m[1]); });

// Grupos entrados por convite passam a ficar na conta
const _join = joinGroup;
joinGroup = async code => { await _join(code); if (data.account && data.account.registered) U.call('addchat', { code }).catch(() => {}); };

// Mantém o perfil do servidor em dia quando o nome muda
document.addEventListener('change', e => { if (e.target.id === 'my-name' && data.account) { data.account.registered = false; U.ensure().catch(() => {}); } });
