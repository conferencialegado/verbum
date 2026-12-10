/* Verbum · capas e imagens ilustrativas dos devocionais (com ajuste da foto). */
const ART = [
  { id: 'amanhecer', label: 'Amanhecer' }, { id: 'cruz', label: 'Cruz no monte' }, { id: 'estrelas', label: 'Noite estrelada' },
  { id: 'lago', label: 'Águas tranquilas' }, { id: 'trigo', label: 'Campo de trigo' }, { id: 'oliveira', label: 'Oliveira' },
  { id: 'mar', label: 'Mar e luz' }, { id: 'caminho', label: 'Caminho' },
];
const artUrl = id => `art/${id}.jpg`;
const DEVO_ART = { 'spurgeon-manha': 'amanhecer', 'verbum-centro': 'cruz' };
const ART_WORDS = [
  [/cruz|aliança|salva|sangue|cordeiro|centro|cristo|graça/, 'cruz'],
  [/luz|manhã|amanhecer|novo|criação|criado/, 'amanhecer'],
  [/ora[çc]|perseverai|getsêmani|joelho/, 'oliveira'],
  [/fruto|colheita|seara|semente|cresc|terra/, 'trigo'],
  [/ansiedade|cuidado|paz|descanso|águas|calma/, 'lago'],
  [/noite|estrela|abraão|promessa/, 'estrelas'],
  [/mar|tempestade|onda|esperança/, 'mar'],
  [/caminho|escritura|palavra|seguir|viver/, 'caminho'],
];
const hashN = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function devoCoverSrc(d) {
  const own = (data.devoCovers || {})[d.id] || d.img;
  if (own) return own.startsWith('art:') ? artUrl(own.slice(4)) : own;
  return artUrl(DEVO_ART[d.id] || ART[hashN(d.id) % ART.length].id);
}
window.devoCoverCss = (d, extra = '') =>
  `background:linear-gradient(180deg, rgba(6,9,20,.08) 0%, rgba(6,9,20,.32) 45%, rgba(6,9,20,.93) 100%), url('${devoCoverSrc(d)}') center / cover no-repeat, ${d.colors ? d.colors[0] : '#0e1526'};${extra}`;

function dayArt(d, i) {
  const day = d.days[i] || {};
  if (day.img) return day.img;
  const t = norm(`${day.title || ''} ${day.verse || ''}`);
  const hit = ART_WORDS.find(([re]) => re.test(t));
  return artUrl(hit ? hit[1] : ART[(hashN(d.id) + i) % ART.length].id);
}

// Leitura: imagem ilustrativa no topo de cada dia
const _devoReader = devoReader;
devoReader = function () {
  const html = _devoReader();
  const d = devoById(state.devoOpen);
  if (!d || state.devoDay === null || state.devoDay === undefined) return html;
  return html.replace('<div class="pv-read-author">', `<figure class="pv-read-art" style="background-image:url('${dayArt(d, state.devoDay)}')"></figure><div class="pv-read-author">`);
};

// Página do devocional: botão para trocar a capa
const _devoDetail = devoDetail;
devoDetail = function () {
  const html = _devoDetail();
  const d = devoById(state.devoOpen);
  if (!d) return html;
  return html.replace('<button class="pv-back" data-action="devo-close" aria-label="Voltar">←</button>',
    `<button class="pv-back" data-action="devo-close" aria-label="Voltar">←</button><button class="pv-coverbtn" data-action="cover-open" data-id="${esc(d.id)}">🖼 Capa</button>`);
};

// Publicar devocional: campo de foto de capa
const _devoEditor = devoEditor;
devoEditor = function () {
  const html = _devoEditor();
  const e = state.devoEdit;
  const src = e.img ? (e.img.startsWith('art:') ? artUrl(e.img.slice(4)) : e.img) : '';
  return html.replace('<label class="pv-lbl">Título da série', `
      <div class="pv-lbl">Foto de capa
        <button class="cv-pick ${src ? 'has' : ''}" data-action="cover-open" data-id="__draft" style="${src ? `background-image:url('${src}')` : ''}">
          ${src ? '<span>Trocar ou ajustar</span>' : '<b>🖼</b><span>Escolher foto de capa</span><small>Ideal: 1600 × 900 px, deitada (16:9)</small>'}
        </button>
      </div>
      <label class="pv-lbl">Título da série`);
};
const _devoSave = actions['devo-save'];
actions['devo-save'] = () => {
  const img = state.devoEdit && state.devoEdit.img;
  const before = (data.myDevos || []).length;
  _devoSave();
  if (img && (data.myDevos || []).length > before) { data.myDevos[data.myDevos.length - 1].img = img; save(); render(); }
};

