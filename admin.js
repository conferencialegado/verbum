/* Verbum · denunciar e bloquear, registro de erros e Painel do responsável. */

// ---------- Registro de erros (para o responsável ver no painel) ----------
const ERRLOG = { n: 0 };
function logError(msg, where) {
  if (ERRLOG.n++ > 5 || !G.base() || G.base() === 'demo:') return;
  try {
    fetch(`${G.base()}/log`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ msg: String(msg).slice(0, 300), where: String(where || location.hash || state.tab).slice(0, 200), uid: (data.account || {}).uid || '', v: 'web' }) }).catch(() => {});
  } catch { /* ok */ }
}
window.addEventListener('error', e => logError(e.message, `${(e.filename || '').split('/').pop()}:${e.lineno}`));
window.addEventListener('unhandledrejection', e => { const m = String((e.reason && e.reason.message) || e.reason || ''); if (!/fetch|network|load failed|abort/i.test(m)) logError(m, 'promise'); });

// ---------- Denunciar e bloquear ----------
const MOD = { open: null, sent: false, busy: false };
const REASONS = ['Conteúdo ofensivo ou de ódio', 'Assédio ou intimidação', 'Spam ou propaganda', 'Golpe ou informação falsa', 'Conteúdo impróprio', 'Outro motivo'];
const modBox = document.createElement('div');
modBox.className = 'cv-bg mod-bg'; modBox.hidden = true;
document.body.appendChild(modBox);

function modOpen(o) { MOD.open = o; MOD.sent = false; modRender(); }
function modRender() {
  const o = MOD.open;
  if (!o) { modBox.hidden = true; modBox.innerHTML = ''; return; }
  modBox.hidden = false;
  modBox.innerHTML = MOD.sent ? `
    <section class="cv mod">
      <div class="mod-done"><span>✓</span><b>Denúncia enviada</b><p>Obrigado por cuidar da comunidade. A equipe do Verbum vai analisar.</p>
      ${o.uid && !o.blocked ? `<button class="pv-btn ghost" data-mod="block">Bloquear ${esc(o.name || 'esta pessoa')}</button>` : ''}
      <button class="pv-btn accent" data-mod="close">Fechar</button></div>
    </section>` : `
    <section class="cv mod">
      <header><b>${o.type === 'post' ? 'Denunciar publicação' : o.type === 'chat' ? 'Denunciar conversa' : `Denunciar ${esc(o.name || 'perfil')}`}</b><button data-mod="close" aria-label="Fechar">✕</button></header>
      <p class="cv-tip" style="text-align:left">Por que você está denunciando? Ninguém fica sabendo quem denunciou.</p>
      <div class="mod-reasons">${REASONS.map((r, i) => `<label><input type="radio" name="mod-r" value="${esc(r)}" ${i === 0 ? 'checked' : ''}> ${esc(r)}</label>`).join('')}</div>
      <textarea class="pv-in" id="mod-text" rows="3" placeholder="Quer contar mais alguma coisa? (opcional)"></textarea>
      <button class="pv-btn accent" data-mod="send" ${MOD.busy ? 'disabled' : ''}>${MOD.busy ? 'Enviando…' : 'Enviar denúncia'}</button>
      ${o.uid ? `<button class="pv-btn ghost" data-mod="${o.blocked ? 'unblock' : 'block'}">${o.blocked ? 'Desbloquear' : 'Bloquear'} ${esc(o.name || 'esta pessoa')}</button>
      <p class="cv-tip" style="text-align:left">Ao bloquear, vocês não conversam mais e as publicações dessa pessoa somem do seu mural.</p>` : ''}
    </section>`;
}
modBox.addEventListener('click', async e => {
  if (e.target === modBox) { MOD.open = null; modRender(); return; }
  const b = e.target.closest('[data-mod]');
  if (!b) return;
  const a = b.dataset.mod, o = MOD.open;
  if (a === 'close') { MOD.open = null; modRender(); }
  else if (a === 'send') {
    const reason = (modBox.querySelector('input[name=mod-r]:checked') || {}).value || '';
    MOD.busy = true; modRender();
    try {
      await U.call('report', { type: o.type, target: o.uid || '', targetName: o.name || '', post: o.post || '', code: o.code || '', excerpt: o.excerpt || '', reason: `${reason}${document.getElementById('mod-text').value ? ` — ${document.getElementById('mod-text').value}` : ''}` });
      MOD.sent = true;
    } catch (err) { window.VerbumShare && VerbumShare.toast(err.message); }
    MOD.busy = false; modRender();
  } else if (a === 'block' || a === 'unblock') {
    if (a === 'block' && !confirm(`Bloquear ${o.name || 'esta pessoa'}?`)) return;
    try {
      await U.call(a, { to: o.uid });
      o.blocked = a === 'block';
      window.VerbumShare && VerbumShare.toast(a === 'block' ? 'Pessoa bloqueada' : 'Pessoa desbloqueada');
      MOD.open = null; modRender();
      if (U.tl) U.tl = null;
      if (state.userView && typeof fwLoad === 'function') fwLoad(o.uid); else render();
    } catch (err) { window.VerbumShare && VerbumShare.toast(err.message); }
  }
});

