/* Verbum · encontrar amigos: sugestões (amigos em comum) e busca pelos contatos (e-mail e celular). */
const FD = { people: null, at: 0, loading: false, found: null, sent: {}, open: false, err: '', busy: false };

async function fdLoad(force) {
  if (!AUTH.logged() || FD.loading || (!force && FD.people && Date.now() - FD.at < 300000)) return;
  FD.loading = true;
  try { const out = await U.call('suggest'); FD.people = out.people || []; FD.at = Date.now(); }
  catch { FD.people = FD.people || []; }
  FD.loading = false;
  if (state.tab === 'community' && state.comTab === 'groups' && !state.gOpen) softRender();
}

const fdCard = x => `
  <div class="fd-card">
    ${avatar(x.name, x.color, 56, x.photo)}
    <b>${esc(x.name)}</b>
    <small>${x.mutualCount ? `${x.mutualCount} ${x.mutualCount === 1 ? 'amigo' : 'amigos'} em comum` : x.bio ? esc(x.bio).slice(0, 40) : 'Usa o Verbum'}</small>
    ${x.friend ? '<span class="fd-ok">✓ Amigos</span>'
      : FD.sent[x.uid] ? '<span class="fd-ok">Pedido enviado</span>'
      : `<button class="pv-btn accent sm" data-action="fd-add" data-uid="${x.uid}">＋ Adicionar</button>`}
  </div>`;

function fdSheet() {
  const canPick = 'contacts' in navigator && 'select' in navigator.contacts;
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  return `
    <div class="pv-sheet fd-sheet">
      <div class="fd-sh-head"><b>Encontrar amigos no Verbum</b><button data-action="fd-close" aria-label="Fechar">✕</button></div>
      ${canPick ? `
        <button class="pv-btn accent" data-action="fd-contacts">📇 Procurar nos meus contatos</button>
        <p class="pv-muted fd-small">Você escolhe quais contatos enviar. O Verbum só confere quem já tem conta e não guarda sua agenda.</p>`
      : `<p class="pv-muted fd-small">${isIOS ? 'No iPhone, o navegador não deixa apps da web lerem a agenda de contatos.' : 'Este navegador não permite ler a agenda de contatos.'} Cole abaixo e-mails ou celulares (um por linha ou separados por vírgula). Dá para copiar da agenda ou de um grupo do WhatsApp.</p>`}
      <textarea class="pv-in" id="fd-list" rows="4" placeholder="pastor@igreja.com&#10;(51) 99999-8888&#10;ana@email.com"></textarea>
      <button class="pv-btn ${canPick ? 'ghost' : 'accent'}" data-action="fd-find" ${FD.busy ? 'disabled' : ''}>${FD.busy ? 'Procurando…' : '🔎 Procurar quem já usa'}</button>
      ${FD.err ? `<p class="pv-err">${esc(FD.err)}</p>` : ''}
      ${FD.found ? (FD.found.length
        ? `<div class="fd-label">Encontramos ${FD.found.length} ${FD.found.length === 1 ? 'pessoa' : 'pessoas'}</div><div class="fd-rail">${FD.found.map(fdCard).join('')}</div>`
        : '<p class="pv-muted fd-small">Ninguém desta lista usa o Verbum ainda. Que tal convidar pelo WhatsApp com o seu link?</p>') : ''}
      <div class="fd-tip">💡 Para os amigos te acharem pelo celular, cadastre o seu em <b>Perfil → Celular</b>.</div>
    </div>`;
}

function fdSection() {
  if (!AUTH.logged()) return '';
  fdLoad();
  const ppl = FD.people || [];
  return `
    ${FD.open ? fdSheet() : ''}
    <div class="fd-head">
      <b>Pessoas que você talvez conheça</b>
      <button class="fd-find" data-action="fd-open">📇 Encontrar amigos</button>
    </div>
    ${ppl.length ? `<div class="fd-rail">${ppl.map(fdCard).join('')}</div>`
      : `<p class="pv-muted fd-small" style="margin:0 2px 14px">${FD.loading ? 'Procurando sugestões…' : 'Quando seus amigos tiverem amigos no Verbum, eles aparecem aqui. Procure também pelos seus contatos.'}</p>`}`;
}