// ---------- Editor de capa: escolher, arrastar e dar zoom ----------
const CV = { id: null, src: '', img: null, x: 0, y: 0, z: 1, drag: null, art: null };
const cvBox = document.createElement('div');
cvBox.className = 'cv-bg';
cvBox.hidden = true;
document.body.appendChild(cvBox);

function cvOpen(id) {
  const cur = id === '__draft' ? (state.devoEdit || {}).img : ((data.devoCovers || {})[id] || (devoById(id) || {}).img);
  Object.assign(CV, { id, src: '', img: null, x: 0, y: 0, z: 1, art: null });
  if (cur && cur.startsWith('art:')) CV.art = cur.slice(4);
  else if (cur) cvLoad(cur);
  else if (id !== '__draft') CV.art = DEVO_ART[id] || ART[hashN(id) % ART.length].id;
  cvRender();
}
function cvLoad(src) {
  const im = new Image();
  im.onload = () => { CV.img = im; CV.src = src; CV.art = null; CV.x = 0; CV.y = 0; CV.z = 1; cvRender(); };
  im.src = src;
}
function cvRender() {
  if (!CV.id) { cvBox.hidden = true; cvBox.innerHTML = ''; return; }
  cvBox.hidden = false;
  const preview = CV.img
    ? `<img id="cv-img" src="${CV.src}" alt="" draggable="false" style="${cvStyle()}">`
    : `<img src="${artUrl(CV.art || 'amanhecer')}" alt="" style="width:100%;height:100%;object-fit:cover">`;
  cvBox.innerHTML = `
    <section class="cv" role="dialog" aria-label="Foto de capa">
      <header><b>Foto de capa</b><button data-cv="close" aria-label="Fechar">✕</button></header>
      <div class="cv-frame" id="cv-frame">${preview}<div class="cv-shade"></div><div class="cv-grid"></div></div>
      ${CV.img ? `
        <div class="cv-zoom"><span>－</span><input type="range" id="cv-z" min="1" max="3" step="0.01" value="${CV.z}"><span>＋</span></div>
        <p class="cv-tip">Arraste a foto para posicionar · use o controle para aproximar</p>` : ''}
      <label class="pv-btn ghost cv-up">📷 Usar foto do celular<input type="file" accept="image/*" id="cv-file" hidden></label>
      <p class="cv-tip">Tamanho ideal: <b>1600 × 900 px</b>, foto deitada (16:9). Fotos de outros tamanhos você ajusta aqui.</p>
      <div class="cv-label">Ou escolha uma ilustração do Verbum</div>
      <div class="cv-arts">${ART.map(a => `<button class="${CV.art === a.id && !CV.img ? 'on' : ''}" data-cv="art" data-a="${a.id}" style="background-image:url('${artUrl(a.id)}')" title="${a.label}"><span>${a.label}</span></button>`).join('')}</div>
      <div class="cv-act">
        ${CV.id !== '__draft' ? '<button class="pv-btn ghost" data-cv="reset">Restaurar padrão</button>' : ''}
        <button class="pv-btn accent" data-cv="save">Salvar capa</button>
      </div>
    </section>`;
}
// A foto cobre a moldura 16:9; x/y em % do que sobra para arrastar
function cvGeom() {
  const f = document.getElementById('cv-frame');
  const fw = f ? f.clientWidth : 640, fh = fw * 9 / 16;
  const im = CV.img;
  const base = Math.max(fw / im.width, fh / im.height) * CV.z;
  const w = im.width * base, h = im.height * base;
  return { fw, fh, w, h };
}
function cvStyle() {
  const { fw, fh, w, h } = cvGeom();
  CV.x = Math.max(fw - w, Math.min(0, CV.x));
  CV.y = Math.max(fh - h, Math.min(0, CV.y));
  if (CV.cx !== undefined) { /* posição já ajustada */ }
  return `position:absolute;left:${CV.x}px;top:${CV.y}px;width:${w}px;height:${h}px;max-width:none;touch-action:none`;
}
function cvCenter() { const { fw, fh, w, h } = cvGeom(); CV.x = (fw - w) / 2; CV.y = (fh - h) / 2; }
function cvApply() { const el = document.getElementById('cv-img'); if (el) el.setAttribute('style', cvStyle()); }