// Mural: "⋯" em cada publicação de outra pessoa
const _postXMod = postX;
postX = function (p) {
  const html = _postXMod(p);
  if (p.mine) return html;
  return html.replace('</footer>', `<button class="x-more" data-action="mod-post" data-uid="${p.author.uid}" data-name="${esc(p.author.name)}" data-post="${p.id}" data-ex="${esc((p.text || '').slice(0, 200))}" aria-label="Denunciar">⋯</button></footer>`);
};
actions['mod-post'] = el => modOpen({ type: 'post', uid: el.dataset.uid, name: el.dataset.name, post: el.dataset.post, excerpt: el.dataset.ex });

// Perfil e conversa privada
const _fwProfileMod = fwProfile;
fwProfile = function () {
  const html = _fwProfileMod();
  const P = FW.prof;
  if (!P || P.loading || P.relation === 'me') return html;
  return html.replace(/(<div class="fw-top">[\s\S]*?)<span><\/span>/, `$1<button class="fw-more" data-action="mod-user" aria-label="Denunciar ou bloquear">⋯</button>`)
    .replace('<div class="fw-act">', P.blocked ? '<p class="mod-locked">🚫 Você bloqueou esta pessoa. Toque em ⋯ para desbloquear.</p><div class="fw-act">' : '<div class="fw-act">');
};
actions['mod-user'] = () => { const P = FW.prof; modOpen({ type: 'user', uid: P.user.uid, name: P.user.name, blocked: P.blocked }); };
const _groupViewMod = groupView;
groupView = function () {
  const html = _groupViewMod();
  const g = G.cache[state.groupOpen];
  if (!g || !g.info || g.info.kind !== 'dm') return html;
  const fr = ((U.me && U.me.chats && U.me.chats[state.groupOpen]) || {}).uid;
  const locked = g.info.locked;
  return html.replace('<div class="fw-dmbar">', `<div class="fw-dmbar"><button class="fw-dmmore" data-action="mod-chat" data-uid="${fr || ''}" data-name="${esc(chatName((data.groups || []).find(x => x.code === state.groupOpen), g))}" aria-label="Denunciar ou bloquear">⋯</button>`)
    .replace('<div class="pv-compose">', locked ? '<div class="mod-locked">🔒 Esta conversa está bloqueada.</div><div class="pv-compose" hidden>' : '<div class="pv-compose">');
};
actions['mod-chat'] = el => modOpen({ type: 'chat', uid: el.dataset.uid, name: el.dataset.name, code: state.groupOpen });

