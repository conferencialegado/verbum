// Verbum: versão inicial (vanilla JS, dados salvos no navegador)
// Conteúdo de apoio (tipos de evento, esboços e glossário) fica em content.js

const KEY = 'verbum:v2';
const BIBLE_KEY = 'verbum:bible:v1';

// [nome, capítulos, testamento]
const BOOKS = [
  ['Gênesis', 50, 'AT'], ['Êxodo', 40, 'AT'], ['Levítico', 27, 'AT'], ['Números', 36, 'AT'],
  ['Deuteronômio', 34, 'AT'], ['Josué', 24, 'AT'], ['Juízes', 21, 'AT'], ['Rute', 4, 'AT'],
  ['1 Samuel', 31, 'AT'], ['2 Samuel', 24, 'AT'], ['1 Reis', 22, 'AT'], ['2 Reis', 25, 'AT'],
  ['1 Crônicas', 29, 'AT'], ['2 Crônicas', 36, 'AT'], ['Esdras', 10, 'AT'], ['Neemias', 13, 'AT'],
  ['Ester', 10, 'AT'], ['Jó', 42, 'AT'], ['Salmos', 150, 'AT'], ['Provérbios', 31, 'AT'],
  ['Eclesiastes', 12, 'AT'], ['Cantares', 8, 'AT'], ['Isaías', 66, 'AT'], ['Jeremias', 52, 'AT'],
  ['Lamentações', 5, 'AT'], ['Ezequiel', 48, 'AT'], ['Daniel', 12, 'AT'], ['Oseias', 14, 'AT'],
  ['Joel', 3, 'AT'], ['Amós', 9, 'AT'], ['Obadias', 1, 'AT'], ['Jonas', 4, 'AT'],
  ['Miqueias', 7, 'AT'], ['Naum', 3, 'AT'], ['Habacuque', 3, 'AT'], ['Sofonias', 3, 'AT'],
  ['Ageu', 2, 'AT'], ['Zacarias', 14, 'AT'], ['Malaquias', 4, 'AT'],
  ['Mateus', 28, 'NT'], ['Marcos', 16, 'NT'], ['Lucas', 24, 'NT'], ['João', 21, 'NT'],
  ['Atos', 28, 'NT'], ['Romanos', 16, 'NT'], ['1 Coríntios', 16, 'NT'], ['2 Coríntios', 13, 'NT'],
  ['Gálatas', 6, 'NT'], ['Efésios', 6, 'NT'], ['Filipenses', 4, 'NT'], ['Colossenses', 4, 'NT'],
  ['1 Tessalonicenses', 5, 'NT'], ['2 Tessalonicenses', 3, 'NT'], ['1 Timóteo', 6, 'NT'],
  ['2 Timóteo', 4, 'NT'], ['Tito', 3, 'NT'], ['Filemom', 1, 'NT'], ['Hebreus', 13, 'NT'],
  ['Tiago', 5, 'NT'], ['1 Pedro', 5, 'NT'], ['2 Pedro', 3, 'NT'], ['1 João', 5, 'NT'],
  ['2 João', 1, 'NT'], ['3 João', 1, 'NT'], ['Judas', 1, 'NT'], ['Apocalipse', 22, 'NT'],
];

// Versões da Bíblia.
// dl: versões livres (domínio público ou Creative Commons) que o app baixa e guarda no aparelho.
// imp: versões com direitos autorais; o usuário importa o próprio texto.
const VERSIONS = [
  { id: 'ARC1911', name: 'Almeida Revista e Corrigida (1911) · ortografia atual', lang: 'Português', color: '#1d4ed8', dl: true, size: 3983052 },
  { id: 'ONBV', name: 'Nova Bíblia Viva', lang: 'Português', color: '#be185d', dl: true, size: 4499729 },
  { id: 'BLIVRE', name: 'Bíblia Livre', lang: 'Português', color: '#7c2d12', dl: true, size: 3951501 },
  { id: 'BPM', name: 'Bíblia Portuguesa Mundial', lang: 'Português', color: '#0f766e', dl: true, size: 4145462 },
  { id: 'BDL', name: 'Bíblia Desbloqueada Literal', lang: 'Português', color: '#b45309', dl: true, size: 4144164 },
  { id: 'BLT', name: 'Bíblia Livre Para Todos', lang: 'Português · só Novo Testamento', color: '#6d28d9', dl: true, size: 1096575, nt: true },
  { id: 'TFTP', name: 'Tradução para Tradutores', lang: 'Português · só Novo Testamento', color: '#0e7490', dl: true, size: 1754450, nt: true },
  { id: 'KJV', name: 'King James Version', lang: 'Inglês', color: '#334155', dl: true, size: 4215611 },
  { id: 'WEB', name: 'World English Bible', lang: 'Inglês', color: '#475569', dl: true, size: 4093040 },
  { id: 'RV1909', name: 'Reina-Valera 1909', lang: 'Espanhol', color: '#9f1239', dl: true, size: 4003768 },
  { id: 'ARC', name: 'Almeida Revista e Corrigida', color: '#1e3a8a', imp: true },
  { id: 'ACF', name: 'Almeida Corrigida Fiel', color: '#7f1d1d', imp: true },
  { id: 'ARA', name: 'Almeida Revista e Atualizada', color: '#115e59', imp: true },
  { id: 'AA', name: 'Almeida Atualizada', color: '#b45309', imp: true },
  { id: 'NAA', name: 'Nova Almeida Atualizada', color: '#92400e', imp: true },
  { id: 'NVI', name: 'Nova Versão Internacional', color: '#5b21b6', imp: true },
  { id: 'NVT', name: 'Nova Versão Transformadora', color: '#9d174d', imp: true },
  { id: 'NTLH', name: 'Nova Tradução na Linguagem de Hoje', color: '#831843', imp: true },
];
const CREDITS = {
  ARC1911: 'Almeida Revista e Corrigida, edição de 1911 (domínio público), com a ortografia atualizada pelo Verbum.',
  ONBV: 'Biblica® Open Nova Bíblia Viva™, Copyright © 2007, 2010 by Biblica, Inc. Licença CC BY-SA 4.0. “Biblica” é marca registrada da Biblica, Inc. Original gratuito em biblica.com e open.bible.',
  BLIVRE: 'Bíblia Livre (BLIVRE), © Diego Santos, Mario Sérgio e Marco Teles, fevereiro de 2018. Licença CC BY 3.0 Brasil.',
  BPM: 'Bíblia Portuguesa Mundial. Domínio público.',
  BDL: 'Bíblia Desbloqueada Literal, conforme publicada em eBible.org. Licença CC BY-SA 4.0.',
  BLT: 'Bíblia Livre Para Todos, © 2022 Free Bible Ministry, Inc. Licença CC BY-SA 4.0.',
  TFTP: 'A Bíblia Sagrada, Tradução para Tradutores, conforme publicada em eBible.org. Licença CC BY-SA 4.0.',
  KJV: 'King James Version (1769). Domínio público.',
  WEB: 'World English Bible. Domínio público.',
  RV1909: 'Reina-Valera 1909. Domínio público.',
};
const MAX_COMPARE = 3;

// Planos de leitura: um livro dividido em dias
const PLANS = [
  { id: 'joao', name: 'Evangelho de João', days: 21, book: 'João' },
  { id: 'atos', name: 'Atos dos Apóstolos', days: 28, book: 'Atos' },
  { id: 'salmos', name: 'Salmos', days: 30, book: 'Salmos' },
  { id: 'proverbios', name: 'Provérbios', days: 31, book: 'Provérbios' },
];

const DURATIONS = [20, 30, 40, 50, 60, 90, 120];
const REMINDERS = [[0, 'Na hora'], [10, '10 min antes'], [30, '30 min antes'], [60, '1 hora antes'], [1440, '1 dia antes']];

// Colunas do quadro Kanban das mensagens
const COLUMNS = [
  { id: 'idea', label: 'Ideias', color: '#94a3b8' },
  { id: 'prep', label: 'Em preparo', color: '#3b82f6' },
  { id: 'ready', label: 'Prontas', color: '#f97316' },
  { id: 'done', label: 'Pregadas', color: '#22c55e' },
];

const SECTION_PARTS = /^(Introdução|Desenvolvimento|Aplicação|Conclusão)\s*[·:\-–—]\s*/;

function load() {
  let d = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) d = JSON.parse(raw);
  } catch (e) { /* sem acesso ao armazenamento: usa dados em memória */ }
  if (!d) d = { messages: [], folders: ['Devocional', 'Estudo Bíblico', 'Pregação'], events: [], library: ['ARC1911'] };
  d.library = d.library || ['ARC1911'];
  // Atualização: quem já usava o app ganha a Almeida 1911 na biblioteca
  if (!d.bibleV2) { if (!d.library.includes('ARC1911')) d.library.unshift('ARC1911'); d.bibleV2 = true; }
  d.events = d.events || [];
  d.notices = d.notices || [];
  d.notified = d.notified || {};
  d.plans = d.plans || {};
  d.posts = d.posts || [];
  d.messages.forEach(m => { if (!m.doc) { m.doc = docFromFields(m); } syncRecord(m); });
  return d;
}

function loadBible() {
  try {
    const raw = localStorage.getItem(BIBLE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignora */ }
  return {};
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignora */ }
}

let data;
let bible;

const today = new Date();
const state = {
  tab: 'home', testament: 'all', bookQuery: '', book: null, chapter: null,
  compare: ['ARC1911'], cmpMode: null, msgQuery: '', folderFilter: 'all', outTab: 'board',
  note: null, noteView: 'doc', noteSec: null, showProps: false,
  preach: null, modal: null, comTab: 'plans', planOpen: null,
  cal: { y: today.getFullYear(), m: today.getMonth() },
  selDay: null,
  evDraft: { type: 'pastoral', title: '', date: '', time: '19:30', place: '', address: '', notes: '', remind: 30 },
};
let ticker = null;

// Áudio: leitura em voz, som ambiente gerado e música do usuário
const tts = { speaking: false };
const amb = { ctx: null };
let music = null;
const musicState = { name: '', playing: false };

