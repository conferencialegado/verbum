/* Verbum · procurar pessoas pelo @usuário (como no Instagram), perfil, seguir,
   convidar para ler junto (vira um grupo com o nome da leitura) e reflexão obrigatória ao concluir. */
const FW = { q: '', res: null, timer: null, prof: null, err: '', busy: false, pick: null };

// ---------- Busca ----------
function fwResults() {
  if (!FW.q || FW.q.replace(/^@/, '').length < 2) return '';
  if (FW.res === null) return '<p class="fw-empty">Procurando…</p>';
  if (!FW.res.length) return `<p class="fw-empty">Ninguém encontrado com “${esc(FW.q)}”.</p>`;
  return FW.res.map(u => `
    <button class="fw-hit" data-action="fw-open" data-uid="${u.uid}">
      ${avatar(u.name, u.color, 46, u.photo)}
      <span><b>${esc(u.name)}</b><small>@${esc(u.username)}</small></span>
    </button>`).join('');
}
function fwSearchBox() {
  return `
    <div class="fw-search">
      <span>🔍</span>
      <input id="fw-q" placeholder="Procurar pelo @usuário ou nome" autocapitalize="none" autocomplete="off" spellcheck="false" value="${esc(FW.q)}">
      ${FW.q ? '<button data-action="fw-clear" aria-label="Limpar">✕</button>' : ''}
    </div>
    <div class="fw-res" id="fw-res">${fwResults()}</div>`;
}
document.addEventListener('input', e => {
  if (e.target.id !== 'fw-q') return;
  FW.q = e.target.value.trim();
  FW.res = null;
  clearTimeout(FW.timer);
  const box = document.getElementById('fw-res');
  if (box) box.innerHTML = fwResults();
  if (FW.q.replace(/^@/, '').length < 2) return;
  const q = FW.q;
  FW.timer = setTimeout(async () => {
    try { const out = await U.call('search', { q }); if (q === FW.q) FW.res = out.users || []; }
    catch { FW.res = []; }
    const b = document.getElementById('fw-res');
    if (b) b.innerHTML = fwResults();
  }, 300);
});

// ---------- Perfil ----------
async function fwLoad(by) {
  FW.prof = { loading: true }; FW.err = '';
  state.userView = by; render(); window.scrollTo(0, 0);
  try { FW.prof = await U.call('user', by.startsWith('@') ? { username: by.slice(1) } : { to: by }); }
  catch (err) { FW.prof = null; FW.err = err.message || 'Usuário não encontrado.'; }
  render();
}
function fwProfile() {
  const P = FW.prof;
  const back = '<button class="pv-back flat" data-action="fw-back" aria-label="Voltar">←</button>';
  if (!P) return `<div class="fw-prof">${back}<p class="pv-err">${esc(FW.err || 'Usuário não encontrado.')}</p></div>`;
  if (P.loading) return `<div class="fw-prof">${back}<p class="fw-empty">Carregando perfil…</p></div>`;
  const u = P.user;
  const rel = P.relation;
  const btn = rel === 'me' ? '<button class="pv-btn ghost" onclick="openProfile()">Editar perfil</button>'
    : rel === 'friend' ? `<button class="pv-btn ghost" disabled>✓ Seguindo</button><button class="pv-btn accent" data-action="fw-msg" data-code="${P.dm || ''}">💬 Mensagem</button>`
    : rel === 'incoming' ? `<button class="pv-btn accent" data-action="fw-accept-req" data-uid="${u.uid}">Aceitar solicitação</button>`
    : rel === 'sent' ? '<button class="pv-btn ghost" disabled>Solicitado</button>'
    : `<button class="pv-btn accent" data-action="fw-follow" data-uid="${u.uid}" ${FW.busy ? 'disabled' : ''}>Seguir</button>`;
  return `
    <div class="fw-prof">
      <div class="fw-top">${back}<b>@${esc(u.username || '')}</b><span></span></div>
      <header class="fw-head">
        <div class="fw-ring">${avatar(u.name, u.color, 92, u.photo)}</div>
        <div class="fw-stats">
          <div><b>${P.stats.posts}</b><small>publicações</small></div>
          <div><b>${P.stats.friends}</b><small>amigos</small></div>
        </div>
      </header>
      <div class="fw-name"><b>${esc(u.name)}</b>${u.bio ? `<p>${esc(u.bio)}</p>` : ''}
        ${P.mutualCount && rel !== 'me' ? `<small>Amigos em comum: ${P.mutual.map(esc).join(', ')}${P.mutualCount > P.mutual.length ? ` e mais ${P.mutualCount - P.mutual.length}` : ''}</small>` : ''}</div>
      <div class="fw-act">${btn}</div>
      ${rel === 'friend' ? `<button class="fw-read" data-action="fw-read-pick" data-code="${P.dm || ''}" data-name="${esc(u.name)}">📖 Convidar para ler a Bíblia ou um devocional juntos</button>` : ''}
      ${FW.pick ? fwPicker() : ''}
      <div class="fw-posts">
        ${rel === 'friend' || rel === 'me'
          ? (P.posts.length ? P.posts.map(postX).join('') : '<p class="fw-empty">Nenhuma publicação ainda.</p>')
          : `<div class="fw-lock"><span>🔒</span><b>Esta conta é privada</b><p>Siga ${esc(u.name.split(' ')[0])} para ver as publicações, conversar e ler a Bíblia juntos.</p></div>`}
      </div>
    </div>`;
}