function cvExport() {
  const { fw, w, h } = cvGeom();
  const k = 1600 / fw;
  const c = document.createElement('canvas'); c.width = 1600; c.height = 900;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 1600, 900);
  g.drawImage(CV.img, CV.x * k, CV.y * k, w * k, h * k);
  let q = 0.82, out = c.toDataURL('image/jpeg', q);
  while (out.length > 380000 && q > 0.5) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
  return out;
}

cvBox.addEventListener('click', e => {
  if (CV.moved) { CV.moved = false; return; }
  if (e.target === cvBox) { CV.id = null; cvRender(); return; }
  const b = e.target.closest('[data-cv]');
  if (!b) return;
  const a = b.dataset.cv;
  if (a === 'close') { CV.id = null; cvRender(); }
  else if (a === 'art') { CV.art = b.dataset.a; CV.img = null; CV.src = ''; cvRender(); }
  else if (a === 'reset') { if (data.devoCovers) delete data.devoCovers[CV.id]; save(); CV.id = null; cvRender(); render(); }
  else if (a === 'save') {
    const val = CV.img ? cvExport() : `art:${CV.art || 'amanhecer'}`;
    if (CV.id === '__draft') { if (state.devoEdit) state.devoEdit.img = val; }
    else { data.devoCovers = data.devoCovers || {}; data.devoCovers[CV.id] = val; save(); }
    CV.id = null; cvRender(); render();
  }
});
cvBox.addEventListener('change', e => {
  if (e.target.id !== 'cv-file' || !e.target.files[0]) return;
  const r = new FileReader();
  r.onload = () => {
    const im = new Image();
    im.onload = () => {
      // Reduz fotos grandes antes de ajustar
      const s = Math.min(1, 2400 / Math.max(im.width, im.height));
      const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const small = new Image();
      small.onload = () => { CV.img = small; CV.src = small.src; CV.art = null; CV.z = 1; cvRender(); cvCenter(); cvApply(); };
      small.src = c.toDataURL('image/jpeg', 0.9);
    };
    im.src = r.result;
  };
  r.readAsDataURL(e.target.files[0]);
});
cvBox.addEventListener('input', e => {
  if (e.target.id !== 'cv-z') return;
  const before = cvGeom();
  const cx = (before.fw / 2 - CV.x) / before.w, cy = (before.fh / 2 - CV.y) / before.h;
  CV.z = +e.target.value;
  const after = cvGeom();
  CV.x = after.fw / 2 - cx * after.w; CV.y = after.fh / 2 - cy * after.h;
  cvApply();
});
cvBox.addEventListener('pointerdown', e => {
  if (e.target.id !== 'cv-img') return;
  e.preventDefault();
  CV.drag = [e.clientX, e.clientY, CV.x, CV.y];
  CV.moved = false;
  e.target.setPointerCapture(e.pointerId);
});
cvBox.addEventListener('pointermove', e => {
  if (!CV.drag) return;
  if (Math.abs(e.clientX - CV.drag[0]) + Math.abs(e.clientY - CV.drag[1]) > 3) CV.moved = true;
  CV.x = CV.drag[2] + e.clientX - CV.drag[0];
  CV.y = CV.drag[3] + e.clientY - CV.drag[1];
  cvApply();
});
cvBox.addEventListener('pointerup', () => { CV.drag = null; setTimeout(() => { CV.moved = false; }, 50); });

actions['cover-open'] = el => cvOpen(el.dataset.id);
