/* Verbum · Igreja dentro do app: página da igreja, avisos do pastor (com notificação), agenda da igreja,
   membros e conversa da igreja. Entra-se pelo link #igreja-CODIGO. */
const CH = { tab: 'avisos', form: null, busy: false, err: '' };
const churchCode = () => data.church || null;
const churchUrl = code => `${(window.VERBUM_CONFIG || {}).appUrl || location.href.split('#')[0]}#igreja-${code}`;

async function churchLoad() {
  const code = churchCode();
  if (!code || CH.loading) return;
  CH.loading = true;
  try { await G.refresh(code); } catch (err) { if (err.status === 403 || err.status === 404) { data.church = null; save(); } }
  CH.loading = false;
  if (state.tab === 'community' && state.comTab === 'church') softRender();
}

function churchHome() {
  if (!G.base()) return '<p class="pv-muted">A igreja precisa do app publicado.</p>';
  const code = churchCode();
  if (!code) {
    if (CH.form === 'new') return `
      <div class="ol-form" style="--c:#f97316">
        <h2>⛪ Página da sua igreja</h2>
        <label>Nome da igreja<input id="ch-name" placeholder="Ex.: Mevam Campo Bom" autocomplete="organization"></label>
        <label>Cidade<input id="ch-city" placeholder="Ex.: Campo Bom - RS"></label>
        <label>Sobre a igreja <small>(opcional)</small><input id="ch-about" placeholder="Ex.: Cultos domingo às 19h"></label>
        ${CH.err ? `<p class="pv-err">${esc(CH.err)}</p>` : ''}
        <div class="pv-row"><button class="pv-btn ghost" data-action="ch-cancel">Cancelar</button><button class="pv-btn accent" data-action="ch-create" ${CH.busy ? 'disabled' : ''}>${CH.busy ? 'Criando…' : 'Criar'}</button></div>
      </div>`;
    return `
      <div class="ch-empty">
        <div class="ch-ic">⛪</div>
        <h2>Sua igreja no Verbum</h2>
        <p>Avisos do pastor que chegam como notificação, agenda da igreja, lista de membros e uma conversa para todos.</p>
        <button class="pv-btn accent" data-action="ch-new">Criar a página da minha igreja</button>
        <div class="ch-join"><input class="pv-in" id="ch-link" placeholder="Ou cole o link de convite da sua igreja"><button class="pv-btn ghost sm" data-action="ch-join">Entrar</button></div>
        ${CH.err ? `<p class="pv-err">${esc(CH.err)}</p>` : ''}
      </div>`;
  }
  const c = G.cache[code];
  if (!c) { churchLoad(); return '<p class="fw-empty">Carregando a igreja…</p>'; }
  if (Date.now() - (c.at || 0) > 20000) churchLoad();
  const info = c.info || {};
  const owner = !!info.isOwner;
  const avisos = (c.msgs || []).filter(m => m.kind === 'aviso').slice().reverse();
  const events = (info.events || []).filter(e => e.at > Date.now() - 3 * 3600e3);
  const inAgenda = id => data.events.some(e => e.churchEv === id);
  const tabs = [['avisos', '📣 Avisos'], ['agenda', '📅 Agenda'], ['membros', `👥 Membros (${(c.members || []).length})`]];
  return `
    <div class="ch-head">
      <div class="ch-badge">⛪</div>
      <div><h2>${esc(info.name || 'Igreja')}</h2><small>${esc(info.city || '')}${owner ? ' · você é o responsável' : ''}</small>${info.about ? `<p>${esc(info.about)}</p>` : ''}</div>
    </div>
    <div class="ch-acts">
      <button class="pv-btn accent sm" data-action="ch-invite">＋ Convidar membros</button>
      <button class="pv-btn ghost sm" data-action="group-open" data-code="${code}">💬 Conversa da igreja</button>
      ${owner ? '' : '<button class="pv-btn ghost sm" data-action="ch-leave">Sair</button>'}
    </div>
    <nav class="bx-tabs ch-tabs">${tabs.map(([id, l]) => `<button class="${CH.tab === id ? 'on' : ''}" data-action="ch-tab" data-t="${id}">${l}</button>`).join('')}</nav>
    ${CH.tab === 'avisos' ? `
      ${owner ? `<div class="ch-compose"><textarea class="pv-in" id="ch-aviso" rows="3" placeholder="Escreva um aviso para a igreja. Todos recebem notificação."></textarea><button class="pv-btn accent sm" data-action="ch-aviso">Enviar aviso</button></div>` : ''}
      ${avisos.length ? avisos.map(m => `<article class="ch-aviso"><header><b>${esc(m.mine ? profile().name : m.name || 'Pastor')}</b><span>${timeAgo(m.at)}</span></header><p>${esc(m.text)}</p></article>`).join('') : '<p class="fw-empty">Nenhum aviso ainda.</p>'}`
    : CH.tab === 'agenda' ? `
      ${owner ? (CH.form === 'ev' ? `
        <div class="ol-form" style="--c:#3b82f6">
          <label>Evento<input id="ch-ev-t" placeholder="Ex.: Culto de Santa Ceia"></label>
          <div class="au-two"><label>Data<input id="ch-ev-d" type="date"></label><label>Hora<input id="ch-ev-h" type="time" value="19:30"></label></div>
          <label>Local <small>(opcional)</small><input id="ch-ev-p" placeholder="Templo principal"></label>
          <div class="pv-row"><button class="pv-btn ghost" data-action="ch-ev-cancel">Cancelar</button><button class="pv-btn accent" data-action="ch-ev-save">Publicar na agenda</button></div>
        </div>` : '<button class="pv-btn ghost sm" data-action="ch-ev-new" style="margin-bottom:12px">＋ Novo evento da igreja</button>') : ''}
      ${events.length ? events.map(e => { const d = new Date(e.at); return `
        <article class="pv-event ch-ev" style="--c:#3b82f6">
          <div class="pv-when"><b>${d.getDate()}</b><span>${d.toLocaleDateString('pt-BR', { month: 'short' })}</span></div>
          <div class="ch-ev-main"><b>${esc(e.title)}</b><small>${d.toLocaleDateString('pt-BR', { weekday: 'long' })} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}${e.place ? ` · ${esc(e.place)}` : ''}</small></div>
          ${inAgenda(e.id) ? '<span class="fd-ok">✓ Na agenda</span>' : `<button class="pv-btn sm" data-action="ch-ev-add" data-id="${e.id}">＋ Minha agenda</button>`}
          ${owner ? `<button class="ch-x" data-action="ch-ev-del" data-id="${e.id}" aria-label="Apagar">✕</button>` : ''}
        </article>`; }).join('') : '<p class="fw-empty">Nenhum evento marcado.</p>'}`
    : `<div class="ch-members">${(c.members || []).map(m => `<div class="ch-mem">${avatar(m.name, m.color, 40, m.photo)}<b>${esc(m.name)}</b>${m.uid && m.uid !== (data.account || {}).uid ? `<button class="pv-btn ghost sm" data-action="fw-open" data-uid="${m.uid}">Perfil</button>` : ''}</div>`).join('')}</div>`}`;
}