// ---------- Painel do responsável ----------
const ADM = { tab: 'geral', stats: null, users: null, reports: null, errors: null, q: '', busy: false, err: '' };
async function admLoad() {
  ADM.busy = true; ADM.err = ''; render();
  try {
    if (ADM.tab === 'geral') ADM.stats = await U.call('admin-stats');
    if (ADM.tab === 'pessoas' || ADM.tab === 'geral') ADM.users = (await U.call('admin-users')).users;
    if (ADM.tab === 'denuncias') ADM.reports = (await U.call('admin-reports')).reports;
    if (ADM.tab === 'erros') ADM.errors = (await U.call('admin-errors')).errors;
  } catch (err) { ADM.err = err.message; }
  ADM.busy = false; render();
}
const dt = t => t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const telFmt = t => { const d = String(t || ''); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : d; };
function adminView() {
  const S = ADM.stats;
  const tabs = [['geral', '📊 Geral'], ['pessoas', '👥 Pessoas'], ['denuncias', '🚩 Denúncias'], ['erros', '⚠️ Erros']];
  let body = '';
  if (ADM.err) body = `<p class="pv-err">${esc(ADM.err)}</p>`;
  else if (ADM.busy && !S && !ADM.users) body = '<p class="fw-empty">Carregando…</p>';
  else if (ADM.tab === 'geral' && S) {
    const max = Math.max(1, ...S.days.map(d => d.n));
    body = `
      <div class="adm-cards">
        <div><b>${S.total}</b><small>contas</small></div><div><b>${S.new7}</b><small>novas em 7 dias</small></div>
        <div><b>${S.active1}</b><small>ativas hoje</small></div><div><b>${S.active7}</b><small>ativas em 7 dias</small></div>
        <div class="${S.reportsOpen ? 'warn' : ''}"><b>${S.reportsOpen}</b><small>denúncias abertas</small></div><div class="${S.errors24 ? 'warn' : ''}"><b>${S.errors24}</b><small>erros em 24 h</small></div>
      </div>
      <div class="adm-chart"><div class="adm-lbl">Contas novas por dia (14 dias)</div><div class="adm-bars">${S.days.map(d => `<div title="${new Date(d.day).toLocaleDateString('pt-BR')}: ${d.n}"><i style="height:${Math.round(d.n / max * 100)}%"></i><span>${new Date(d.day).getDate()}</span></div>`).join('')}</div></div>
      <div class="adm-row"><span>Cadastro incompleto</span><b>${S.incomplete}</b></div>
      <div class="adm-row"><span>Contas suspensas</span><b>${S.banned}</b></div>
      ${Object.keys(S.byState).length ? `<div class="adm-lbl" style="margin-top:14px">Por estado</div><div class="adm-states">${Object.entries(S.byState).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span>${k} <b>${n}</b></span>`).join('')}</div>` : ''}`;
  } else if (ADM.tab === 'pessoas' && ADM.users) {
    const q = norm(ADM.q || '');
    const list = ADM.users.filter(u => !q || norm(`${u.name} ${u.username} ${u.email} ${u.phone} ${u.city} ${u.church}`).includes(q)).sort((a, b) => (b.created || 0) - (a.created || 0));
    body = `
      <div class="adm-tools"><input class="pv-in" id="adm-q" placeholder="Buscar nome, @, e-mail, cidade…" value="${esc(ADM.q)}"><button class="pv-btn accent sm" data-action="adm-csv">⬇ Planilha</button></div>
      <p class="adm-lbl">${list.length} ${list.length === 1 ? 'pessoa' : 'pessoas'}</p>
      <div class="adm-people">${list.slice(0, 300).map(u => `
        <div class="adm-person ${u.banned ? 'banned' : ''}">
          <div><b>${esc(u.name || '—')}</b> ${u.username ? `<small>@${esc(u.username)}</small>` : ''}${u.banned ? ' <em>suspensa</em>' : ''}</div>
          <small>${esc(u.email || '')}${u.phone ? ` · ${esc(telFmt(u.phone))}` : ''}</small>
          <small>${[u.city, u.state].filter(Boolean).map(esc).join(' / ')}${u.church ? ` · ${esc(u.church)}` : ''}${u.role ? ` · ${esc(u.role)}` : ''}</small>
          <small class="muted">Criada ${dt(u.created)} · visto ${dt(u.seen)}</small>
          <div class="adm-act">
            ${u.phone ? `<a href="https://wa.me/55${u.phone}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
            ${u.email ? `<a href="mailto:${esc(u.email)}">E-mail</a>` : ''}
            ${u.uid !== data.account.uid ? `<button data-action="adm-ban" data-uid="${u.uid}" data-ban="${u.banned ? '0' : '1'}">${u.banned ? 'Reativar' : 'Suspender'}</button>` : ''}
          </div>
        </div>`).join('')}</div>`;
  } else if (ADM.tab === 'denuncias' && ADM.reports) {
    body = ADM.reports.length ? `<div class="adm-people">${ADM.reports.map(r => `
      <div class="adm-person ${r.status !== 'aberta' ? 'closed' : ''}">
        <div><b>${r.type === 'post' ? '📝 Publicação' : r.type === 'chat' ? '💬 Conversa' : '👤 Perfil'}</b> de ${esc(r.targetName || '—')} <em>${esc(r.status)}</em></div>
        ${r.excerpt ? `<blockquote>${esc(r.excerpt)}</blockquote>` : ''}
        <small>Motivo: ${esc(r.reason || '—')}</small>
        <small class="muted">Denunciado por ${esc(r.byName || '—')} · ${dt(r.at)}</small>
        <div class="adm-act">
          ${r.type === 'post' && r.post ? `<button data-action="adm-delpost" data-owner="${r.target}" data-post="${r.post}" data-id="${r.id}">Apagar publicação</button>` : ''}
          ${r.target ? `<button data-action="adm-ban" data-uid="${r.target}" data-ban="1" data-id="${r.id}">Suspender conta</button>` : ''}
          ${r.status === 'aberta' ? `<button data-action="adm-rep" data-id="${r.id}" data-s="resolvida">Marcar resolvida</button><button data-action="adm-rep" data-id="${r.id}" data-s="ignorada">Ignorar</button>` : ''}
        </div>
      </div>`).join('')}</div>` : '<p class="fw-empty">Nenhuma denúncia. 🙏</p>';
  } else if (ADM.tab === 'erros' && ADM.errors) {
    body = ADM.errors.length ? `<div class="adm-people">${ADM.errors.map(e => `<div class="adm-person"><b>${esc(e.msg)}</b><small>${esc(e.where || '')}</small><small class="muted">${dt(e.at)} · ${esc((e.ua || '').replace(/\(.*?\)/g, '').slice(0, 60))}</small></div>`).join('')}</div>` : '<p class="fw-empty">Nenhum erro registrado. ✓</p>';
  }
  return `
    <div class="adm">
      <div class="fw-top"><button class="pv-back flat" data-action="adm-close" aria-label="Voltar">←</button><b>Painel do responsável</b><button class="fw-more" data-action="adm-reload" aria-label="Atualizar">↻</button></div>
      <nav class="bx-tabs adm-tabs">${tabs.map(([id, l]) => `<button class="${ADM.tab === id ? 'on' : ''}" data-action="adm-tab" data-t="${id}">${l}</button>`).join('')}</nav>
      ${body}
    </div>`;
}
const _renderAdm = render;
render = function () {
  if (state.admin) {
    view.innerHTML = adminView();
    document.body.classList.remove('reading', 'writing', 'preaching', 'cad-on', 'pen-on');
    return;
  }
  _renderAdm();
};
document.addEventListener('input', e => {
  if (e.target.id !== 'adm-q') return;
  ADM.q = e.target.value;
  clearTimeout(ADM.t); ADM.t = setTimeout(() => { render(); const i = document.getElementById('adm-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250);
});
const _tabAdm = actions.tab;
actions.tab = el => { state.admin = false; _tabAdm(el); };
Object.assign(actions, {
  'adm-open': () => { closeProfile(); state.admin = true; ADM.tab = 'geral'; window.scrollTo(0, 0); admLoad(); },
  'adm-close': () => { state.admin = false; render(); },
  'adm-reload': () => admLoad(),
  'adm-tab': el => { ADM.tab = el.dataset.t; admLoad(); },
  'adm-ban': async el => {
    const ban = el.dataset.ban === '1';
    if (!confirm(ban ? 'Suspender esta conta? A pessoa não consegue mais entrar.' : 'Reativar esta conta?')) return;
    try { await U.call('admin-ban', { to: el.dataset.uid, ban }); if (el.dataset.id) await U.call('admin-report-set', { id: el.dataset.id, status: 'resolvida' }); admLoad(); }
    catch (err) { alert(err.message); }
  },
  'adm-delpost': async el => {
    if (!confirm('Apagar esta publicação do mural?')) return;
    try { await U.call('admin-delpost', { owner: el.dataset.owner, post: el.dataset.post }); await U.call('admin-report-set', { id: el.dataset.id, status: 'resolvida' }); admLoad(); }
    catch (err) { alert(err.message); }
  },
  'adm-rep': async el => { try { await U.call('admin-report-set', { id: el.dataset.id, status: el.dataset.s }); admLoad(); } catch (err) { alert(err.message); } },
  'adm-csv': () => {
    const cols = [['name', 'Nome'], ['username', 'Usuário'], ['email', 'E-mail'], ['phone', 'Celular'], ['city', 'Cidade'], ['state', 'Estado'], ['church', 'Igreja'], ['role', 'Função'], ['address', 'Endereço'], ['created', 'Criada em'], ['seen', 'Último acesso']];
    const cell = v => `"${String(v === undefined || v === null ? '' : v).replace(/"/g, '""')}"`;
    const rows = (ADM.users || []).map(u => cols.map(([k]) => cell(k === 'created' || k === 'seen' ? dt(u[k]) : k === 'phone' ? telFmt(u[k]) : k === 'username' && u[k] ? `@${u[k]}` : u[k])).join(';'));
    const blob = new Blob([`﻿${cols.map(c => cell(c[1])).join(';')}\n${rows.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `cadastros-verbum-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
  },
});

// Perfil: entrada do painel (ou "sou o responsável" com o código)
const _profileHtmlAdm = profileHtml;
profileHtml = function () {
  const html = _profileHtmlAdm();
  const acc = data.account || {};
  const btn = acc.admin
    ? '<button class="pv-btn accent" data-action="adm-open">📊 Painel do responsável</button>'
    : (PS.claim ? `<div class="au-del" style="border-color:rgba(255,255,255,.15);background:rgba(255,255,255,.04)"><b>Sou o responsável pelo Verbum</b><input id="au-claim" placeholder="Código do responsável" autocapitalize="characters"><button class="pv-btn sm accent" data-au="claim-go">Confirmar</button></div>`
      : '<button class="au-link" data-au="claim" style="opacity:.6">Sou o responsável pelo Verbum</button>');
  return html.replace('<button class="au-link" data-au="privacy">', `${btn}<button class="au-link" data-au="privacy">`);
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-au=claim], [data-au=claim-go], [data-action=adm-open]');
  if (!b) return;
  if (b.dataset.action === 'adm-open') { actions['adm-open'](); return; }
  e.stopPropagation();
  if (b.dataset.au === 'claim') { PS.claim = true; sheet.innerHTML = profileHtml(); return; }
  try {
    await U.call('admin-claim', { code: document.getElementById('au-claim').value });
    data.account.admin = true; save(); PS.claim = false; sheet.innerHTML = profileHtml();
    window.VerbumShare && VerbumShare.toast('Pronto! Você é o responsável pelo Verbum.');
  } catch (err) { PS.msg = err.message; sheet.innerHTML = profileHtml(); }
}, true);