const _groupsHomeFd = groupsHome;
groupsHome = function () {
  const html = _groupsHomeFd();
  if (!G.base()) return html;
  // logo depois do cartão "Você" e do menu ＋
  const i = html.search(/<p class="pv-err">|<div class="pv-glist">|<div class="pv-empty">/);
  return i > 0 ? html.slice(0, i) + fdSection() + html.slice(i) : html + fdSection();
};

function parseList(t) {
  const parts = String(t || '').split(/[\n,;]+/).map(x => x.trim()).filter(Boolean);
  return { emails: parts.filter(x => x.includes('@')), phones: parts.filter(x => !x.includes('@') && x.replace(/\D/g, '').length >= 10) };
}

async function fdSearch(list) {
  if (!list.emails.length && !list.phones.length) { FD.err = 'Cole pelo menos um e-mail ou celular com DDD.'; render(); return; }
  FD.busy = true; FD.err = ''; render();
  try { const out = await U.call('find', list); FD.found = out.people || []; }
  catch (err) { FD.err = err.message || 'Não consegui procurar agora.'; }
  FD.busy = false; render();
}

Object.assign(actions, {
  'fd-open': () => { FD.open = true; FD.found = null; FD.err = ''; render(); },
  'fd-close': () => { FD.open = false; render(); },
  'fd-find': () => fdSearch(parseList((document.getElementById('fd-list') || {}).value)),
  'fd-contacts': async () => {
    try {
      const cs = await navigator.contacts.select(['email', 'tel'], { multiple: true });
      const list = { emails: [], phones: [] };
      cs.forEach(c => { (c.email || []).forEach(e => list.emails.push(e)); (c.tel || []).forEach(t => list.phones.push(t)); });
      fdSearch(list);
    } catch { /* cancelou */ }
  },
  'fd-add': async el => {
    const uid = el.dataset.uid;
    el.disabled = true; el.textContent = 'Enviando…';
    try {
      const out = await U.call('request', { to: uid });
      FD.sent[uid] = true;
      window.VerbumShare && VerbumShare.toast(out.already ? 'Vocês já são amigos' : `Pedido enviado para ${out.name} ✓`);
    } catch (err) { window.VerbumShare && VerbumShare.toast(err.message); }
    render();
  },
});

// ---------- Perfil: celular e privacidade ----------
const _profileHtmlFd = profileHtml;
profileHtml = function () {
  const acc = data.account || {};
  const html = _profileHtmlFd();
  return html.replace('<button class="pv-btn accent" data-au="save">', `
      <label>Celular <small style="display:inline;font-weight:400;opacity:.7">(opcional, para amigos te encontrarem)</small><input id="au-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(51) 99999-8888" value="${esc(acc.phone || '')}"></label>
      <label class="au-check"><input type="checkbox" id="au-disc" ${acc.discover === false ? '' : 'checked'}> Aparecer nas sugestões de amigos e na busca por contatos</label>
      <button class="pv-btn accent" data-au="save">`);
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-au=save]');
  if (!b || !AUTH.logged()) return;
  const phone = (document.getElementById('au-phone') || {}).value;
  const disc = (document.getElementById('au-disc') || {}).checked;
  if (phone === undefined) return;
  const acc = data.account;
  if ((phone || '') === (acc.phone || '') && disc === (acc.discover !== false)) return;
  try {
    const out = await U.call('phone', { phone, discover: disc });
    acc.phone = phone; acc.discover = out.discover; save();
  } catch (err) { window.VerbumShare && VerbumShare.toast(err.message); }
}, true);