async function churchJoin(code) {
  CH.busy = true; CH.err = '';
  try {
    await G.call('join', { code });
    await G.refresh(code);
    if ((G.cache[code].info || {}).kind !== 'church') throw new Error('Este link não é de uma igreja.');
    data.church = code;
    if (!(data.groups || []).some(g => g.code === code)) data.groups = [...(data.groups || []), { code, name: G.cache[code].info.name, seen: 0 }];
    save();
    U.call('addchat', { code }).catch(() => {});
    state.tab = 'community'; state.comTab = 'church';
    window.VerbumShare && VerbumShare.toast(`Bem-vindo à ${G.cache[code].info.name} ⛪`);
  } catch (err) { CH.err = err.message || 'Não consegui entrar.'; }
  CH.busy = false; render();
}

Object.assign(actions, {
  'ch-new': () => { CH.form = 'new'; CH.err = ''; render(); },
  'ch-cancel': () => { CH.form = null; render(); },
  'ch-create': async () => {
    const name = document.getElementById('ch-name').value.trim();
    if (name.length < 3) { CH.err = 'Escreva o nome da igreja.'; render(); return; }
    CH.busy = true; render();
    try {
      const out = await G.call('create', { kind: 'church', groupName: name, city: document.getElementById('ch-city').value.trim(), about: document.getElementById('ch-about').value.trim() });
      data.church = out.code;
      data.groups = [...(data.groups || []), { code: out.code, name, seen: 0 }];
      save();
      U.call('addchat', { code: out.code }).catch(() => {});
      CH.form = null; await G.refresh(out.code);
    } catch (err) { CH.err = err.message; }
    CH.busy = false; render();
  },
  'ch-join': () => {
    const v = document.getElementById('ch-link').value.trim();
    const m = v.match(/(?:igreja-|convite-)?([a-z0-9]{10})\s*$/);
    if (!m) { CH.err = 'Cole o link que o pastor enviou.'; render(); return; }
    churchJoin(m[1]);
  },
  'ch-tab': el => { CH.tab = el.dataset.t; CH.form = null; render(); },
  'ch-invite': async () => {
    const url = churchUrl(churchCode());
    const name = ((G.cache[churchCode()] || {}).info || {}).name || 'nossa igreja';
    const text = `Entre na ${name} no Verbum: avisos, agenda e conversa da igreja. ${url}`;
    if (navigator.share) { try { await navigator.share({ title: name, text, url }); return; } catch { return; } }
    try { await navigator.clipboard.writeText(text); window.VerbumShare && VerbumShare.toast('Link copiado. Mande no grupo da igreja.'); } catch { prompt('Copie o link:', url); }
  },
  'ch-leave': async () => {
    if (!confirm('Sair desta igreja no Verbum?')) return;
    try { await G.call('leave', { code: churchCode() }); } catch { /* ok */ }
    data.groups = (data.groups || []).filter(g => g.code !== churchCode());
    data.church = null; save(); render();
  },
  'ch-aviso': async () => {
    const t = document.getElementById('ch-aviso').value.trim();
    if (!t) return;
    try { await G.call('aviso', { code: churchCode(), text: t }); await G.refresh(churchCode()); window.VerbumShare && VerbumShare.toast('Aviso enviado para a igreja 📣'); }
    catch (err) { window.VerbumShare && VerbumShare.toast(err.message); }
    render();
  },
  'ch-ev-new': () => { CH.form = 'ev'; render(); const d = document.getElementById('ch-ev-d'); if (d) d.value = new Date(Date.now() + 864e5).toISOString().slice(0, 10); },
  'ch-ev-cancel': () => { CH.form = null; render(); },
  'ch-ev-save': async () => {
    const t = document.getElementById('ch-ev-t').value.trim(), d = document.getElementById('ch-ev-d').value, h = document.getElementById('ch-ev-h').value || '19:00';
    if (!t || !d) { window.VerbumShare && VerbumShare.toast('Escreva o evento e a data.'); return; }
    try { await G.call('event-add', { code: churchCode(), title: t, at: +new Date(`${d}T${h}`), place: document.getElementById('ch-ev-p').value.trim() }); await G.refresh(churchCode()); CH.form = null; }
    catch (err) { window.VerbumShare && VerbumShare.toast(err.message); }
    render();
  },
  'ch-ev-del': async el => { if (!confirm('Apagar este evento?')) return; try { await G.call('event-del', { code: churchCode(), id: el.dataset.id }); await G.refresh(churchCode()); } catch { /* ok */ } render(); },
  'ch-ev-add': el => {
    const c = G.cache[churchCode()], e = (c.info.events || []).find(x => x.id === el.dataset.id);
    if (!e) return;
    data.events.push({ id: uid(), type: 'externa', title: e.title, at: e.at, place: e.place || c.info.name, address: '', notes: e.notes || '', remind: 60, churchEv: e.id });
    save();
    try { window.VerbumPush && VerbumPush.sync(); } catch { /* ok */ }
    render();
    window.VerbumShare && VerbumShare.toast('Adicionado à sua agenda com lembrete 1 hora antes');
  },
});

// Link de convite da igreja (#igreja-xxxxxxxxxx)
function churchHash() {
  const m = location.hash.match(/^#igreja-([a-z0-9]{10})$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname);
  if (!AUTH.logged()) { data.pendingChurch = m[1]; save(); return; }
  churchJoin(m[1]);
}
window.addEventListener('hashchange', churchHash);
setTimeout(churchHash, 800);
setInterval(() => { if (data.pendingChurch && AUTH.logged() && gate.hidden) { const c = data.pendingChurch; data.pendingChurch = null; save(); churchJoin(c); } }, 2000);
