/* Verbum · compartilhar e instalar no celular */
(() => {
  // Link público do app. Troque aqui se o Verbum ganhar um endereço próprio.
  const SHARE_URL = (window.VERBUM_CONFIG && (window.VERBUM_CONFIG.shareUrl || window.VERBUM_CONFIG.appUrl)) || location.href.split('#')[0];
  const SHARE_TITLE = 'Verbum — palavra viva';
  const SHARE_TEXT = 'Conheça o Verbum: esboços de pregação, Bíblia, agenda e avisos num só app para pastores.';

  let installEvent = null;
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isInstalled = () =>
    (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installEvent = e;
    refreshSheet();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    toast('Verbum instalado no seu celular ✓');
    closeSheet();
  });

  const icon = {
    share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
    install: '<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 7v7M9 11.5l3 3 3-3M10.5 18.5h3"/></svg>',
    whats: '<svg viewBox="0 0 24 24"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8c-1-.4-2.3-1.7-2.7-2.7l.8-1-1-2z"/></svg>',
    insta: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>',
    more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>'
  };

  // Botões no topo
  const topbar = document.querySelector('.topbar');
  if (topbar) {
    const actions = document.createElement('div');
    actions.className = 'top-actions';
    actions.innerHTML = `
      <button class="top-btn" data-sh="open-install" aria-label="Instalar no celular">${icon.install}<span>Instalar</span></button>
      <button class="top-btn accent" data-sh="open-share" aria-label="Compartilhar o Verbum">${icon.share}<span>Compartilhar</span></button>`;
    topbar.appendChild(actions);
  }

  // Folha (bottom sheet)
  const sheet = document.createElement('div');
  sheet.className = 'sh-backdrop';
  sheet.hidden = true;
  document.body.appendChild(sheet);
  let mode = 'share';

  function shareHtml() {
    return `
      <div class="sh-head">
        <div>
          <div class="sh-title">Compartilhar o Verbum</div>
          <div class="sh-sub">Envie o link para outro pastor ou para a sua equipe.</div>
        </div>
        <button class="sh-x" data-sh="close" aria-label="Fechar">✕</button>
      </div>

      <div class="sh-link">
        <input id="sh-url" readonly value="${SHARE_URL}" aria-label="Link do Verbum">
        <button class="btn sm accent" data-sh="copy">Copiar</button>
      </div>

      <div class="sh-grid">
        <a class="sh-opt" href="https://wa.me/?text=${encodeURIComponent(SHARE_TEXT + '\n' + SHARE_URL)}" target="_blank" rel="noopener"><span class="sh-ic" style="--c:#25d366">${icon.whats}</span>WhatsApp</a>
        <a class="sh-opt" data-sh="insta" href="https://www.instagram.com/" target="_blank" rel="noopener"><span class="sh-ic sh-insta">${icon.insta}</span>Instagram</a>
        <a class="sh-opt" href="mailto:?subject=${encodeURIComponent(SHARE_TITLE)}&body=${encodeURIComponent(SHARE_TEXT + '\n' + SHARE_URL)}"><span class="sh-ic" style="--c:#3b82f6">${icon.mail}</span>E-mail</a>
        <button class="sh-opt" data-sh="copy"><span class="sh-ic" style="--c:#64748b">${icon.copy}</span>Copiar link</button>
      </div>

      <div class="sh-tip">
        <b>No Instagram:</b> toque em “Instagram” — o link é copiado e o app abre.
        Cole o link na <b>bio</b> (Editar perfil → Links), num <b>Story</b> com a figurinha “Link” ou numa <b>DM</b>.
      </div>

      <button class="btn ghost block" data-sh="to-install" style="margin-top:14px">${icon.install} Instalar o Verbum no celular</button>`;
  }

  function installHtml() {
    const installed = isInstalled();
    const androidSteps = `
      <ol class="sh-steps">
        <li>Abra o link do Verbum no <b>Google Chrome</b>.</li>
        <li>Toque nos <b>três pontinhos ⋮</b> no canto de cima.</li>
        <li>Escolha <b>“Instalar app”</b> ou <b>“Adicionar à tela inicial”</b>.</li>
        <li>Confirme em <b>Instalar</b> e abra o Verbum pelo ícone novo.</li>
        <li>Toque em <b>“Ativar notificações”</b> para receber os lembretes da agenda.</li>
      </ol>`;
    const iosSteps = `
      <ol class="sh-steps">
        <li>Abra o link do Verbum no <b>Safari</b>.</li>
        <li>Toque no botão <b>Compartilhar</b> <span class="sh-kbd">⬆︎</span> na barra de baixo.</li>
        <li>Role e escolha <b>“Adicionar à Tela de Início”</b> e toque em <b>Adicionar</b>.</li>
        <li>Abra o Verbum pelo <b>ícone novo</b> e toque em <b>“Ativar notificações”</b>.</li>
      </ol>`;
    return `
      <div class="sh-head">
        <div>
          <div class="sh-title">Instalar no celular</div>
          <div class="sh-sub">O Verbum vira um app na sua tela inicial, em tela cheia e com ícone próprio.</div>
        </div>
        <button class="sh-x" data-sh="close" aria-label="Fechar">✕</button>
      </div>

      ${installed
        ? '<div class="sh-ok">✓ Você já está usando o Verbum instalado.</div>'
        : installEvent
          ? `<button class="btn accent big block" data-sh="install">${icon.install} Instalar agora</button>`
          : ''}

      ${!installed ? `
        <div class="sh-tabs">
          <button class="${!isIOS ? 'on' : ''}" data-sh="os" data-os="android">Android</button>
          <button class="${isIOS ? 'on' : ''}" data-sh="os" data-os="ios">iPhone</button>
        </div>
        <div data-os-pane="android" ${isIOS ? 'hidden' : ''}>${androidSteps}</div>
        <div data-os-pane="ios" ${isIOS ? '' : 'hidden'}>${iosSteps}</div>
        <div class="sh-tip">
          Se o Verbum abriu <b>dentro do Instagram</b> ou do WhatsApp, toque em <b>⋮</b> ou <b>…</b>
          e escolha <b>“Abrir no ${isIOS ? 'Safari' : 'Chrome'}”</b> antes de instalar — o navegador interno não instala apps.
        </div>
        <a class="btn ghost block sh-a" href="${chromeHref()}" target="_blank" rel="noopener" style="margin-top:12px">Abrir no ${isIOS ? 'Safari' : 'Chrome'}</a>` : ''}

      <button class="btn ghost block" data-sh="to-share" style="margin-top:10px">${icon.share} Compartilhar com alguém</button>`;
  }

  function chromeHref() {
    const bare = SHARE_URL.replace(/^https?:\/\//, '');
    if (isAndroid) return `intent://${bare}#Intent;scheme=https;package=com.android.chrome;end`;
    if (isIOS) return `x-safari-https://${bare}`;
    return SHARE_URL;
  }

  function refreshSheet() {
    if (sheet.hidden) return;
    sheet.innerHTML = `<div class="sh-panel" role="dialog" aria-modal="true">${mode === 'share' ? shareHtml() : installHtml()}</div>`;
  }
  function openSheet(m) {
    mode = m;
    sheet.hidden = false;
    refreshSheet();
    requestAnimationFrame(() => sheet.classList.add('in'));
  }
  function closeSheet() {
    sheet.classList.remove('in');
    setTimeout(() => { sheet.hidden = true; sheet.innerHTML = ''; }, 200);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      return true;
    } catch {
      const inp = document.getElementById('sh-url') || Object.assign(document.createElement('input'), { value: SHARE_URL });
      if (!inp.isConnected) document.body.appendChild(inp);
      inp.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      if (inp.id !== 'sh-url') inp.remove();
      return ok;
    }
  }

  let toastTimer;
  function toast(msg) {
    let t = document.querySelector('.sh-toast');
    if (!t) { t = document.createElement('div'); t.className = 'sh-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('in');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('in'), 2600);
  }

  document.addEventListener('click', async e => {
    if (e.target === sheet) { closeSheet(); return; }
    const b = e.target.closest('[data-sh]');
    if (!b) return;
    const a = b.dataset.sh;

    if (a === 'open-share') openSheet('share');
    else if (a === 'open-install') openSheet('install');
    else if (a === 'to-install') { mode = 'install'; refreshSheet(); }
    else if (a === 'to-share') { mode = 'share'; refreshSheet(); }
    else if (a === 'close') closeSheet();
    else if (a === 'copy') toast(await copyLink() ? 'Link copiado ✓' : 'Toque e segure o link para copiar');
    else if (a === 'insta') {
      // o link segue aberto pelo próprio <a>; aqui só copiamos antes
      const ok = await copyLink();
      toast(ok ? 'Link copiado — cole no Instagram' : 'Copie o link acima e cole no Instagram');
    }
    else if (a === 'install' && installEvent) {
      installEvent.prompt();
      const choice = await installEvent.userChoice.catch(() => null);
      installEvent = null;
      if (choice && choice.outcome === 'accepted') toast('Instalando o Verbum…');
      refreshSheet();
    }
    else if (a === 'os') {
      sheet.querySelectorAll('.sh-tabs button').forEach(x => x.classList.toggle('on', x === b));
      sheet.querySelectorAll('[data-os-pane]').forEach(p => { p.hidden = p.dataset.osPane !== b.dataset.os; });
    }
  });

  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });

  window.VerbumShare = { open: openSheet, close: closeSheet, toast };

  // Abre direto a tela de instalação se o link tiver #instalar
  if (/#instalar/.test(location.hash)) setTimeout(() => openSheet('install'), 400);
})();