const _communityViewFw = communityView;
communityView = function () {
  if (state.userView && !state.groupOpen && !state.devoOpen) return fwProfile();
  return _communityViewFw();
};
const _groupsHomeFw = groupsHome;
groupsHome = function () {
  const html = _groupsHomeFw().replace(/\[\[LER:\w+\]\]\s*/g, '');
  if (!G.base() || !AUTH.logged()) return html;
  const i = html.indexOf('<div class="pv-me">');
  return i >= 0 ? html.slice(0, i) + fwSearchBox() + html.slice(i) : fwSearchBox() + html;
};

// ---------- Ler junto: escolher leitura, criar o grupo e convidar no chat ----------
const bibleSeries = b => {
  const [name, n] = BOOKS[b];
  return { id: `bib-${b}`, title: `Leitura de ${name}`, subtitle: `${n} ${n === 1 ? 'capítulo' : 'capítulos'}, um por dia`, author: 'Bíblia Sagrada', tag: 'Bíblia', colors: ['#0f172a', '#f97316'],
    source: 'Texto da versão que cada pessoa escolheu na Bíblia do Verbum.', days: Array.from({ length: n }, (_, i) => ({ title: `${name} ${i + 1}`, ref: `${name} ${i + 1}`, verse: '', text: '', bible: { b, c: i + 1 } })) };
};
function fwPicker() {
  const devos = allDevos().filter(d => !String(d.id).startsWith('bib-'));
  return `
    <div class="pv-sheet fw-pick">
      <div class="fd-sh-head"><b>Ler junto com ${esc(FW.pick.name.split(' ')[0])}</b><button data-action="fw-pick-close" aria-label="Fechar">✕</button></div>
      <p class="pv-muted fd-small">Vamos criar um grupo com o nome da leitura. Quem aceitar o convite entra no grupo, e cada leitura concluída aparece lá.</p>
      <div class="fd-label">Devocionais</div>
      <div class="fw-devos">${devos.map(d => `
        <button class="fw-devo" style="${cover(d)}" data-action="fw-invite" data-id="${esc(d.id)}"><b>${esc(d.title)}</b><small>${esc(d.author)} · ${d.days.length} dias</small></button>`).join('')}</div>
      <div class="fd-label">Ou um livro da Bíblia (um capítulo por dia)</div>
      <div class="pv-row"><select class="pv-in" id="fw-book" style="flex:1">${BOOKS.map(([n], i) => `<option value="${i}" ${i === 42 ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
        <button class="pv-btn accent sm" data-action="fw-invite-bible">Convidar</button></div>
      ${FW.err ? `<p class="pv-err">${esc(FW.err)}</p>` : ''}
    </div>`;
}

async function fwInvite(d) {
  const dm = FW.pick && FW.pick.code;
  if (!dm) { FW.err = 'Abra a conversa com essa pessoa primeiro.'; render(); return; }
  FW.busy = true; render();
  try {
    const out = await G.call('create', { groupName: `📖 ${d.title}`.slice(0, 60) });
    const code = out.code;
    data.groups = [...(data.groups || []), { code, name: `📖 ${d.title}`, seen: 0 }];
    save();
    U.call('addchat', { code }).catch(() => {});
    const custom = !DEVOS.some(x => x.id === d.id);
    await G.call('reading', { code, series: d.id, title: d.title, author: d.author, day: 0,
      content: custom ? JSON.stringify({ title: d.title, subtitle: d.subtitle, author: d.author, tag: d.tag, colors: d.colors, source: d.source, days: d.days }) : undefined });
    await G.call('post', { code: dm, text: `[[LER:${code}]] 📖 ${profile().name} convidou você para ler “${d.title}” juntos. Toque em Aceitar para entrar no grupo.` });
    FW.pick = null; FW.busy = false; FW.err = '';
    await G.refresh(dm).catch(() => {});
    state.userView = null; state.groupOpen = dm; state.tab = 'community';
    render(); window.scrollTo(0, document.body.scrollHeight);
    window.VerbumShare && VerbumShare.toast('Convite enviado 📖');
  } catch { FW.busy = false; FW.err = 'Não consegui criar o convite. Confira a internet.'; render(); }
}

// Cartão do convite dentro da conversa
const _groupViewFw = groupView;
groupView = function () {
  const html = _groupViewFw();
  const isDm = (G.cache[state.groupOpen] || {}).info && G.cache[state.groupOpen].info.kind === 'dm';
  let out = html.replace(/\[\[LER:(\w+)\]\]\s*([^<]*)/g, (m, code, text) => {
    const inGroup = (data.groups || []).some(g => g.code === code);
    return `<span class="fw-inv"><span class="fw-inv-ic">📖</span><span>${text.replace(/^📖\s*/, "")}</span>
      ${inGroup ? `<button data-action="group-open" data-code="${code}">Abrir grupo da leitura</button>` : `<button data-action="fw-join" data-code="${code}">Aceitar e ler junto</button>`}</span>`;
  });
  if (isDm) {
    const g = (data.groups || []).find(x => x.code === state.groupOpen);
    const fr = g && g.uid ? g.uid : ((U.me && U.me.chats && U.me.chats[state.groupOpen]) || {}).uid;
    out = out.replace('<div class="pv-compose">', `<div class="fw-dmbar"><button data-action="fw-read-pick" data-code="${state.groupOpen}" data-name="${esc(chatName(g, G.cache[state.groupOpen]))}">📖 Ler junto</button>${fr ? `<button data-action="fw-open" data-uid="${fr}">👤 Ver perfil</button>` : ''}</div>${FW.pick ? fwPicker() : ''}<div class="pv-compose">`);
  }
  return out;
};

// ---------- Concluir leitura → grupo + reflexão obrigatória ----------
function groupForDevo(id) {
  if (state.devoGroup) return state.devoGroup;
  const g = (data.groups || []).find(x => { const c = G.cache[x.code]; return c && c.info && c.info.reading && c.info.reading.series === id; });
  return g ? g.code : null;
}
const _devoDone = actions['devo-done'];
actions['devo-done'] = async el => {
  const id = el.dataset.id, day = +el.dataset.day;
  const was = (data.devo && data.devo[id] || []).includes(day);
  const code = groupForDevo(id);
  if (code && !state.devoGroup) state.devoGroup = code;
  await _devoDone(el);
  if (was || !code) return;
  const d = devoById(id);
  const t = d && d.days[day] ? d.days[day].title : '';
  G.call('post', { code, text: `✅ Concluí a leitura: ${d ? d.title : ''} · Dia ${day + 1}${t ? ` — ${t}` : ''}` }).catch(() => {});
  data.reflect = { code, id, day, title: d ? d.title : '', dayTitle: t, group: ((G.cache[code] || {}).info || {}).name || 'grupo' };
  save();
  rfShow();
};

const rfBox = document.createElement('div');
rfBox.className = 'rf-gate'; rfBox.hidden = true;
document.body.appendChild(rfBox);
function rfShow(err = '') {
  const r = data.reflect;
  if (!r) { rfBox.hidden = true; rfBox.innerHTML = ''; document.body.classList.remove('rf-on'); return; }
  const draft = (document.getElementById('rf-text') || {}).value || r.draft || '';
  rfBox.hidden = false; document.body.classList.add('rf-on');
  rfBox.innerHTML = `
    <div class="rf-card">
      <div class="rf-ic">🙏</div>
      <small>${esc(r.title)} · Dia ${r.day + 1}</small>
      <h1>Não deixe de escrever o que Deus está falando com você</h1>
      <p>Sua resposta vai para o grupo <b>${esc(r.group)}</b> e edifica quem está lendo junto. Depois disso o app libera.</p>
      <textarea id="rf-text" rows="6" placeholder="Hoje Deus me mostrou que…">${esc(draft)}</textarea>
      ${err ? `<div class="au-err">${esc(err)}</div>` : ''}
      <button class="pv-btn accent" id="rf-send">Enviar ao grupo</button>
    </div>`;
}
rfBox.addEventListener('input', e => { if (e.target.id === 'rf-text' && data.reflect) { data.reflect.draft = e.target.value; save(); } });
rfBox.addEventListener('click', async e => {
  if (e.target.id !== 'rf-send') return;
  const r = data.reflect;
  const text = (document.getElementById('rf-text').value || '').trim();
  if (text.length < 15) { rfShow('Escreva pelo menos uma frase sobre o que Deus falou com você.'); return; }
  e.target.disabled = true; e.target.textContent = 'Enviando…';
  try {
    await G.call('post', { code: r.code, text: `🙏 O que Deus falou comigo (${r.title}, dia ${r.day + 1}): ${text}` });
    data.reflect = null; save(); rfShow();
    window.VerbumShare && VerbumShare.toast('Enviado ao grupo 🙌');
    G.refresh(r.code).then(() => softRender()).catch(() => {});
  } catch { rfShow('Sem conexão. Sua resposta está guardada; tente enviar de novo.'); }
});
setTimeout(() => { if (data.reflect) rfShow(); }, 500);

// Leitura da Bíblia em grupo: o texto do capítulo aparece no lugar da reflexão
const _devoReaderFw = devoReader;
devoReader = function () {
  const html = _devoReaderFw();
  const d = devoById(state.devoOpen);
  const day = d && d.days[state.devoDay];
  if (!day || !day.bible) return html;
  const id = (typeof compareList === 'function' ? compareList() : data.library)[0];
  const vs = id ? versesOf(id, day.bible.b, day.bible.c) : null;
  if (!vs) setTimeout(() => { if (state.devoOpen === d.id) render(); }, 1200);
  const txt = vs ? `<div class="fw-bibletext">${vs.map(x => `<p><sup>${x.v}</sup>${esc(x.t)}</p>`).join('')}</div>` : '<p class="fw-empty">Carregando o capítulo…</p>';
  return html.replace(/(<h1>[\s\S]*?<\/h1>)/, `$1${txt}`);
};

// ---------- Ações ----------
Object.assign(actions, {
  'fw-clear': () => { FW.q = ''; FW.res = null; render(); },
  'fw-open': el => { FW.pick = null; state.groupOpen = null; state.tab = 'community'; fwLoad(el.dataset.uid); },
  'fw-back': () => { state.userView = null; FW.prof = null; FW.pick = null; render(); },
  'fw-follow': async el => {
    FW.busy = true; render();
    try { await U.call('request', { to: el.dataset.uid }); FW.prof.relation = 'sent'; window.VerbumShare && VerbumShare.toast('Solicitação enviada ✓'); }
    catch (err) { window.VerbumShare && VerbumShare.toast(err.message); }
    FW.busy = false; render();
  },
  'fw-accept-req': async el => {
    try { await U.call('accept', { from: el.dataset.uid }); await U.sync().catch(() => {}); fwLoad(el.dataset.uid); }
    catch (err) { window.VerbumShare && VerbumShare.toast(err.message); }
  },
  'fw-msg': el => {
    const code = el.dataset.code;
    if (!code) return;
    if (!(data.groups || []).some(g => g.code === code)) data.groups = [...(data.groups || []), { code, name: 'Conversa', kind: 'dm', seen: 0 }];
    state.userView = null; state.groupOpen = code; state.gTab = 'chat'; render();
  },
  'fw-read-pick': el => { FW.pick = { code: el.dataset.code, name: el.dataset.name || '' }; FW.err = ''; render(); },
  'fw-pick-close': () => { FW.pick = null; render(); },
  'fw-invite': el => { const d = devoById(el.dataset.id); if (d) fwInvite(d); },
  'fw-invite-bible': () => fwInvite(bibleSeries(+document.getElementById('fw-book').value)),
  'fw-join': async el => { await joinGroup(el.dataset.code); },
});
