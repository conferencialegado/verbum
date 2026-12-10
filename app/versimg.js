/* Verbum · versículo em imagem para status do WhatsApp e stories do Instagram. */
const VI = { open: false, art: 'amanhecer', fmt: 'story', text: '', ref: '', url: '' };
const viBox = document.createElement('div');
viBox.className = 'cv-bg vi-bg'; viBox.hidden = true;
document.body.appendChild(viBox);

function viWrap(g, text, maxW) {
  const words = text.split(/\s+/), lines = [];
  let cur = '';
  words.forEach(w => { const t = cur ? `${cur} ${w}` : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
  if (cur) lines.push(cur);
  return lines;
}
async function viDraw() {
  const W = 1080, H = VI.fmt === 'story' ? 1920 : 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  try { await document.fonts.load('400 60px Literata'); } catch { /* usa a fonte padrão */ }
  const img = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = artUrl(VI.art); });
  if (img) { const k = Math.max(W / img.width, H / img.height); g.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k); }
  else { g.fillStyle = '#0e1526'; g.fillRect(0, 0, W, H); }
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(6,9,20,.35)'); grad.addColorStop(0.5, 'rgba(6,9,20,.55)'); grad.addColorStop(1, 'rgba(6,9,20,.8)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const text = `“${VI.text}”`;
  let size = 76, lines;
  const maxW = W - 180, maxH = H * (VI.fmt === 'story' ? 0.5 : 0.56);
  do { g.font = `400 ${size}px Literata, Georgia, serif`; lines = viWrap(g, text, maxW); size -= 4; } while (lines.length * size * 1.35 > maxH && size > 34);
  size += 4;
  const lh = size * 1.35, total = lines.length * lh;
  let y = H / 2 - total / 2 + size * 0.8;
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 18;
  lines.forEach(l => { g.fillText(l, W / 2, y); y += lh; });
  g.shadowBlur = 0;
  g.font = '700 34px system-ui, -apple-system, sans-serif'; g.fillStyle = '#fdba74';
  g.fillText(VI.ref.toUpperCase(), W / 2, y + 40);
  g.fillStyle = 'rgba(253,186,116,.7)'; g.fillRect(W / 2 - 40, y + 70, 80, 3);
  g.font = '600 30px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.75)';
  g.fillText('Verbum', W / 2, H - (VI.fmt === 'story' ? 160 : 70));
  return c;
}
async function viRender() {
  if (!VI.open) { viBox.hidden = true; viBox.innerHTML = ''; return; }
  viBox.hidden = false;
  if (!viBox.querySelector('.vi')) viBox.innerHTML = `<section class="cv vi"><header><b>Versículo em imagem</b><button data-vi="close" aria-label="Fechar">✕</button></header><div class="vi-prev"><p class="fw-empty">Criando a imagem…</p></div><div class="vi-ctl"></div></section>`;
  const c = await viDraw();
  VI.canvas = c;
  viBox.querySelector('.vi-prev').innerHTML = `<img src="${c.toDataURL('image/jpeg', 0.85)}" alt="Prévia" class="${VI.fmt}">`;
  viBox.querySelector('.vi-ctl').innerHTML = `
    <div class="snd-seg"><button class="${VI.fmt === 'story' ? 'on' : ''}" data-vi="fmt" data-f="story">Status / Stories</button><button class="${VI.fmt === 'feed' ? 'on' : ''}" data-vi="fmt" data-f="feed">Publicação</button></div>
    <div class="cv-arts">${ART.map(a => `<button class="${VI.art === a.id ? 'on' : ''}" data-vi="art" data-a="${a.id}" style="background-image:url('${artUrl(a.id)}')" title="${a.label}"><span>${a.label}</span></button>`).join('')}</div>
    <div class="cv-act"><button class="pv-btn ghost" data-vi="save">⬇ Baixar</button><button class="pv-btn accent" data-vi="share">Compartilhar</button></div>`;
}
viBox.addEventListener('click', async e => {
  if (e.target === viBox) { VI.open = false; viRender(); return; }
  const b = e.target.closest('[data-vi]');
  if (!b) return;
  const a = b.dataset.vi;
  if (a === 'close') { VI.open = false; viRender(); }
  else if (a === 'fmt') { VI.fmt = b.dataset.f; viRender(); }
  else if (a === 'art') { VI.art = b.dataset.a; viRender(); }
  else if (a === 'save' || a === 'share') {
    const blob = await new Promise(r => VI.canvas.toBlob(r, 'image/jpeg', 0.92));
    const name = `${VI.ref.replace(/[^\wÀ-ú]+/g, '-')}-verbum.jpg`;
    const file = new File([blob], name, { type: 'image/jpeg' });
    if (a === 'share' && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: `${VI.ref} · Verbum` }); return; } catch { return; }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    window.VerbumShare && VerbumShare.toast('Imagem salva. No iPhone, toque e segure a imagem para salvar nas Fotos.');
  }
});
actions['bx-img'] = () => {
  const { t, ref } = verseQuote(state.book, state.chapter || 1, state.study.v);
  Object.assign(VI, { open: true, text: t, ref });
  viBox.innerHTML = '';
  viRender();
};
// Botão no painel do versículo
const _studySheetVi = studySheet;
studySheet = function (cmp) {
  return _studySheetVi(cmp).replace('<button data-action="bx-copy">📋 Copiar</button>', '<button data-action="bx-copy">📋 Copiar</button><button data-action="bx-img">🖼 Imagem</button>');
};
