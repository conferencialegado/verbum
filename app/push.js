/* Verbum · notificações de verdade (Web Push) */
(() => {
  const cfg = window.VERBUM_CONFIG || {};
  const PUSH_URL = (cfg.pushUrl || '').replace(/\/+$/, '');
  const K = { device: 'verbum:device', name: 'verbum:name', on: 'verbum:push', asked: 'verbum:push-asked' };

  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
    del: k => { try { localStorage.removeItem(k); } catch { /* sem armazenamento */ } },
  };

  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () =>
    (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  function deviceId() {
    let id = ls.get(K.device);
    if (!id) {
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      id = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      ls.set(K.device, id);
    }
    return id;
  }

  const active = () => ls.get(K.on) === '1' && 'Notification' in window && Notification.permission === 'granted';
  const userName = () => (ls.get(K.name) || '').trim();

  // ---------- Texto das notificações ----------
  const hourLabel = d => {
    const h = d.getHours();
    const m = d.getMinutes();
    return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
  };
  const dayStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  function whenLabel(eventAt, fireAt) {
    const diff = Math.round((dayStart(new Date(eventAt)) - dayStart(new Date(fireAt))) / 864e5);
    const ev = new Date(eventAt);
    if (diff === 0) return `hoje às ${hourLabel(ev)}`;
    if (diff === 1) return `amanhã às ${hourLabel(ev)}`;
    const wd = ev.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '');
    return `${wd}, ${ev.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, às ${hourLabel(ev)}`;
  }

  function buildItems() {
    if (typeof data === 'undefined' || !data || !Array.isArray(data.events)) return [];
    const name = userName();
    const now = Date.now();
    return data.events
      .map(e => {
        // Se o horário do lembrete já tinha passado quando o compromisso foi criado,
        // avisa logo após a criação (o id do compromisso guarda a hora em que foi criado)
        const created = parseInt(String(e.id).slice(0, -5), 36);
        let fireAt = e.at - (Number(e.remind) || 0) * 60000;
        if (Number.isFinite(created) && created > fireAt && created < e.at) fireAt = created;
        // Título objetivo: NOME DA AGENDA - LOCAL | hoje às 20h · corpo: o assunto
        const title = (e.title || '').trim();
        const where = (e.place || '').trim();
        const n = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const head = (where && !n(title).includes(n(where)) ? `${title} - ${where}` : title).toLocaleUpperCase('pt-BR');
        const notes = (e.notes || '').trim();
        const kind = (typeof typeOf === 'function' ? typeOf(e.type).label : '') || '';
        const body = notes || [kind, (e.address || '').trim()].filter(Boolean).join(' · ') || 'Toque para ver na agenda';
        return {
          id: e.id,
          fireAt,
          title: `${head} | ${whenLabel(e.at, fireAt)}`.slice(0, 120),
          body: body.slice(0, 280),
          url: './index.html#agenda',
          tag: `ev-${e.id}`,
        };
      })
      .filter(i => i.fireAt > now - 10 * 60e3 && i.fireAt < now + 400 * 864e5)
      .sort((a, b) => a.fireAt - b.fireAt)
      .slice(0, 300);
  }

  // ---------- Servidor ----------
  async function call(action, payload) {
    const res = await fetch(`${PUSH_URL}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device: deviceId(), ...payload }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(out.error || `erro ${res.status}`), { status: res.status });
    return out;
  }

  let syncTimer = null;
  let lastSent = '';
  function scheduleSync(delay = 1200) {
    if (!active() || !PUSH_URL) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      const items = buildItems().concat(typeof window.extraPushItems === 'function' ? window.extraPushItems() : []).slice(0, 190);
      const sig = JSON.stringify(items);
      if (sig === lastSent) return;
      try {
        await call('sync', { items });
        lastSent = sig;
      } catch (err) {
        if (err.status === 404) ls.del(K.on);
      }
    }, delay);
  }

  // Toda vez que o app salva (novo compromisso, remoção…), sincroniza os lembretes
  if (typeof window.save === 'function') {
    const original = window.save;
    window.save = function () {
      const r = original.apply(this, arguments);
      scheduleSync();
      return r;
    };
  }

  function urlKey(key) {
    const s = key.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
    return Uint8Array.from(bin, c => c.charCodeAt(0));
  }

  async function enable(name) {
    if (name) ls.set(K.name, name.trim().slice(0, 40));
    // O pedido de permissão precisa ser a primeira coisa depois do toque (exigência do iPhone)
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(perm === 'denied' ? 'negado' : 'sem-resposta');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlKey(cfg.vapidPublicKey) });
    }
    await call('subscribe', { sub: sub.toJSON(), items: buildItems() });
    ls.set(K.on, '1');
    lastSent = '';
    const n = userName();
    await call('test', {
      title: 'Verbum',
      body: `${n ? `${n}, as` : 'As'} notificações estão ativas. Você vai receber os lembretes da sua agenda.`,
    });
  }

  async function disable() {
    let endpoint = '';
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) { endpoint = sub.endpoint; await sub.unsubscribe(); }
    } catch { /* ignora */ }
    try { await call('unsubscribe', { endpoint }); } catch { /* ignora */ }
    ls.del(K.on);
  }

  // ---------- Tela "Ativar notificações" ----------
  const sheet = document.createElement('div');
  sheet.className = 'sh-backdrop';
  sheet.hidden = true;
  document.body.appendChild(sheet);

  const bell = '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg>';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function bodyHtml(msg) {
    const head = `
      <div class="sh-head">
        <div>
          <div class="sh-title">Notificações da agenda</div>
          <div class="sh-sub">Receba o aviso dos seus compromissos na tela do celular, mesmo com o Verbum fechado.</div>
        </div>
        <button class="sh-x" data-push="close" aria-label="Fechar">✕</button>
      </div>`;
    const note = msg ? `<div class="sh-tip" style="margin:0 0 14px">${msg}</div>` : '';

    if (!PUSH_URL) {
      const here = location.href.split('#')[0];
      const official = cfg.appUrl && !here.startsWith(cfg.appUrl);
      return head + (official
        ? `<div class="sh-tip">Esta é a versão de teste do Verbum, que não recebe notificações.
             As notificações funcionam no Verbum instalado pelo endereço oficial:<br><b>${esc(cfg.appUrl)}</b></div>`
        : '<div class="sh-tip">O servidor de notificações ainda está sendo configurado. Volte aqui em alguns minutos.</div>');
    }
    if (isIOS && !standalone()) {
      return head + `
        <div class="sh-tip" style="margin-top:0">
          No iPhone, as notificações só funcionam com o Verbum <b>instalado na Tela de Início</b>.
          Instale primeiro e depois abra o app pelo ícone novo.
        </div>
        <button class="btn accent big block" data-push="install" style="margin-top:14px">Como instalar no iPhone</button>`;
    }
    if (!supported()) {
      return head + '<div class="sh-tip">Este navegador não recebe notificações. No Android, use o Google Chrome; no iPhone, instale pelo Safari.</div>';
    }
    if (Notification.permission === 'denied') {
      return head + `<div class="sh-tip">As notificações do Verbum estão bloqueadas.
        ${isIOS ? 'Vá em <b>Ajustes → Notificações → Verbum</b> e ative <b>Permitir Notificações</b>.'
                : 'Toque no cadeado ao lado do endereço, em <b>Permissões → Notificações</b>, e escolha <b>Permitir</b>.'}
        Depois volte aqui.</div>`;
    }
    if (active()) {
      return head + note + `
        <div class="sh-ok">✓ Notificações ativas${userName() ? ` para ${esc(userName())}` : ''}</div>
        <p class="muted small" style="margin:12px 0">Cada compromisso da agenda avisa no horário escolhido em “Lembrete”.</p>
        <div id="push-status" class="muted small" style="margin:0 0 14px;line-height:1.6">Conferindo o servidor…</div>
        <button class="btn accent block" data-push="test">${bell} Enviar notificação de teste</button>
        <button class="btn ghost block" data-push="off" style="margin-top:10px">Desativar notificações</button>`;
    }
    return head + note + `
      <label class="muted small" for="push-name" style="display:block;margin-bottom:6px">Como você quer ser chamado nos avisos?</label>
      <input id="push-name" class="input" maxlength="40" placeholder="Wesley" value="${esc(userName())}" autocomplete="given-name" style="width:100%;font-size:16px;margin-bottom:14px">
      <button class="btn accent big block" data-push="enable">${bell} Ativar notificações</button>
      <p class="muted small" style="margin-top:10px">O celular vai pedir permissão. Toque em <b>Permitir</b>.</p>`;
  }

  const fmtWhen = ts => new Date(ts).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  async function showStatus() {
    const box = document.getElementById('push-status');
    if (!box) return;
    try {
      clearTimeout(syncTimer);
      await call('sync', { items: buildItems().concat(typeof window.extraPushItems === 'function' ? window.extraPushItems() : []).slice(0, 190) });
      lastSent = JSON.stringify(buildItems());
      const st = await call('status', {});
      if (!st.hasSub) { ls.del(K.on); render('A inscrição deste aparelho expirou. Ative as notificações de novo.'); return; }
      const last = st.last
        ? `Último envio: ${esc(st.last.title)} · ${fmtWhen(st.last.at)} · ${st.last.status >= 200 && st.last.status < 300 ? 'entregue à Apple/Google ✓' : `falhou (código ${st.last.status})`}`
        : 'Nenhum envio ainda.';
      const next = st.next ? `Próximo aviso: <b>${esc(st.next.title)}</b> · ${fmtWhen(st.next.at)}` : 'Nenhum aviso agendado. Crie um compromisso na Agenda.';
      box.innerHTML = `${next}<br>${last}`;
    } catch {
      box.textContent = 'Não consegui falar com o servidor agora. Confira a internet.';
    }
  }

  function render(msg) {
    sheet.innerHTML = `<div class="sh-panel" role="dialog" aria-modal="true">${bodyHtml(msg)}</div>`;
    showStatus();
  }
  function open(msg) {
    sheet.hidden = false;
    render(msg);
    requestAnimationFrame(() => sheet.classList.add('in'));
  }
  function close() {
    sheet.classList.remove('in');
    setTimeout(() => { sheet.hidden = true; sheet.innerHTML = ''; }, 200);
    if (typeof window.render === 'function' && typeof state !== 'undefined' && state.tab === 'notices') window.render();
  }
  const toast = m => window.VerbumShare && window.VerbumShare.toast(m);

  document.addEventListener('click', async e => {
    if (e.target === sheet) { close(); return; }
    const b = e.target.closest('[data-push]');
    if (!b) return;
    const a = b.dataset.push;
    if (a === 'open') open();
    else if (a === 'close') close();
    else if (a === 'install') { close(); window.VerbumShare && window.VerbumShare.open('install'); }
    else if (a === 'enable') {
      const name = (document.getElementById('push-name') || {}).value || '';
      b.disabled = true;
      b.textContent = 'Ativando…';
      try {
        await enable(name);
        render();
        toast('Notificações ativadas ✓');
      } catch (err) {
        const msg = err.message === 'negado'
          ? 'Você tocou em “Não permitir”. Para ativar depois, libere nas configurações do celular.'
          : err.message === 'sem-resposta'
            ? 'O celular não mostrou o pedido de permissão. Toque em “Ativar notificações” de novo.'
            : 'Não consegui falar com o servidor de notificações. Confira a internet e tente de novo.';
        render(msg);
      }
    }
    else if (a === 'test') {
      b.disabled = true;
      try {
        await call('test', {});
        toast('Teste enviado — deve chegar em segundos');
      } catch (err) {
        if (err.status === 404) { ls.del(K.on); render('A inscrição expirou. Ative as notificações de novo.'); return; }
        toast('Não consegui enviar o teste agora');
      }
      b.disabled = false;
    }
    else if (a === 'off') {
      await disable();
      render();
      toast('Notificações desativadas');
    }
  });

  // ---------- Atalhos pelo endereço (#agenda, #avisos) ----------
  const HASH_TABS = { agenda: 'agenda', avisos: 'notices', biblia: 'bible', esbocos: 'outlines', comunidade: 'community' };
  function routeHash() {
    const tab = HASH_TABS[location.hash.replace('#', '')];
    if (!tab) return;
    const btn = document.querySelector(`.tabbar button[data-tab="${tab}"]`);
    if (btn) btn.click();
  }
  window.addEventListener('hashchange', routeHash);
  routeHash();

  window.VerbumPush = { active, open, sync: scheduleSync, name: userName };

  // Mantém o servidor em dia ao abrir o app e ao voltar para ele
  scheduleSync(800);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastSent = ''; scheduleSync(500); } });

  // Na primeira vez que o app abre instalado, oferece ativar as notificações
  if (standalone() && supported() && PUSH_URL && !active() && Notification.permission !== 'denied' && !ls.get(K.asked)) {
    ls.set(K.asked, '1');
    setTimeout(() => open(), 900);
  }
})();