const view = document.getElementById('view');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const fmtTime = s => {
  const sign = s < 0 ? '-' : '';
  const a = Math.abs(s);
  return `${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
};
const fmtDate = ts => new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const fmtHour = ts => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const fmtDayLong = key => new Date(`${key}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const dayKey = ts => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const statusOf = m => m.status || 'idea';
const columnOf = id => COLUMNS.find(c => c.id === id) || COLUMNS[0];
const countBy = status => data.messages.filter(m => statusOf(m) === status).length;
const versionOf = id => VERSIONS.find(v => v.id === id);
const hasText = id => {
  const v = VERSIONS.find(x => x.id === id);
  if (v && v.dl) return window.BibleStore ? BibleStore.has(id) : false;
  return !!(bible[id] && Object.keys(bible[id]).length);
};
const fmtMB = bytes => `${(bytes / 1048576 * 0.31).toFixed(1).replace('.', ',')} MB`; // tamanho real do download (compactado)

// Versículos de um capítulo em qualquer versão: [{v, t}] ou null
function versesOf(id, bookIdx, ch) {
  const v = versionOf(id);
  if (v && v.dl) {
    const arr = BibleStore.chapter(id, bookIdx, ch);
    if (!arr) {
      if (BibleStore.has(id) && !BibleStore.isLoaded(id) && !BibleStore.isLoading(id)) BibleStore.load(id);
      return null;
    }
    return arr.map((t, i) => ({ v: i + 1, t })).filter(x => x.t);
  }
  const key = `${BOOKS[bookIdx][0]}|${ch}`;
  return (bible[id] && bible[id][key]) || null;
}
const typeOf = id => EVENT_TYPES.find(t => t.id === id) || { id: 'outro', label: 'Outro', color: '#94a3b8' };

// Remove acentos e deixa minúsculo, para comparar palavras
const norm = s => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const GLOSS_INDEX = {};
GLOSSARY.forEach((g, i) => g.keys.forEach(k => { GLOSS_INDEX[norm(k)] = i; }));

// Envolve as palavras que têm entrada no glossário com um botão clicável (texto simples)
function glossify(text) {
  return String(text ?? '').split(/(\p{L}+)/u).map((part, idx) => {
    if (idx % 2 === 0) return esc(part);
    const i = GLOSS_INDEX[norm(part)];
    return i === undefined
      ? esc(part)
      : `<span class="gw" data-action="gloss" data-i="${i}" role="button">${esc(part)}</span>`;
  }).join('');
}

// Mesmo que glossify, mas para trechos com HTML (preserva negrito, cores etc.)
function glossifyHtml(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html || '';
  const walk = node => {
    [...node.childNodes].forEach(c => {
      if (c.nodeType === 3) {
        const parts = c.textContent.split(/(\p{L}+)/u);
        if (parts.length < 2) return;
        const frag = document.createDocumentFragment();
        parts.forEach((p, i) => {
          if (i % 2 === 0) { if (p) frag.append(p); return; }
          const idx = GLOSS_INDEX[norm(p)];
          if (idx === undefined) { frag.append(p); return; }
          const s = document.createElement('span');
          s.className = 'gw';
          s.dataset.action = 'gloss';
          s.dataset.i = idx;
          s.textContent = p;
          frag.append(s);
        });
        c.replaceWith(frag);
      } else if (c.nodeType === 1) {
        walk(c);
      }
    });
  };
  walk(tpl.content);
  return tpl.innerHTML;
}

// Cor de fundo gerada a partir de um texto, para os cartões ficarem variados
function thumbBg(seed) {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return `background: linear-gradient(135deg, hsl(${hue} 70% 46%), hsl(${(hue + 60) % 360} 75% 20%));`;
}

// Linha horizontal de cartões, no estilo de catálogo de streaming
function rail(title, sub, items, empty) {
  return `
    <div class="rail-title">${title} ${sub ? `<span class="muted">${sub}</span>` : ''}</div>
    ${items.length
      ? `<div class="rail">${items.join('')}</div>`
      : `<div class="empty-rail">${empty}</div>`}`;
}

// ---------- Documento (bloco de notas) ----------
const ALLOWED_TAGS = new Set(['H1', 'H2', 'H3', 'P', 'DIV', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'SPAN', 'MARK', 'UL', 'OL', 'LI', 'BLOCKQUOTE']);

// Mantém só a formatação permitida (negrito, itálico, cores, destaques, títulos)
function clean(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html || '';
  const walk = node => {
    [...node.childNodes].forEach(ch => {
      if (ch.nodeType === 3) return;
      if (ch.nodeType !== 1) { ch.remove(); return; }
      if (ch.tagName === 'FONT') {
        const s = document.createElement('span');
        const c = ch.getAttribute('color');
        if (c) s.setAttribute('style', `color:${c}`);
        s.append(...ch.childNodes);
        ch.replaceWith(s);
        walk(s);
        return;
      }
      walk(ch);
      if (!ALLOWED_TAGS.has(ch.tagName)) { ch.replaceWith(...ch.childNodes); return; }
      const style = ch.getAttribute('style') || '';
      const cls = ch.getAttribute('class') || '';
      [...ch.attributes].forEach(a => ch.removeAttribute(a.name));
      if (style && !/url|expression|javascript/i.test(style)) ch.setAttribute('style', style.replace(/[^\w#(),.:;%\s-]/g, ''));
      if (cls) ch.setAttribute('class', cls.replace(/[^\w -]/g, ''));
    });
  };
  walk(tpl.content);
  return tpl.innerHTML;
}

function textOf(html) {
  const d = document.createElement('div');
  d.innerHTML = html || '';
  return d.textContent;
}

// Divide o documento em tópicos: cada Título 2 começa uma parte
function sectionsOf(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html || '';
  const out = [];
  let cur = null;
  [...tpl.content.children].forEach(el => {
    if (el.tagName === 'H2') {
      const raw = el.textContent.trim();
      const m = raw.match(SECTION_PARTS);
      cur = { part: m ? m[1] : '', title: m ? raw.slice(m[0].length) : raw, html: '' };
      out.push(cur);
    } else if (cur) {
      cur.html += el.outerHTML;
    }
  });
  return out.map(s => {
    const d = document.createElement('div');
    d.innerHTML = s.html.replace(/<\/(p|div|li)>/g, '$&\n');
    return { part: s.part, title: s.title, html: s.html, body: d.textContent.trim() };
  });
}

// Lê título, subtítulo, versículo e tópicos a partir do texto do bloco de notas
function syncRecord(rec) {
  const tpl = document.createElement('template');
  tpl.innerHTML = rec.doc || '';
  const h1 = tpl.content.querySelector('h1');
  const sub = tpl.content.querySelector('p.sub');
  const ref = tpl.content.querySelector('p.ref');
  rec.title = h1 ? h1.textContent.trim() : '';
  rec.subtitle = sub ? sub.textContent.trim() : '';
  rec.verse = ref ? ref.textContent.trim() : '';
  rec.topics = sectionsOf(rec.doc).map(s => ({ part: s.part, title: s.title, body: s.body }));
}

// Monta o texto inicial de um esboço pronto
function docFromFields(o) {
  let h = `<h1>${esc(o.title)}</h1>`;
  if (o.subtitle) h += `<p class="sub">${esc(o.subtitle)}</p>`;
  if (o.verse) h += `<p class="ref">${esc(o.verse)}</p>`;
  (o.topics || []).forEach(t => {
    h += `<h2>${t.part ? `${esc(t.part)} · ` : ''}${esc(t.title)}</h2><p>${esc(t.body)}</p>`;
  });
  return h;
}

// ---------- Início (hall) ----------
function homeView() {
  const sorted = data.messages.slice().sort((a, b) => b.updated - a.updated);
  const featured = sorted[0];
  const now = Date.now();
  const upcoming = data.events
    .filter(e => e.at >= now - 3600e3)
    .sort((a, b) => a.at - b.at)
    .slice(0, 8);
  const inStatus = s => sorted.filter(m => statusOf(m) === s);

  return `
    <section class="billboard" style="${featured ? thumbBg(featured.id + (featured.title || '')) : ''}">
      <div class="billboard-body">
        <div class="eyebrow">${featured ? `Em destaque · ${esc(columnOf(statusOf(featured)).label)}` : 'Bem-vindo ao Verbum'}</div>
        <h1 class="billboard-title">${featured ? esc(featured.title || 'Sem título') : 'Sua próxima palavra começa aqui'}</h1>
        ${featured && featured.subtitle ? `<div class="subtitle" style="margin-top:0">${esc(featured.subtitle)}</div>` : ''}
        <div class="billboard-meta">${featured
          ? `${featured.duration} min · ${featured.topics.length} tópicos${featured.verse ? ` · ${esc(featured.verse)}` : ''}`
          : 'Crie um tema, organize os tópicos e pregue com o cronômetro.'}</div>
        <div class="row" style="margin-top:20px">
          ${featured
            ? `<button class="btn accent big" data-action="preach" data-id="${featured.id}">▶ Pregar agora</button>
               <button class="btn glass big" data-action="open-msg" data-id="${featured.id}">Abrir esboço</button>`
            : `<button class="btn accent big" data-action="new-msg">+ Criar esboço</button>`}
        </div>
      </div>
    </section>

    ${rail('Continue preparando', `${inStatus('prep').length} em andamento`,
      inStatus('prep').map(messageThumb),
      'Arraste um esboço para "Em preparo" no quadro.')}

    ${rail('Prontas para pregar', `${inStatus('ready').length} prontas`,
      inStatus('ready').map(messageThumb),
      'Nenhum esboço pronto ainda.')}

    ${rail('Suas pastas', '', data.folders.map(folderThumb), 'Crie uma pasta em Esboços.')}

    <div class="rail-title">Versões da Bíblia <span class="muted">escolha e compare</span></div>
    <div class="rail">${VERSIONS.filter(v => data.library.includes(v.id) || v.dl).slice(0, 8).map(versionPoster).join('')}</div>

    ${rail('Próximos compromissos', '', upcoming.map(eventThumb), 'Nenhum compromisso próximo.')}

    <div class="rail-title">Seu quadro</div>
    <div class="summary">
      ${COLUMNS.map(c => `
        <div class="sum" style="--c:${c.color}">
          <div class="num">${countBy(c.id)}</div>
          <div class="lbl">${c.label}</div>
        </div>`).join('')}
    </div>
  `;
}

function messageThumb(m) {
  return `
    <div class="thumb" style="${thumbBg(m.id + (m.title || ''))}" data-action="open-msg" data-id="${m.id}" role="button">
      <span class="thumb-tag">${esc(columnOf(statusOf(m)).label)}</span>
      <span class="thumb-title">${esc(m.title || 'Sem título')}</span>
      <span class="thumb-meta">${m.duration} min · ${m.topics.length} tópicos</span>
      <span class="thumb-play" data-action="preach" data-id="${m.id}" title="Pregar">▶</span>
    </div>`;
}

function folderThumb(name) {
  const n = data.messages.filter(m => m.folder === name).length;
  return `
    <div class="thumb" style="${thumbBg(name)}" data-action="folder-open" data-value="${esc(name)}" role="button">
      <span class="thumb-tag">Pasta</span>
      <span class="thumb-title">${esc(name)}</span>
      <span class="thumb-meta">${n} ${n === 1 ? 'esboço' : 'esboços'}</span>
    </div>`;
}

function eventThumb(e) {
  const t = typeOf(e.type);
  return `
    <div class="thumb" style="background: linear-gradient(135deg, ${t.color}, #0a1222 95%);" data-action="tab" data-tab="agenda">
      <span class="thumb-tag">${esc(t.label)}</span>
      <span class="thumb-title">${esc(e.title)}</span>
      <span class="thumb-meta">${fmtDate(e.at)}${e.place ? ` · ${esc(e.place)}` : ''}</span>
    </div>`;
}

function versionPoster(v) {
  const has = hasText(v.id);
  const pct = v.dl && BibleStore.progress(v.id);
  const badge = v.dl
    ? (has ? '<span class="badge ok">✓ No aparelho</span>'
      : pct !== undefined ? `<span class="badge">${Math.round(pct * 100)}%</span>` : '<span class="badge">Baixar</span>')
    : (has ? '<span class="badge ok">Importada</span>' : '<span class="badge">Importar</span>');
  return `
    <div class="poster" style="--c:${v.color}" data-action="version-read" data-value="${v.id}" role="button">
      <div class="row spread" style="align-items:flex-start">
        <span class="poster-abbr" style="font-size:${v.id.length > 4 ? '1.5rem' : '2.3rem'}">${v.id}</span>
        ${badge}
      </div>
      <div>
        <div class="poster-name">${esc(v.name)}</div>
        ${v.lang ? `<div class="poster-name" style="opacity:.7;margin-top:2px">${esc(v.lang)}</div>` : ''}
      </div>
    </div>`;
}

// ---------- Bíblia ----------
function bibleView() {
  if (state.showVersions) return versionsView();
  if (state.book === null) {
    const lr = data.lastRead || { b: 42, c: 1 };
    state.book = lr.b;
    state.chapter = lr.c;
  }
  return readerView();
}

function bookPicker() {
  const q = (state.bookQuery || '').trim().toLowerCase();
  const items = BOOKS
    .map((b, i) => ({ name: b[0], chapters: b[1], testament: b[2], index: i }))
    .filter(b => state.testament === 'all' || b.testament === state.testament)
    .filter(b => !q || norm(b.name).includes(norm(q)));
  const sel = state.pickBook ?? state.book;
  return `
    <div class="rd-panel rd-picker">
      <div class="rd-seg" style="justify-self:start">
        ${[['all', 'Todos'], ['AT', 'Antigo'], ['NT', 'Novo']].map(([v, l]) =>
          `<button class="${state.testament === v ? 'on' : ''}" data-action="pick-testament" data-value="${v}">${l}</button>`).join('')}
      </div>
      <input class="rd-search" id="book-search" placeholder="Buscar livro" value="${esc(state.bookQuery || '')}" autocomplete="off">
      <div class="rd-books" id="book-grid">
        ${items.map(b => `<button class="${b.index === sel ? 'on' : ''}" data-action="pick-book" data-index="${b.index}">${esc(b.name)}</button>`).join('') || '<span class="rd-label">Nenhum livro encontrado</span>'}
      </div>
      <div class="rd-label">Capítulos de ${esc(BOOKS[sel][0])}</div>
      <div class="rd-chaps">
        ${Array.from({ length: BOOKS[sel][1] }, (_, i) => i + 1).map(n =>
          `<button class="${sel === state.book && n === (state.chapter || 1) ? 'on' : ''}" data-action="pick-chapter" data-n="${n}">${n}</button>`).join('')}
      </div>
    </div>`;
}

function versionPanel(cmp) {
  const lib = data.library.filter(id => versionOf(id) && hasText(id));
  return `
    <div class="rd-panel">
      <div class="rd-label">Versão</div>
      <div class="rd-verlist">
        ${lib.map(id => `
          <button class="${cmp[0] === id ? 'on' : ''}" data-action="ver-pick" data-value="${id}">
            <b>${id}</b><span>${esc((versionOf(id) || {}).name || '')}</span>
          </button>`).join('')}
      </div>
      <div class="rd-row" style="align-items:flex-start">
        <span class="rd-label" style="padding-top:8px">Comparar com</span>
        <div class="rd-vers">
          ${lib.filter(id => id !== cmp[0]).map(id => `<button class="${cmp.includes(id) ? 'on' : ''}" data-action="compare-toggle" data-value="${id}">${id}</button>`).join('') || '<span class="rd-label">Baixe outra versão para comparar</span>'}
        </div>
      </div>
      <button class="rd-wide" data-action="versions-open">＋ Baixar outras versões</button>
    </div>`;
}

function versionRow(v) {
  const has = hasText(v.id);
  const inLib = data.library.includes(v.id);
  let action;
  if (v.dl) {
    const pct = BibleStore.progress(v.id);
    action = pct !== undefined
      ? `<div class="dl-bar"><span style="width:${Math.round(pct * 100)}%"></span></div><span class="muted small">Baixando… ${Math.round(pct * 100)}%</span>`
      : has
        ? `<button class="btn sm ghost" data-action="version-read" data-value="${v.id}">Ler</button>
           <button class="btn sm ghost" data-action="version-remove" data-value="${v.id}">Remover</button>`
        : `<button class="btn sm accent" data-action="version-download" data-value="${v.id}">Baixar · ${fmtMB(v.size)}</button>`;
  } else {
    action = `<button class="btn sm ${has ? 'ghost' : ''}" data-action="import-open" data-value="${v.id}">${has ? 'Reimportar' : 'Importar texto'}</button>
      ${has ? `<button class="mini-pill" data-action="lib-toggle" data-value="${v.id}">${inLib ? '✓ Na biblioteca' : '+ Biblioteca'}</button>` : ''}`;
  }
  const err = v.dl && BibleStore.error(v.id);
  return `
    <div class="card ver-row" style="--c:${v.color}">
      <div class="ver-abbr">${v.id}</div>
      <div style="flex:1;min-width:0">
        <strong>${esc(v.name)}</strong>
        ${v.lang ? `<div class="muted small">${esc(v.lang)}</div>` : ''}
        ${CREDITS[v.id] ? `<div class="muted small ver-credit">${esc(CREDITS[v.id])}</div>` : ''}
        ${err ? `<div class="small" style="color:#fca5a5">${esc(err)}</div>` : ''}
        <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap;align-items:center">${action}</div>
      </div>
    </div>`;
}

function versionsView() {
  const free = VERSIONS.filter(v => v.dl);
  const imp = VERSIONS.filter(v => v.imp);
  return `
    <div class="page-head">
      <button class="btn ghost" data-action="versions-close">← Voltar à leitura</button>
    </div>
    <h1 style="margin-top:14px">Versões da Bíblia</h1>
    <p class="muted small">Baixe uma vez e leia sem internet. Cada versão fica guardada no seu aparelho.</p>

    <div class="rail-title">Para baixar <span class="muted">gratuitas e livres</span></div>
    ${free.map(versionRow).join('')}

    <div class="rail-title">Com direitos autorais</div>
    <p class="muted small">ARC, ARA, NVI, NVT, NAA e outras são protegidas por direitos autorais das editoras e não podem ser distribuídas pelo app.
      Se você tem o texto em arquivo, pode importá-lo para uso pessoal.</p>
    ${imp.map(versionRow).join('')}
  `;
}

function bookGridHtml() {
  const q = state.bookQuery.trim().toLowerCase();
  const items = BOOKS
    .map((b, i) => ({ name: b[0], chapters: b[1], testament: b[2], index: i }))
    .filter(b => state.testament === 'all' || b.testament === state.testament)
    .filter(b => !q || b.name.toLowerCase().includes(q));
  if (!items.length) return '<p class="muted">Nenhum livro encontrado.</p>';
  return items.map(b => `
    <button class="book-tile" data-action="book" data-index="${b.index}">
      <div class="name">${esc(b.name)}</div>
      <div class="muted">${b.chapters} capítulos</div>
    </button>`).join('');
}

function currentKey() {
  const [name] = BOOKS[state.book];
  return `${name}|${state.chapter || 1}`;
}

function compareList() {
  const lib = data.library.filter(id => versionOf(id));
  let cmp = state.compare.filter(id => lib.includes(id)).slice(0, MAX_COMPARE);
  if (!cmp.length && lib.length) cmp = [lib[0]];
  return cmp;
}

// Texto do capítulo na primeira versão em comparação, para leitura em voz alta
function chapterParts() {
  const id = compareList()[0];
  const verses = id && versesOf(id, state.book, state.chapter || 1);
  return verses ? verses.map(x => x.t) : [];
}

// Marcadores discretos para diferenciar as versões na comparação (sem repetir o nome em cada versículo)
const READ_MARKS = ['var(--rd-ink)', 'var(--rd-mark2)', 'var(--rd-mark3)'];
const shortName = id => ({
  ARC1911: 'Almeida 1911', ONBV: 'Nova Bíblia Viva', BLIVRE: 'Bíblia Livre', BPM: 'Portuguesa Mundial',
  BDL: 'Desbloqueada Literal', BLT: 'Livre Para Todos', TFTP: 'Para Tradutores', KJV: 'King James',
  WEB: 'World English', RV1909: 'Reina-Valera',
}[id] || (versionOf(id) || {}).name || id);

function readPrefs() {
  data.read = data.read || { theme: 'dark', size: 19 };
  return data.read;
}

function readerView() {
  const [name, chapters] = BOOKS[state.book];
  const ch = state.chapter || 1;
  const lib = data.library.filter(id => versionOf(id));
  const cmp = compareList();
  const prefs = readPrefs();
  const narrow = window.innerWidth < 760;
  const mode = cmp.length > 1 ? (state.cmpMode || (narrow ? 'verse' : 'side')) : 'single';
  const hasMusic = !!music;

  return `
    <div class="rd" style="--rd-size:${prefs.size}px">
      <div class="rd-bar">
        <button class="rd-where" data-action="chap-picker">${esc(name)} ${ch} <span>▾</span></button>
        <div class="rd-tools">
          <button class="rd-pill ${state.verPanel ? 'on' : ''}" data-action="ver-panel">${cmp.length > 1 ? `${cmp[0]} +${cmp.length - 1}` : (cmp[0] || 'Versão')}</button>
          <button class="rd-icon ${prefs.notes ? 'on' : ''}" data-action="notes-toggle" aria-label="${prefs.notes ? 'Fechar anotações' : 'Abrir anotações'}" title="Anotações">
            <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>
          </button>
          <button class="rd-icon ${state.readPanel ? 'on' : ''}" data-action="read-panel" aria-label="Ajustes de leitura">Aa</button>
        </div>
      </div>

      ${state.chapPicker ? bookPicker() : ''}
      ${state.verPanel ? versionPanel(cmp) : ''}

      ${state.readPanel ? `
        <div class="rd-panel">
          <div class="rd-row">
            <span class="rd-label">Fundo</span>
            <div class="rd-seg">
              <button class="${prefs.theme === 'dark' ? 'on' : ''}" data-action="read-theme" data-value="dark">● Preto</button>
              <button class="${prefs.theme === 'light' ? 'on' : ''}" data-action="read-theme" data-value="light">○ Branco</button>
            </div>
          </div>
          <div class="rd-row">
            <span class="rd-label">Letra</span>
            <div class="rd-seg">
              <button data-action="read-size" data-dir="-1" aria-label="Diminuir letra" style="font-size:.85rem">A−</button>
              <button class="on" disabled style="opacity:1">${prefs.size}</button>
              <button data-action="read-size" data-dir="1" aria-label="Aumentar letra" style="font-size:1.1rem">A+</button>
            </div>
          </div>
          ${cmp.length > 1 ? `
            <div class="rd-row">
              <span class="rd-label">Comparar</span>
              <div class="rd-seg">
                <button class="${mode === 'verse' ? 'on' : ''}" data-action="cmp-mode" data-value="verse">Verso a verso</button>
                <button class="${mode === 'side' ? 'on' : ''}" data-action="cmp-mode" data-value="side">Lado a lado</button>
              </div>
            </div>` : ''}
          <div class="rd-row">
            <span class="rd-label">Ouvir</span>
            <div class="rd-vers">
              <button class="${tts.speaking ? 'on' : ''}" data-action="tts">${tts.speaking ? '■ Parar' : '▶ Capítulo'}</button>
              <button class="${amb.ctx ? 'on' : ''}" data-action="amb">${amb.ctx ? '■ Ambiente' : '♫ Ambiente'}</button>
              <label class="rd-file">♪ Música<input type="file" accept="audio/*" id="music-file" hidden></label>
              ${hasMusic ? `<button class="${musicState.playing ? 'on' : ''}" data-action="music-toggle">${musicState.playing ? '❚❚' : '▶'} ${esc(musicState.name).slice(0, 18)}</button>` : ''}
            </div>
          </div>
        </div>` : ''}

      <article class="rd-page">
        <header class="rd-head">
          <div class="rd-book">${esc(name)}</div>
          <div class="rd-chapter">${ch}</div>
          <div class="rd-legend">
            ${cmp.map((id, i) => `<span><i style="background:${READ_MARKS[i]}"></i>${esc(shortName(id))}</span>`).join('')}
          </div>
          <div class="rd-tip">Toque em um versículo para estudar o hebraico e o grego</div>
        </header>

        ${mode === 'verse' ? verseByVerse(cmp)
          : mode === 'side' ? `<div class="rd-cols" style="--cols:${cmp.length}">${cmp.map((id, i) => readerColumn(id, i, true)).join('')}</div>`
          : readerColumn(cmp[0], 0, false)}

        <nav class="rd-nav">
          <button data-action="chapter-step" data-dir="-1" ${state.book === 0 && ch === 1 ? 'disabled' : ''}>← Anterior</button>
          <button data-action="chapter-step" data-dir="1" ${state.book === BOOKS.length - 1 && ch === chapters ? 'disabled' : ''}>Próximo →</button>
        </nav>
        <footer class="rd-credits">
          ${cmp.filter(id => CREDITS[id]).map(id => `<p>${esc(CREDITS[id])}</p>`).join('')}
        </footer>
      </article>
      ${state.study ? studySheet(cmp) : ''}
    </div>
  `;
}

const MINOR = new Set(['artigo', 'conjunção', 'preposição', 'partícula', 'pronome', 'negação', 'interjeição']);

function studySheet(cmp) {
  const st = state.study;
  const [name] = BOOKS[state.book];
  const ch = state.chapter || 1;
  const hebrew = state.book < 39;
  const words = Study.verse(state.book, ch, st.v);
  const id = cmp.find(x => { const vs = versesOf(x, state.book, ch); return vs && vs.some(y => y.v === st.v); });
  const text = id ? (versesOf(id, state.book, ch).find(y => y.v === st.v) || {}).t : '';

  let body;
  if (!words) {
    body = Study.failed(state.book)
      ? '<div class="st-empty">Não consegui carregar o estudo. Confira a internet. <button class="st-retry" data-action="study-retry">Tentar de novo</button></div>'
      : '<div class="st-empty">Carregando o original…</div>';
  } else if (!words.length) {
    body = '<div class="st-empty">Sem dados do original para este versículo.</div>';
  } else {
    const open = st.w;
    body = `
      <div class="st-words" dir="${hebrew ? 'rtl' : 'ltr'}">
        ${words.map((w, i) => {
          const minor = MINOR.has(w.e.m);
          const full = w.e.pt || w.e.en || '';
          const gl = minor ? full.split(';')[0] : full;
          return `
            <button class="st-w ${minor ? 'minor' : ''} ${open === i ? 'open' : ''}" data-action="study-word" data-i="${i}" dir="ltr">
              <span class="st-orig" lang="${hebrew ? 'he' : 'el'}" dir="${hebrew ? 'rtl' : 'ltr'}">${esc(w.o.replace(/[,.;·:]$/, ''))}</span>
              <span class="st-tr">${esc(w.tr)}</span>
              <span class="st-gl ${w.e.pt ? '' : 'en'}">${esc(gl)}</span>
            </button>`;
        }).join('')}
      </div>
      ${open !== undefined && words[open] ? studyDetail(words[open], hebrew) : '<p class="st-hint">Toque numa palavra para ver o significado completo.</p>'}`;
  }

  return `
    <div class="st-bg" data-action="study-close"></div>
    <section class="st-sheet" role="dialog" aria-label="Estudo do versículo">
      <div class="st-head">
        <div>
          <div class="st-ref">${esc(name)} ${ch}:${st.v}</div>
          <div class="st-sub">${hebrew ? 'Hebraico' : 'Grego'} · palavra por palavra</div>
        </div>
        <div class="st-nav">
          <button data-action="study-step" data-dir="-1" aria-label="Versículo anterior">‹</button>
          <button data-action="study-step" data-dir="1" aria-label="Próximo versículo">›</button>
          <button data-action="study-close" aria-label="Fechar">✕</button>
        </div>
      </div>
      ${text ? `<p class="st-verse">${esc(text)}</p>` : ''}
      ${body}
      <p class="st-credit">Hebraico e grego: STEPBible.org (Tyndale House, Cambridge), licença CC BY 4.0. Significados em português: tradução do Verbum; definições em inglês: léxicos breves do STEPBible.</p>
    </section>`;
}

function studyDetail(w, hebrew) {
  const e = w.e;
  const strong = w.key.replace(/^([HG])0*(\d+)[A-Z]?$/, '$1$2');
  return `
    <div class="st-detail">
      <div class="st-lemma">
        <span lang="${hebrew ? 'he' : 'el'}" dir="${hebrew ? 'rtl' : 'ltr'}">${esc(e.w || w.o)}</span>
        <span class="st-lt">${esc(e.t || '')}</span>
      </div>
      <div class="st-meta">
        <span>Strong ${strong}</span>
        ${e.m ? `<span>${esc(e.m)}</span>` : ''}
        ${e.n ? `<span>${e.n.toLocaleString('pt-BR')} ${e.n === 1 ? 'vez' : 'vezes'} na Bíblia</span>` : ''}
      </div>
      ${e.pt ? `<div class="st-mean">${esc(e.pt)}</div>` : `<div class="st-mean">${esc(e.en || '')} <span class="st-tag">inglês</span></div>`}
      ${e.nt ? `<p class="st-note">${esc(e.nt)}</p>` : ''}
      ${e.d ? `<details class="st-lex"><summary>Definição do léxico (inglês)</summary><p>${esc(e.d)}</p></details>` : ''}
    </div>`;
}

// Mensagem quando a versão ainda não tem o capítulo na memória
function missingHtml(id) {
  const v = versionOf(id);
  if (v && v.dl) {
    const pct = BibleStore.progress(id);
    if (pct !== undefined) return `<div class="empty-rail">Baixando ${id}… ${Math.round(pct * 100)}%<div class="dl-bar" style="margin-top:10px"><span style="width:${Math.round(pct * 100)}%"></span></div></div>`;
    if (BibleStore.has(id)) return `<div class="empty-rail">${BibleStore.isLoading(id) || !BibleStore.isLoaded(id) ? `Abrindo ${id}…` : `${id} não tem este capítulo${v.nt ? ' (só Novo Testamento)' : ''}.`}</div>`;
    return `<div class="empty-rail">${id} ainda não está no aparelho.
      <div style="margin-top:12px"><button class="btn sm accent" data-action="version-download" data-value="${id}">Baixar · ${fmtMB(v.size)}</button></div></div>`;
  }
  return `<div class="empty-rail">Sem texto importado para ${id} neste capítulo.
    <div style="margin-top:12px"><button class="btn sm" data-action="import-open" data-value="${id}">Importar texto</button></div></div>`;
}

function readerColumn(id, i, withHead) {
  if (!id) return '<div class="empty-rail">Baixe uma versão para começar a leitura.</div>';
  const verses = versesOf(id, state.book, state.chapter || 1);
  return `
    <section class="rd-col">
      ${withHead ? `<div class="rd-colhead"><i style="background:${READ_MARKS[i]}"></i>${esc(shortName(id))}</div>` : ''}
      ${verses && verses.length
        ? (!withHead && readPrefs().notes ? notesLayout(verses) : `<div class="rd-text">${verses.map(x => `<span class="rd-v ${state.study && state.study.v === x.v ? 'sel' : ''}" data-action="study" data-v="${x.v}"><sup>${x.v}${noteOf(x.v) ? '<i class="rd-dot"></i>' : ''}</sup>${glossify(x.t)} </span>`).join('')}</div>`)
        : missingHtml(id)}
    </section>`;
}

const noteKey = v => `${state.book}|${state.chapter || 1}|${v}`;
const noteOf = v => (data.vnotes || {})[noteKey(v)] || '';

// Texto à esquerda, margem de anotações à direita (como uma Bíblia de margem larga)
function notesLayout(verses) {
  return `<div class="rd-notes">${verses.map(x => {
    const n = noteOf(x.v);
    const editing = state.noteEdit === x.v;
    return `
      <div class="rd-nrow">
        <span class="rd-v ${state.study && state.study.v === x.v ? 'sel' : ''}" data-action="study" data-v="${x.v}"><sup>${x.v}</sup>${glossify(x.t)}</span>
        <div class="rd-margin ${n ? 'has' : ''}" ${editing ? '' : `data-action="note-edit" data-v="${x.v}"`}>
          ${editing
            ? `<textarea id="vnote" data-v="${x.v}" rows="3" placeholder="Sua anotação">${esc(n)}</textarea>
               <button class="rd-ok" data-action="note-done">Pronto</button>`
            : n ? esc(n) : '<span class="rd-plus">＋</span>'}
        </div>
      </div>`;
  }).join('')}</div>`;
}

function verseByVerse(cmp) {
  const lists = cmp.map(id => versesOf(id, state.book, state.chapter || 1));
  const maps = lists.map(l => new Map((l || []).map(x => [x.v, x.t])));
  const max = Math.max(0, ...lists.map(l => (l && l.length ? l[l.length - 1].v : 0)));
  const missing = cmp.map((id, i) => (!lists[i] || !lists[i].length ? `<div style="margin-bottom:10px">${missingHtml(id)}</div>` : '')).join('');
  if (!max) return missing;
  let rows = '';
  for (let n = 1; n <= max; n++) {
    rows += `
      <div class="rd-vv ${state.study && state.study.v === n ? 'sel' : ''}" data-action="study" data-v="${n}">
        <sup class="rd-n">${n}</sup>
        ${cmp.map((id, i) => maps[i].has(n)
          ? `<p class="rd-line m${i}">${glossify(maps[i].get(n))}</p>`
          : '').join('')}
      </div>`;
  }
  return missing + rows;
}

// ---------- Modais: importação e glossário ----------
function modalView() {
  const m = state.modal;
  if (m.kind === 'gloss') return glossModal(GLOSSARY[m.i]);
  const v = versionOf(m.id);
  return `
    <div class="modal-bg">
      <div class="modal">
        <h2>Importar texto · ${m.id}</h2>
        <p class="muted small" style="margin-bottom:14px">${v ? esc(v.name) : ''}. Envie um arquivo JSON ou cole o conteúdo. Formato: uma lista de objetos como
          <code>{"book":"Gênesis","chapter":1,"verse":1,"text":"..."}</code>. Use apenas textos que você tem direito de usar.</p>
        <input type="file" id="import-file" accept=".json,application/json" class="input">
        <textarea id="import-text" class="input" rows="7" placeholder='[{"book":"Gênesis","chapter":1,"verse":1,"text":"..."}]'>${esc(m.text)}</textarea>
        <div class="row spread">
          <button class="btn ghost" data-action="modal-close">Cancelar</button>
          <button class="btn accent" data-action="import-save">Salvar versão</button>
        </div>
      </div>
    </div>`;
}

function glossModal(g) {
  return `
    <div class="modal-bg">
      <div class="modal">
        <div class="eyebrow">${esc(g.lang)}</div>
        <div class="gloss-term" dir="auto">${esc(g.term)}</div>
        <h2>${esc(g.translit)}</h2>
        <p class="gloss-meaning">${esc(g.meaning)}</p>
        <p class="muted">${esc(g.note)}</p>
        <p class="muted small" style="margin-top:14px">Glossário inicial. Confira com uma fonte acadêmica (ex.: Strong, BDB, Louw-Nida) antes de usar em público.</p>
        <div class="row spread" style="margin-top:16px">
          <button class="btn ghost" data-action="modal-close">Fechar</button>
        </div>
      </div>
    </div>`;
}

function importSave() {
  const id = state.modal.id;
  let list;
  try { list = JSON.parse(state.modal.text); } catch (e) { alert('JSON inválido. Confira o conteúdo.'); return; }
  if (!Array.isArray(list)) { alert('O conteúdo precisa ser uma lista de versículos.'); return; }

  const names = new Set(BOOKS.map(b => b[0]));
  const map = {};
  let count = 0;
  let skipped = 0;
  for (const r of list) {
    if (!r || !names.has(r.book) || !Number.isInteger(+r.chapter) || !Number.isInteger(+r.verse) || typeof r.text !== 'string') {
      skipped++;
      continue;
    }
    const key = `${r.book}|${+r.chapter}`;
    (map[key] = map[key] || []).push({ v: +r.verse, t: r.text });
    count++;
  }
  if (!count) { alert('Nenhum versículo válido encontrado. Confira os nomes dos livros.'); return; }
  for (const k in map) map[k].sort((a, b) => a.v - b.v);

  const previous = bible[id];
  bible[id] = map;
  try {
    localStorage.setItem(BIBLE_KEY, JSON.stringify(bible));
  } catch (e) {
    bible[id] = previous;
    alert('Não foi possível salvar: o texto é grande demais para o armazenamento do navegador.');
    return;
  }
  if (!data.library.includes(id)) { data.library.push(id); save(); }
  state.modal = null;
  alert(`${count} versículos importados${skipped ? `; ${skipped} ignorados` : ''}.`);
  render();
}

// ---------- Áudio da Bíblia ----------
function speakChapter() {
  const parts = chapterParts();
  if (!parts.length) { alert('Importe o texto desta versão para ouvir o capítulo.'); return; }
  if (!('speechSynthesis' in window)) { alert('Seu navegador não tem leitura em voz.'); return; }
  speechSynthesis.cancel();
  tts.speaking = true;
  let i = 0;
  const next = () => {
    if (i >= parts.length || !tts.speaking) {
      tts.speaking = false;
      if (state.tab === 'bible') render();
      return;
    }
    const u = new SpeechSynthesisUtterance(parts[i++]);
    u.lang = 'pt-BR';
    u.rate = 0.95;
    u.onend = next;
    u.onerror = next;
    speechSynthesis.speak(u);
  };
  next();
}

function stopSpeech() {
  tts.speaking = false;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

// Som ambiente gerado no navegador (tons suaves, sem música protegida por direitos autorais)
function ambientOn() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { alert('Seu navegador não suporta som ambiente.'); return; }
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0.07;
  master.connect(ctx.destination);
  [130.81, 196.0, 261.63, 329.63].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = 0.5 / (i + 1);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05 + i * 0.02;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.15 / (i + 1);
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    lfo.start();
  });
  amb.ctx = ctx;
}

function ambientOff() {
  if (amb.ctx) { amb.ctx.close(); amb.ctx = null; }
}

function loadMusic(file) {
  if (music) { music.pause(); URL.revokeObjectURL(music.src); }
  music = new Audio(URL.createObjectURL(file));
  music.loop = true;
  musicState.name = file.name;
  musicState.playing = false;
  render();
}

function toggleMusic() {
  if (!music) return;
  if (musicState.playing) { music.pause(); musicState.playing = false; }
  else { music.play(); musicState.playing = true; }
  render();
}

// ---------- Esboços: bloco de notas ----------
function currentNote() {
  return data.messages.find(m => m.id === state.note) || null;
}

function openNote(id) {
  state.tab = 'outlines';
  state.note = id;
  state.noteView = 'doc';
  state.noteSec = null;
  state.showProps = false;
  render();
  window.scrollTo(0, 0);
}

function newNote() {
  const rec = {
    id: uid(), title: '', subtitle: '', verse: '', folder: data.folders[0] || 'Sem pasta',
    duration: 30, status: 'idea', doc: '<h1></h1><p></p>', topics: [], updated: Date.now(),
  };
  data.messages.push(rec);
  save();
  openNote(rec.id);
}

// Abre um esboço pronto como cópia editável no bloco de notas
function openOutline(i) {
  const o = OUTLINES[i];
  const rec = {
    id: uid(), title: o.title, subtitle: o.subtitle, verse: o.verse,
    folder: data.folders.includes(o.folder) ? o.folder : (data.folders[0] || 'Sem pasta'),
    duration: o.duration, status: 'idea', doc: docFromFields(o), topics: [], updated: Date.now(),
  };
  syncRecord(rec);
  data.messages.push(rec);
  save();
  openNote(rec.id);
}

// Salva o que está escrito no bloco de notas (sem redesenhar a tela, para não perder o cursor)
function saveNoteFromDom() {
  const rec = currentNote();
  const body = document.getElementById('note-body');
  if (!rec || !body) return;
  rec.doc = clean(body.innerHTML);
  syncRecord(rec);
  rec.updated = Date.now();
  save();
}

function applyCmd(cmd, value) {
  if (!document.getElementById('note-body')) return;
  document.execCommand('styleWithCSS', false, true);
  if (cmd === 'kw') {
    document.execCommand('bold');
    document.execCommand('hiliteColor', false, 'rgba(250,204,21,.4)');
  } else if (cmd === 'h1' || cmd === 'h2') {
    document.execCommand('formatBlock', false, cmd);
  } else {
    document.execCommand(cmd, false, value ?? null);
  }
  saveNoteFromDom();
}

function closeNote() {
  const rec = currentNote();
  if (rec && !rec.title.trim() && !textOf(rec.doc).trim()) {
    data.messages = data.messages.filter(m => m.id !== rec.id);
  }
  save();
  state.note = null;
  state.noteSec = null;
  state.showProps = false;
  render();
}

function noteView() {
  const rec = currentNote();
  const secs = sectionsOf(rec.doc);
  const isDoc = state.noteView === 'doc';
  if (!isDoc && state.noteSec !== null && secs[state.noteSec]) return sectionReadView(secs);

  const swatches = ['#ffffff', '#f97316', '#fbbf24', '#22c55e', '#3b82f6', '#a855f7'];
  const highlights = ['rgba(250,204,21,.4)', 'rgba(249,115,22,.4)', 'rgba(59,130,246,.4)', 'rgba(34,197,94,.4)'];

  return `
    <div class="page-head">
      <button class="btn ghost sm" data-action="note-close">← Esboços</button>
      <div class="row">
        <button class="btn ghost sm" data-action="note-props">⋯ Dados</button>
        <button class="btn accent sm" data-action="note-preach">▶ Pregar</button>
      </div>
    </div>

    <div class="seg">
      <button class="${isDoc ? 'on' : ''}" data-action="note-view" data-value="doc">Bloco de notas</button>
      <button class="${isDoc ? '' : 'on'}" data-action="note-view" data-value="topics">Tópicos · ${secs.length}</button>
    </div>

    ${state.showProps ? propsHtml(rec) : ''}

    ${isDoc ? `
      <div class="fmt" role="toolbar" aria-label="Formatação">
        <button data-cmd="h1" title="Título">T</button>
        <button data-cmd="h2" title="Tópico">Tópico</button>
        <button data-cmd="bold" title="Negrito"><b>B</b></button>
        <button data-cmd="italic" title="Itálico"><i>I</i></button>
        <button data-cmd="underline" title="Sublinhado"><u>U</u></button>
        <button data-cmd="kw" class="kwbtn" title="Palavra-chave (negrito + destaque)">Chave</button>
        <span class="sep"></span>
        ${swatches.map(c => `<button class="sw" style="background:${c}" data-cmd="foreColor" data-value="${c}" aria-label="Cor do texto"></button>`).join('')}
        <span class="sep"></span>
        ${highlights.map(c => `<button class="sw hl" style="background:${c}" data-cmd="hiliteColor" data-value="${c}" aria-label="Destacar"></button>`).join('')}
        <span class="sep"></span>
        <button data-cmd="removeFormat" title="Limpar formatação">Tx</button>
      </div>
      <article class="note" id="note-body" contenteditable="true" spellcheck="true">${clean(rec.doc)}</article>
      <p class="muted small hint">Escreva como no bloco de notas. Use "Tópico" para criar uma parte; ela aparece na aba Tópicos. Para começar uma parte, escreva "Introdução · Título", "Desenvolvimento · Título", "Aplicação · Título" ou "Conclusão · Título".</p>`
    : topicsHtml(secs)}
  `;
}

function propsHtml(rec) {
  return `
    <div class="card">
      <div class="row" style="gap:10px;align-items:stretch">
        <select class="input" data-prop="folder" style="flex:1">
          ${data.folders.map(f => `<option ${f === rec.folder ? 'selected' : ''}>${esc(f)}</option>`).join('')}
        </select>
        <select class="input" data-prop="status" style="flex:1">
          ${COLUMNS.map(c => `<option value="${c.id}" ${c.id === statusOf(rec) ? 'selected' : ''}>${c.label}</option>`).join('')}
        </select>
      </div>
      <div class="muted small" style="margin:4px 0 8px">Tempo de pregação</div>
      <div class="chips" style="margin-top:0">
        ${DURATIONS.map(min => `<button class="chip ${rec.duration === min ? 'active' : ''}" data-action="prop-dur" data-value="${min}">${min} min</button>`).join('')}
      </div>
      <div class="row spread">
        <span class="muted small">Título, subtítulo e versículo vêm do próprio texto.</span>
        <button class="btn ghost sm" data-action="note-delete">Excluir esboço</button>
      </div>
    </div>`;
}

function topicsHtml(secs) {
  if (!secs.length) {
    return `<div class="empty-rail" style="margin-top:14px">Ainda não há tópicos. No bloco de notas, toque em "Tópico" para criar a primeira parte.</div>`;
  }
  return `
    <div class="rail-title">Tópicos <span class="muted">toque para ler por partes</span></div>
    ${secs.map((s, i) => `
      <button class="list-item" data-action="sec-open" data-i="${i}" style="align-items:flex-start">
        <span style="flex:1">
          ${s.part ? `<span class="part-tag">${esc(s.part)}</span>` : ''}
          <strong class="sec-title">${esc(s.title || 'Sem título')}</strong>
          <span class="muted small">${esc(s.body.slice(0, 110))}${s.body.length > 110 ? '…' : ''}</span>
        </span>
        <span class="muted">›</span>
      </button>`).join('')}`;
}

function sectionReadView(secs) {
  const s = secs[state.noteSec];
  return `
    <div class="page-head">
      <button class="btn ghost sm" data-action="sec-close">← Tópicos</button>
      <span class="muted small">${state.noteSec + 1} de ${secs.length}</span>
    </div>
    ${s.part ? `<div class="part-tag" style="margin-top:14px">${esc(s.part)}</div>` : ''}
    <h1 class="topic-title">${esc(s.title || 'Sem título')}</h1>
    <div class="topic-body doc-body">${glossifyHtml(s.html)}</div>
    <div class="row spread" style="margin-top:24px">
      <button class="btn ghost" data-action="sec-step" data-dir="-1" ${state.noteSec === 0 ? 'disabled' : ''}>← Anterior</button>
      <button class="btn" data-action="sec-step" data-dir="1" ${state.noteSec >= secs.length - 1 ? 'disabled' : ''}>Próximo →</button>
    </div>
    <div class="row" style="margin-top:14px">
      <button class="btn ghost sm" data-action="note-preach">▶ Pregar este esboço</button>
    </div>`;
}

// ---------- Esboços: quadro e modelos ----------
function outlinesView() {
  const tabBtn = (v, label) => `<button class="${state.outTab === v ? 'on' : ''}" data-action="out-tab" data-value="${v}">${label}</button>`;
  return `
    <div class="page-head">
      <h1>Esboços</h1>
      <button class="btn accent" data-action="new-msg">+ Novo esboço</button>
    </div>
    <div class="seg">${tabBtn('board', 'Quadro')}${tabBtn('models', 'Modelos prontos')}</div>
    ${state.outTab === 'models' ? modelsHtml() : boardView()}
  `;
}

function modelsHtml() {
  return `
    <div class="rail-title">Modelos <span class="muted">toque para abrir como bloco de notas</span></div>
    ${OUTLINES.map((o, i) => `
      <button class="list-item" data-action="use-outline" data-i="${i}" style="flex-direction:column;align-items:flex-start;gap:4px">
        <strong style="font-size:1.05rem">${esc(o.title)}</strong>
        <span class="muted small">${esc(o.subtitle)}</span>
        <span class="muted small">${esc(o.verse)} · ${o.duration} min · ${o.topics.length} tópicos</span>
      </button>`).join('')}`;
}

function boardView() {
  return `
    <div class="rail-title">Quadro <span class="muted">arraste entre as etapas</span></div>
    <input class="input" id="msg-search" placeholder="Buscar esboços..." value="${esc(state.msgQuery)}">
    <div class="chips">
      <button class="chip ${state.folderFilter === 'all' ? 'active' : ''}" data-action="folder-filter" data-value="all">Todas</button>
      ${data.folders.map(f => `<button class="chip ${state.folderFilter === f ? 'active' : ''}" data-action="folder-filter" data-value="${esc(f)}">${esc(f)}</button>`).join('')}
      <button class="chip" data-action="new-folder">+ Pasta</button>
    </div>
    <div id="board">${boardHtml()}</div>
    <p class="muted small hint">Arraste os cartões entre as colunas ou use as setas para mudar de etapa.</p>
  `;
}

function filteredMessages() {
  const q = state.msgQuery.trim().toLowerCase();
  return data.messages
    .filter(m => state.folderFilter === 'all' || m.folder === state.folderFilter)
    .filter(m => !q || (m.title || '').toLowerCase().includes(q))
    .sort((a, b) => b.updated - a.updated);
}

function boardHtml() {
  const items = filteredMessages();
  return `<div class="board">${COLUMNS.map(col => {
    const cards = items.filter(m => statusOf(m) === col.id);
    const idx = COLUMNS.indexOf(col);
    return `
      <section class="col" style="--c:${col.color}" data-status="${col.id}">
        <header class="col-head">
          <span>${col.label}</span>
          <span class="count">${cards.length}</span>
        </header>
        ${cards.length ? cards.map(m => `
          <article class="kcard" draggable="true" data-id="${m.id}">
            <div class="kcard-title" data-action="open-msg" data-id="${m.id}">${esc(m.title || 'Sem título')}</div>
            ${m.subtitle ? `<div class="kcard-meta" style="margin-top:-4px">${esc(m.subtitle)}</div>` : ''}
            <div class="kcard-meta">${m.duration} min · ${m.topics.length} tópicos</div>
            <div class="kcard-foot">
              <span class="tag">${esc(m.folder)}</span>
              <span class="row" style="gap:4px;flex-wrap:nowrap">
                <button class="mini" data-action="move" data-id="${m.id}" data-dir="-1" aria-label="Voltar etapa" ${idx === 0 ? 'disabled' : ''}>‹</button>
                <button class="mini" data-action="move" data-id="${m.id}" data-dir="1" aria-label="Avançar etapa" ${idx === COLUMNS.length - 1 ? 'disabled' : ''}>›</button>
                <button class="mini play" data-action="preach" data-id="${m.id}" aria-label="Pregar">▶</button>
              </span>
            </div>
          </article>`).join('')
          : '<div class="empty-col">Solte um cartão aqui</div>'}
      </section>`;
  }).join('')}</div>`;
}

function setStatus(id, status) {
  const m = data.messages.find(x => x.id === id);
  if (!m || statusOf(m) === status) return;
  m.status = status;
  m.updated = Date.now();
  save();
  render();
}

function moveCard(id, dir) {
  const m = data.messages.find(x => x.id === id);
  if (!m) return;
  const idx = COLUMNS.findIndex(c => c.id === statusOf(m));
  const next = COLUMNS[idx + dir];
  if (next) setStatus(id, next.id);
}

// ---------- Modo Pregar ----------
function startPreach(id) {
  const m = data.messages.find(x => x.id === id);
  if (!m) return;
  state.note = null;
  state.tab = 'outlines';
  state.preach = { id, index: 0, remaining: m.duration * 60, elapsed: 0, running: false };
  render();
}

function preachView() {
  const p = state.preach;
  const m = data.messages.find(x => x.id === p.id);
  const topics = m.topics;
  const t = topics[p.index];
  const next = topics[p.index + 1];
  return `
    <div class="page-head">
      <button class="btn ghost" data-action="exit-preach">←</button>
      <button class="btn ${p.running ? 'ghost' : 'accent'}" data-action="toggle-timer">${p.running ? 'Pausar' : 'Iniciar'}</button>
    </div>
    <div class="grid-2" style="margin-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:12px">
      <div class="card"><div class="eyebrow">Tempo restante</div><div class="timer ${p.remaining < 0 ? 'over' : ''}" id="countdown">${fmtTime(p.remaining)}</div></div>
      <div class="card"><div class="eyebrow">Decorrido</div><div class="timer" id="stopwatch">${fmtTime(p.elapsed)}</div></div>
    </div>

    ${m.subtitle ? `<div class="subtitle" style="margin-top:18px">${esc(m.subtitle)}</div>` : ''}
    ${topics.length ? `
      <div class="row spread" style="margin-top:6px">
        <span class="eyebrow">Tópico ${p.index + 1} de ${topics.length}</span>
        ${next ? `<span class="muted small">Próximo: ${esc(next.title)}</span>` : ''}
      </div>
      ${t.part ? `<div class="part-tag" style="margin-top:12px">${esc(t.part)}</div>` : ''}
      <h1 class="topic-title">${esc(t.title || 'Sem título')}</h1>
      <div class="topic-body">${glossify(t.body)}</div>
      ${m.verse ? `<div class="verse-box"><div class="eyebrow">Versículo base</div><strong>${esc(m.verse)}</strong></div>` : ''}
      <div class="row spread" style="margin-top:24px">
        <button class="btn ghost" data-action="topic-prev" ${p.index === 0 ? 'disabled' : ''}>← Anterior</button>
        <button class="btn" data-action="topic-next" ${p.index >= topics.length - 1 ? 'disabled' : ''}>Próximo →</button>
      </div>
    ` : `<p class="muted" style="margin-top:14px">Este esboço não tem tópicos. Abra o bloco de notas e crie um "Tópico".</p>`}
  `;
}

function startTicker() {
  ticker = setInterval(() => {
    const p = state.preach;
    if (!p || !p.running) return;
    p.remaining -= 1;
    p.elapsed += 1;
    const c = document.getElementById('countdown');
    const s = document.getElementById('stopwatch');
    if (c) {
      c.textContent = fmtTime(p.remaining);
      c.classList.toggle('over', p.remaining < 0);
    }
    if (s) s.textContent = fmtTime(p.elapsed);
  }, 1000);
}

// ---------- Agenda (calendário com detalhes) ----------
function mapLinks(q) {
  const e = encodeURIComponent(q);
  return `
    <a class="mini-pill" href="https://www.google.com/maps/search/?api=1&query=${e}" target="_blank" rel="noopener">Google Maps</a>
    <a class="mini-pill" href="https://waze.com/ul?q=${e}&navigate=yes" target="_blank" rel="noopener">Waze</a>
    <a class="mini-pill" href="https://maps.apple.com/?q=${e}" target="_blank" rel="noopener">Apple Mapas</a>`;
}

function eventDetail(e) {
  const t = typeOf(e.type);
  const where = e.address || e.place;
  return `
    <div class="card ev-item" style="--c:${t.color}">
      <div style="flex:1;min-width:0">
        <div class="ev-type">${esc(t.label)} · ${fmtHour(e.at)} · ${new Date(e.at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}</div>
        <strong class="ev-title">${esc(e.title)}</strong>
        ${e.place ? `<div class="ev-line">📍 ${esc(e.place)}</div>` : ''}
        ${e.address ? `<div class="ev-line muted">${esc(e.address)}</div>` : ''}
        ${e.notes ? `<p class="ev-notes">${esc(e.notes)}</p>` : ''}
        ${where ? `<div class="row" style="margin-top:12px;gap:6px">${mapLinks(where)}</div>` : ''}
      </div>
      <button class="btn ghost sm" data-action="del-event" data-id="${e.id}">Remover</button>
    </div>`;
}

function agendaView() {
  const { y, m } = state.cal;
  const first = new Date(y, m, 1);
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(d);

  const byDay = {};
  data.events.forEach(e => { (byDay[dayKey(e.at)] = byDay[dayKey(e.at)] || []).push(e); });
  const todayKey = dayKey(Date.now());
  const monthName = first.toLocaleString('pt-BR', { month: 'long', year: 'numeric' });
  const monthPrefix = `${y}-${pad(m + 1)}`;

  const cellHtml = d => {
    const key = `${monthPrefix}-${pad(d)}`;
    const evs = (byDay[key] || []).sort((a, b) => a.at - b.at);
    const cls = [key === todayKey ? 'today' : '', state.selDay === key ? 'sel' : ''].join(' ');
    return `
      <button class="cell ${cls}" data-action="cal-day" data-date="${key}">
        <span class="dnum">${d}</span>
        <span class="pills">${evs.slice(0, 2).map(e => `<span class="pill" style="background:${typeOf(e.type).color}">${fmtHour(e.at)} ${esc(e.title)}</span>`).join('')}</span>
        <span class="dots">${evs.slice(0, 3).map(e => `<i style="background:${typeOf(e.type).color}"></i>`).join('')}</span>
      </button>`;
  };

  const selKey = state.selDay;
  const dayEvs = selKey ? data.events.filter(e => dayKey(e.at) === selKey).sort((a, b) => a.at - b.at) : [];
  const d = state.evDraft;
  const draftColor = typeOf(d.type).color;

  return `
    <div class="page-head"><h1>Agenda</h1><span class="muted small">Toque num dia para ver os detalhes</span></div>

    <div class="legend">
      ${EVENT_TYPES.map(t => `<span class="legend-item"><i style="background:${t.color}"></i>${t.label}</span>`).join('')}
    </div>

    <div class="card cal-card">
      <div class="row spread cal-head">
        <button class="mini" data-action="cal-nav" data-dir="-1" aria-label="Mês anterior">‹</button>
        <strong class="cap">${monthName}</strong>
        <button class="mini" data-action="cal-nav" data-dir="1" aria-label="Próximo mês">›</button>
      </div>
      <div class="cal-grid dow">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(x => `<span>${x}</span>`).join('')}</div>
      <div class="cal-grid">${cells.map(c => c === null ? '<span class="cell empty"></span>' : cellHtml(c)).join('')}</div>
    </div>

    <div class="rail-title">${selKey ? esc(fmtDayLong(selKey)) : 'Compromissos'} ${selKey ? `<span class="muted">${dayEvs.length} ${dayEvs.length === 1 ? 'item' : 'itens'}</span>` : ''}</div>
    ${selKey
      ? (dayEvs.length ? dayEvs.map(eventDetail).join('') : '<p class="muted">Nada marcado neste dia.</p>')
      : '<p class="muted small">Toque num dia marcado para ler o que está previsto, o horário e o local.</p>'}

    <div class="rail-title">Novo compromisso</div>
    <div class="chips">
      ${EVENT_TYPES.map(t => `<button class="type-btn" style="--c:${t.color}" data-action="ev-preset" data-type="${t.id}">＋ ${t.label}</button>`).join('')}
    </div>
    <div class="card ev-form" style="--c:${draftColor}">
      <div class="chips" style="margin-top:0">
        ${EVENT_TYPES.map(t => `
          <button class="chip" data-action="ev-type" data-type="${t.id}"
            style="${d.type === t.id ? `background:${t.color};border-color:${t.color};color:#fff` : ''}">${t.label}</button>`).join('')}
      </div>
      <input class="input" data-ev="title" placeholder="Título (ex.: Reunião com a liderança)" value="${esc(d.title)}">
      <div class="row">
        <input class="input" data-ev="date" type="date" value="${d.date}" style="flex:1">
        <input class="input" data-ev="time" type="time" value="${d.time}" style="flex:1">
      </div>
      <input class="input" data-ev="place" placeholder="Local (ex.: Templo Central)" value="${esc(d.place)}">
      <input class="input" data-ev="address" placeholder="Endereço completo (para o mapa)" value="${esc(d.address)}">
      <textarea class="input" rows="2" data-ev="notes" placeholder="Observações">${esc(d.notes)}</textarea>
      <div class="row spread" style="margin-bottom:10px">
        <span class="muted small">Lembrar</span>
        <select class="input" data-ev="remind" style="width:auto;margin:0">
          ${REMINDERS.map(([v, l]) => `<option value="${v}" ${Number(d.remind) === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <button class="btn block" data-action="add-event" style="background:${draftColor}">Adicionar à agenda</button>
    </div>
  `;
}

function addEvent() {
  const draft = state.evDraft;
  const type = typeOf(draft.type);
  const title = (draft.title || '').trim() || type.label;
  if (!draft.date) { alert('Escolha a data no calendário ou no campo de data.'); return; }
  const at = new Date(`${draft.date}T${draft.time || '00:00'}`).getTime();
  data.events.push({
    id: uid(), type: type.id, title, at,
    place: (draft.place || '').trim(), address: (draft.address || '').trim(),
    notes: (draft.notes || '').trim(), remind: Number(draft.remind),
  });
  save();
  state.evDraft = { ...draft, title: '', place: '', address: '', notes: '' };
  checkReminders();
  render();
}

// ---------- Avisos (lembretes) ----------
function checkReminders() {
  const now = Date.now();
  let changed = false;
  data.events.forEach(e => {
    if (data.notified[e.id]) return;
    const remindAt = e.at - (Number(e.remind) || 0) * 60000;
    // Só avisa enquanto o compromisso ainda está acontecendo ou acabou de passar
    if (now >= remindAt && now <= e.at + 3 * 3600e3) {
      data.notified[e.id] = true;
      changed = true;
      const t = typeOf(e.type).label;
      const nm = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const head = (e.place && !nm(e.title).includes(nm(e.place)) ? `${e.title} - ${e.place}` : e.title).toLocaleUpperCase('pt-BR');
      const sameDay = new Date(e.at).toDateString() === new Date(now).toDateString();
      const ntitle = `${head} | ${sameDay ? 'hoje' : new Date(e.at).toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '')} às ${(d => d.getMinutes() ? `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}` : `${d.getHours()}h`)(new Date(e.at))}`;
      const body = (e.notes || '').trim() || t;
      data.notices.unshift({ id: uid(), title: ntitle, body, at: now, read: false });
      const pushOn = window.VerbumPush && window.VerbumPush.active();
      if (!pushOn && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification(ntitle, { body }); } catch (err) { /* navegador sem suporte */ }
      }
    }
  });
  if (changed) {
    data.notices = data.notices.slice(0, 100);
    save();
    if (state.tab === 'notices' && !state.note) render();
    else updateBadge();
  }
}

function updateBadge() {
  const unread = data.notices.filter(n => !n.read).length;
  const btn = document.querySelector('.tabbar button[data-tab="notices"]');
  if (!btn) return;
  btn.querySelector('.tab-badge')?.remove();
  if (unread) {
    const b = document.createElement('span');
    b.className = 'tab-badge';
    b.textContent = unread > 9 ? '9+' : unread;
    btn.append(b);
  }
}

function noticesView() {
  const supported = 'Notification' in window;
  const perm = supported ? Notification.permission : 'unsupported';
  const unread = data.notices.filter(n => !n.read).length;
  const upcoming = data.events.filter(e => e.at >= Date.now()).sort((a, b) => a.at - b.at).slice(0, 8);
  return `
    <div class="page-head">
      <h1>Avisos</h1>
      ${window.VerbumPush && window.VerbumPush.active()
        ? '<button class="btn sm ghost" data-push="open">🔔 Notificações ativas</button>'
        : '<button class="btn sm accent" data-push="open">Ativar notificações</button>'}
    </div>
    <p class="muted small">Os lembretes da agenda aparecem aqui e chegam como notificação no celular, mesmo com o Verbum fechado. No iPhone, instale o Verbum na Tela de Início pelo Safari antes de ativar.</p>

    <div class="rail-title">Novos ${unread ? `<span class="muted">${unread}</span>` : ''}
      ${unread ? '<button class="mini-pill" data-action="notice-read-all">Marcar como lidos</button>' : ''}
    </div>
    ${data.notices.length
      ? data.notices.slice(0, 30).map(n => `
          <div class="card notice ${n.read ? '' : 'unread'}">
            <span class="dot-new" style="${n.read ? 'visibility:hidden' : ''}"></span>
            <div>
              <strong>${esc(n.title)}</strong>
              <div class="muted small">${esc(n.body)}</div>
              <div class="muted small">${fmtDate(n.at)}</div>
            </div>
          </div>`).join('')
      : '<p class="muted">Nenhum aviso ainda.</p>'}

    <div class="rail-title">Próximos compromissos</div>
    ${upcoming.length ? upcoming.map(eventDetail).join('') : '<p class="muted">Nada marcado na agenda.</p>'}
  `;
}

// ---------- Comunidade ----------
// Divide um livro em dias de leitura, em partes iguais
function planDays(p) {
  const b = BOOKS.find(x => x[0] === p.book);
  const chapters = Array.from({ length: b[1] }, (_, i) => i + 1);
  const per = Math.ceil(chapters.length / p.days);
  const out = [];
  for (let i = 0; i < p.days; i++) {
    const slice = chapters.slice(i * per, (i + 1) * per);
    if (slice.length) out.push(slice);
  }
  return out;
}

function readingLabel(book, slice) {
  return `${book} ${slice[0]}${slice.length > 1 ? `–${slice[slice.length - 1]}` : ''}`;
}

function communityView() {
  const seg = `
    <div class="seg">
      <button class="${state.comTab === 'plans' ? 'on' : ''}" data-action="com-tab" data-value="plans">Planos de leitura</button>
      <button class="${state.comTab === 'devo' ? 'on' : ''}" data-action="com-tab" data-value="devo">Devocionais</button>
    </div>`;
  return `
    <div class="page-head"><h1>Comunidade</h1><span class="muted small">Ler junto</span></div>
    <p class="muted small">Planos e devocionais deste aparelho. Para que outros pastores vejam e leiam junto em tempo real, o Verbum precisa de um servidor compartilhado.</p>
    ${seg}
    ${state.comTab === 'plans' ? plansView() : devoView()}
  `;
}

function plansView() {
  if (state.planOpen) {
    const p = PLANS.find(x => x.id === state.planOpen);
    const done = data.plans[p.id] || [];
    const days = planDays(p);
    const todayIdx = days.findIndex((_, i) => !done.includes(i));
    return `
      <div class="row spread" style="margin-bottom:10px">
        <button class="btn ghost sm" data-action="plan-close">← Planos</button>
        <span class="muted small">${done.length} de ${p.days} dias</span>
      </div>
      <h2 style="text-transform:none;letter-spacing:0;font-size:1.3rem;color:#fff;margin:0 0 10px">${esc(p.name)}</h2>
      <div class="progress" style="margin-bottom:16px"><i style="width:${Math.round(done.length / p.days * 100)}%"></i></div>
      ${days.map((slice, i) => `
        <button class="day-row ${done.includes(i) ? 'done' : ''} ${i === todayIdx ? 'today' : ''}" data-action="plan-check" data-plan="${p.id}" data-day="${i}">
          <span class="check">${done.includes(i) ? '✓' : ''}</span>
          <span style="flex:1">
            <span class="muted small">Dia ${i + 1}${i === todayIdx ? ' · hoje' : ''}</span><br>
            <strong>${esc(readingLabel(p.book, slice))}</strong>
          </span>
        </button>`).join('')}`;
  }
  return PLANS.map(p => {
    const done = (data.plans[p.id] || []).length;
    const pct = Math.round(done / p.days * 100);
    return `
      <button class="list-item" data-action="plan-open" data-id="${p.id}" style="flex-direction:column;align-items:stretch;gap:10px">
        <div class="row spread"><strong style="font-size:1.05rem">${esc(p.name)}</strong><span class="badge">${p.days} dias</span></div>
        <div class="progress"><i style="width:${pct}%"></i></div>
        <span class="muted small">${done} de ${p.days} dias concluídos</span>
      </button>`;
  }).join('');
}

function devoView() {
  return `
    <div class="card">
      <input class="input" id="post-title" placeholder="Título do devocional">
      <textarea class="input" id="post-text" rows="4" placeholder="Escreva a reflexão, um versículo ou um convite para ler junto"></textarea>
      <button class="btn block" data-action="post-add">Publicar neste aparelho</button>
    </div>
    ${data.posts.length
      ? data.posts.map((p, i) => {
          const text = `${p.title ? `${p.title}\n\n` : ''}${p.text}`;
          return `
          <div class="card">
            <strong>${esc(p.title || 'Devocional')}</strong>
            <div class="muted small">${fmtDate(p.at)}</div>
            <p style="white-space:pre-wrap;margin:10px 0">${esc(p.text)}</p>
            <div class="row">
              <a class="mini-pill" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">WhatsApp</a>
              <button class="mini-pill" data-action="post-share" data-i="${i}">Compartilhar</button>
              <button class="mini-pill" data-action="post-del" data-id="${p.id}">Remover</button>
            </div>
          </div>`;
        }).join('')
      : '<p class="muted">Nenhum devocional ainda.</p>'}
  `;
}

// ---------- Render e rotas ----------
function setTab(tab) {
  stopSpeech();
  state.tab = tab;
  state.book = null;
  state.chapter = null;
  state.note = null;
  state.preach = null;
  render();
  window.scrollTo(0, 0);
}

function render() {
  clearInterval(ticker);
  ticker = null;

  const activeTab = state.preach || state.note ? 'outlines' : state.tab;
  document.querySelectorAll('.tabbar button').forEach(b =>
    b.classList.toggle('active', b.dataset.tab === activeTab));
  updateBadge();

  let html;
  if (state.preach) html = preachView();
  else if (state.note && currentNote()) html = noteView();
  else if (state.tab === 'bible') html = bibleView();
  else if (state.tab === 'agenda') html = agendaView();
  else if (state.tab === 'outlines') html = outlinesView();
  else if (state.tab === 'community') html = communityView();
  else if (state.tab === 'notices') html = noticesView();
  else html = homeView();

  if (state.modal) html += modalView();
  view.innerHTML = html;
  const reading = !state.preach && !state.note && state.tab === 'bible' && state.book !== null && !state.showVersions;
  if (reading && (!data.lastRead || data.lastRead.b !== state.book || data.lastRead.c !== (state.chapter || 1))) {
    data.lastRead = { b: state.book, c: state.chapter || 1 };
    save();
  }
  document.body.classList.toggle('reading', reading);
  document.body.dataset.read = reading ? readPrefs().theme : '';
  if (state.preach) startTicker();
}

function openBook(index) {
  state.tab = 'bible';
  state.book = index;
  state.chapter = 1;
  state.note = null;
  state.preach = null;
  render();
  window.scrollTo(0, 0);
}

const actions = {
  tab: el => setTab(el.dataset.tab),
  preach: el => startPreach(el.dataset.id),
  move: el => moveCard(el.dataset.id, +el.dataset.dir),
  testament: el => { state.testament = el.dataset.value; state.book = null; render(); },
  book: el => { state.book = +el.dataset.index; state.chapter = 1; render(); },
  'back-books': () => { stopSpeech(); state.book = null; state.chapter = null; state.study = null; render(); },
  chapter: el => { stopSpeech(); state.chapter = +el.dataset.n; state.chapPicker = false; state.study = null; render(); window.scrollTo(0, 0); },
  'version-read': el => {
    const id = el.dataset.value;
    const v = versionOf(id);
    if (v && v.dl && !BibleStore.has(id)) { actions['version-download'](el); return; }
    if (v && v.imp && !hasText(id)) { actions['import-open'](el); return; }
    if (!data.library.includes(id)) { data.library.push(id); save(); }
    state.compare = [id];
    state.showVersions = false;
    if (state.book === null || state.tab !== 'bible') openBook(state.book ?? 0); else render();
  },
  'version-download': el => {
    const id = el.dataset.value;
    const v = versionOf(id);
    if (!data.library.includes(id)) { data.library.push(id); save(); }
    BibleStore.download(id, v && v.size);
    render();
  },
  'version-remove': el => {
    const id = el.dataset.value;
    BibleStore.remove(id);
    data.library = data.library.filter(x => x !== id);
    state.compare = state.compare.filter(x => x !== id);
    save();
    render();
  },
  'versions-open': () => { state.showVersions = true; state.book = null; stopSpeech(); render(); window.scrollTo(0, 0); },
  'versions-close': () => { state.showVersions = false; render(); },
  'cmp-mode': el => { state.cmpMode = el.dataset.value; render(); },
  study: el => {
    const v = +el.dataset.v;
    state.study = state.study && state.study.v === v ? null : { v };
    state.readPanel = false;
    state.chapPicker = false;
    render();
  },
  'study-word': el => {
    const i = +el.dataset.i;
    state.study.w = state.study.w === i ? undefined : i;
    render();
  },
  'study-close': () => { state.study = null; render(); },
  'study-retry': () => { Study.retry(state.book); render(); },
  'study-step': el => {
    const max = (versesOf(compareList()[0], state.book, state.chapter || 1) || []).length || 1;
    const v = Math.max(1, Math.min(max, state.study.v + (+el.dataset.dir)));
    state.study = { v };
    render();
  },
  'notes-toggle': () => { const p = readPrefs(); p.notes = !p.notes; state.noteEdit = null; save(); render(); },
  'note-edit': el => {
    state.noteEdit = +el.dataset.v;
    render();
    const ta = document.getElementById('vnote');
    if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  },
  'note-done': () => { state.noteEdit = null; render(); },
  'ver-panel': () => { state.verPanel = !state.verPanel; state.readPanel = false; state.chapPicker = false; render(); },
  'ver-pick': el => {
    const id = el.dataset.value;
    state.compare = [id, ...state.compare.filter(x => x !== id)].slice(0, MAX_COMPARE);
    if (state.compare.length > 1) state.compare = [id];
    state.verPanel = false;
    render();
  },
  'pick-testament': el => { state.testament = el.dataset.value; render(); },
  'pick-book': el => { state.pickBook = +el.dataset.index; render(); },
  'pick-chapter': el => {
    stopSpeech();
    state.book = state.pickBook ?? state.book;
    state.chapter = +el.dataset.n;
    state.pickBook = null;
    state.chapPicker = false;
    state.study = null;
    render();
    window.scrollTo(0, 0);
  },
  'read-panel': () => { state.readPanel = !state.readPanel; state.chapPicker = false; state.verPanel = false; render(); },
  'chap-picker': () => { state.chapPicker = !state.chapPicker; state.pickBook = null; state.readPanel = false; state.verPanel = false; render(); },
  'read-theme': el => { readPrefs().theme = el.dataset.value; save(); render(); },
  'read-size': el => {
    const p = readPrefs();
    p.size = Math.max(15, Math.min(28, p.size + (+el.dataset.dir)));
    save();
    render();
  },
  'chapter-step': el => {
    stopSpeech();
    const dir = +el.dataset.dir;
    let b = state.book;
    let c = (state.chapter || 1) + dir;
    if (c < 1 && b > 0) { b -= 1; c = BOOKS[b][1]; }
    if (c > BOOKS[b][1] && b < BOOKS.length - 1) { b += 1; c = 1; }
    state.book = b;
    state.chapter = Math.max(1, Math.min(c, BOOKS[b][1]));
    state.study = null;
    render();
    window.scrollTo(0, 0);
  },
  'lib-toggle': el => {
    const id = el.dataset.value;
    if (data.library.includes(id)) {
      data.library = data.library.filter(x => x !== id);
      state.compare = state.compare.filter(x => x !== id);
    } else {
      data.library.push(id);
    }
    save();
    render();
  },
  'compare-toggle': el => {
    const id = el.dataset.value;
    let cmp = state.compare.filter(x => data.library.includes(x));
    if (cmp.includes(id)) cmp = cmp.filter(x => x !== id);
    else cmp = [...cmp, id].slice(-MAX_COMPARE);
    state.compare = cmp.length ? cmp : [id];
    render();
  },
  'import-open': el => { state.modal = { kind: 'import', id: el.dataset.value, text: '' }; render(); },
  'import-save': () => importSave(),
  'modal-close': () => { state.modal = null; render(); },
  gloss: el => { state.modal = { kind: 'gloss', i: +el.dataset.i }; render(); },
  tts: () => {
    if (tts.speaking) { stopSpeech(); render(); }
    else speakChapter();
  },
  amb: () => { if (amb.ctx) ambientOff(); else ambientOn(); render(); },
  'music-toggle': () => toggleMusic(),

  // Esboços e bloco de notas
  'open-msg': el => openNote(el.dataset.id),
  'new-msg': () => newNote(),
  'use-outline': el => openOutline(+el.dataset.i),
  'note-close': () => closeNote(),
  'note-view': el => { saveNoteFromDom(); state.noteView = el.dataset.value; state.noteSec = null; render(); },
  'note-props': () => { state.showProps = !state.showProps; render(); },
  'note-preach': () => { saveNoteFromDom(); startPreach(state.note); },
  'note-delete': () => {
    const rec = currentNote();
    if (!rec || !confirm('Excluir este esboço?')) return;
    data.messages = data.messages.filter(m => m.id !== rec.id);
    save();
    state.note = null;
    state.showProps = false;
    render();
  },
  'prop-dur': el => { const rec = currentNote(); rec.duration = +el.dataset.value; rec.updated = Date.now(); save(); render(); },
  'sec-open': el => { saveNoteFromDom(); state.noteSec = +el.dataset.i; render(); window.scrollTo(0, 0); },
  'sec-close': () => { state.noteSec = null; render(); },
  'sec-step': el => { state.noteSec += +el.dataset.dir; render(); window.scrollTo(0, 0); },
  'out-tab': el => { state.outTab = el.dataset.value; render(); },
  'folder-open': el => { state.folderFilter = el.dataset.value; state.outTab = 'board'; setTab('outlines'); },
  'folder-filter': el => { state.folderFilter = el.dataset.value; render(); },
  'new-folder': () => {
    const n = (prompt('Nome da pasta:') || '').trim();
    if (n && !data.folders.includes(n)) { data.folders.push(n); save(); }
    render();
  },

  // Agenda
  'cal-nav': el => {
    let { y, m } = state.cal;
    m += +el.dataset.dir;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    state.cal = { y, m };
    render();
  },
  'cal-day': el => {
    const key = el.dataset.date;
    state.selDay = key;
    state.evDraft = { ...state.evDraft, date: key };
    render();
  },
  'ev-type': el => { state.evDraft = { ...state.evDraft, type: el.dataset.type }; render(); },
  'ev-preset': el => {
    const t = typeOf(el.dataset.type);
    state.evDraft = { ...state.evDraft, type: t.id, title: t.label };
    render();
  },
  'add-event': () => addEvent(),
  'del-event': el => {
    if (!confirm('Remover este compromisso?')) return;
    data.events = data.events.filter(x => x.id !== el.dataset.id);
    save();
    render();
  },

  // Avisos
  'notif-enable': () => { if (window.VerbumPush) window.VerbumPush.open(); },
  'notice-read-all': () => { data.notices.forEach(n => { n.read = true; }); save(); render(); },

  // Comunidade
  'com-tab': el => { state.comTab = el.dataset.value; state.planOpen = null; render(); },
  'plan-open': el => { state.planOpen = el.dataset.id; render(); window.scrollTo(0, 0); },
  'plan-close': () => { state.planOpen = null; render(); },
  'plan-check': el => {
    const id = el.dataset.plan;
    const day = +el.dataset.day;
    const done = data.plans[id] || [];
    data.plans[id] = done.includes(day) ? done.filter(x => x !== day) : [...done, day];
    save();
    render();
  },
  'post-add': () => {
    const title = document.getElementById('post-title').value.trim();
    const text = document.getElementById('post-text').value.trim();
    if (!text) { alert('Escreva o devocional antes de publicar.'); return; }
    data.posts.unshift({ id: uid(), title, text, at: Date.now() });
    save();
    render();
  },
  'post-share': el => {
    const p = data.posts[+el.dataset.i];
    const text = `${p.title ? `${p.title}\n\n` : ''}${p.text}`;
    if (navigator.share) {
      navigator.share({ title: p.title || 'Devocional', text }).catch(() => { /* cancelado */ });
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => alert('Texto copiado.'));
    }
  },
  'post-del': el => {
    if (!confirm('Remover este devocional?')) return;
    data.posts = data.posts.filter(p => p.id !== el.dataset.id);
    save();
    render();
  },

  // Modo Pregar
  dur: () => {},
  'exit-preach': () => { state.preach = null; render(); },
  'toggle-timer': () => { state.preach.running = !state.preach.running; render(); },
  'topic-next': () => { state.preach.index++; render(); },
  'topic-prev': () => { state.preach.index--; render(); },
};

document.addEventListener('click', e => {
  const cmdBtn = e.target.closest('[data-cmd]');
  if (cmdBtn) { applyCmd(cmdBtn.dataset.cmd, cmdBtn.dataset.value); return; }
  const el = e.target.closest('[data-action], [data-tab]');
  if (!el || el.disabled) return;
  const name = el.dataset.action || 'tab';
  if (actions[name]) actions[name](el);
});

// Mantém a seleção do texto ao tocar na barra de formatação
document.addEventListener('mousedown', e => {
  if (e.target.closest('.fmt')) e.preventDefault();
});

// Arrastar cartão entre colunas do Kanban
document.addEventListener('dragstart', e => {
  const card = e.target.closest('.kcard');
  if (!card) return;
  e.dataTransfer.setData('text/plain', card.dataset.id);
  e.dataTransfer.effectAllowed = 'move';
  card.classList.add('dragging');
});

document.addEventListener('dragend', e => {
  const card = e.target.closest('.kcard');
  if (card) card.classList.remove('dragging');
});

document.addEventListener('dragover', e => {
  const col = e.target.closest('.col');
  if (!col) return;
  e.preventDefault();
  document.querySelectorAll('.col.over').forEach(c => { if (c !== col) c.classList.remove('over'); });
  col.classList.add('over');
});

document.addEventListener('dragleave', e => {
  const col = e.target.closest('.col');
  if (col && !col.contains(e.relatedTarget)) col.classList.remove('over');
});

document.addEventListener('drop', e => {
  const col = e.target.closest('.col');
  if (!col) return;
  e.preventDefault();
  setStatus(e.dataTransfer.getData('text/plain'), col.dataset.status);
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'vnote') {
    data.vnotes = data.vnotes || {};
    const k = noteKey(+t.dataset.v);
    if (t.value.trim()) data.vnotes[k] = t.value; else delete data.vnotes[k];
    save();
    return;
  }
  if (t.id === 'note-body') {
    saveNoteFromDom();
  } else if (t.id === 'book-search') {
    state.bookQuery = t.value;
    const pos = t.selectionStart;
    render();
    const inp = document.getElementById('book-search');
    if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
  } else if (t.id === 'msg-search') {
    state.msgQuery = t.value;
    document.getElementById('board').innerHTML = boardHtml();
  } else if (t.id === 'import-text' && state.modal) {
    state.modal.text = t.value;
  } else if (t.dataset.ev) {
    state.evDraft[t.dataset.ev] = t.value;
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'import-file' && state.modal && t.files && t.files[0]) {
    t.files[0].text().then(text => {
      state.modal.text = text;
      const ta = document.getElementById('import-text');
      if (ta) ta.value = text;
    });
    return;
  }
  if (t.id === 'music-file' && t.files && t.files[0]) {
    loadMusic(t.files[0]);
    return;
  }
  if (t.dataset.ev) {
    state.evDraft[t.dataset.ev] = t.value;
    return;
  }
  if (t.dataset.prop && currentNote()) {
    const rec = currentNote();
    rec[t.dataset.prop] = t.value;
    rec.updated = Date.now();
    save();
    render();
  }
});

data = load();
bible = loadBible();
render();
Study.onReady(() => {
  if (state.study && state.tab === 'bible') {
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }
});
BibleStore.onChange(() => {
  if (state.tab === 'bible' || state.tab === 'home') {
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }
});
// A Almeida 1911 já vem na biblioteca: baixa sozinha na primeira vez
BibleStore.ready.then(async () => {
  // Almeida 1911 com ortografia atual: troca a cópia antiga ("aquelle", "Christo") pela nova
  if (!data.bibleV3) {
    if (BibleStore.has('ARC1911')) await BibleStore.remove('ARC1911');
    data.bibleV3 = true; save();
  }
  if (data.library.includes('ARC1911') && !BibleStore.has('ARC1911') && navigator.onLine !== false) {
    BibleStore.download('ARC1911', VERSIONS[0].size);
  }
});
checkReminders();
setInterval(checkReminders, 30000);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* offline opcional */ });
}
