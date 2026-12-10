/* Verbum · som para leitura: PAD em qualquer tom (gerado no aparelho) e suas músicas em loop. */
// Instrumentais liberados pelos autores (tocam pelo player do YouTube, em loop)
const TRACKS = [{ id: '6zeYj0X6sHE', title: 'Instrumental para leitura', by: 'Liberado pelos autores para o Verbum' }];
const YT = { cur: null };
const ytBox = document.createElement('div');
ytBox.className = 'yt-mini'; ytBox.hidden = true;
document.body.appendChild(ytBox);
function ytPlay(id) {
  YT.cur = id;
  const t = TRACKS.find(x => x.id === id) || {};
  ytBox.hidden = false;
  ytBox.innerHTML = `<div class="yt-head"><span>🎼 ${esc(t.title || 'Instrumental')}</span><button data-yt="min" aria-label="Recolher">▾</button><button data-yt="stop" aria-label="Parar">✕</button></div>
    <iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&loop=1&playlist=${id}&playsinline=1&rel=0&modestbranding=1" title="${esc(t.title || 'Instrumental')}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
  sndUi();
}
function ytStop() { YT.cur = null; ytBox.hidden = true; ytBox.innerHTML = ''; ytBox.classList.remove('min'); sndUi(); }
ytBox.addEventListener('click', e => {
  const b = e.target.closest('[data-yt]');
  if (!b) return;
  if (b.dataset.yt === 'stop') ytStop();
  else { ytBox.classList.toggle('min'); b.textContent = ytBox.classList.contains('min') ? '▴' : '▾'; }
});

const KEYS = [['C', 'Dó'], ['C#', 'Dó#'], ['D', 'Ré'], ['D#', 'Ré#'], ['E', 'Mi'], ['F', 'Fá'], ['F#', 'Fá#'], ['G', 'Sol'], ['G#', 'Sol#'], ['A', 'Lá'], ['A#', 'Lá#'], ['B', 'Si']];
const TIMBRES = [['suave', 'Suave'], ['quente', 'Quente'], ['celestial', 'Celestial']];
const SND = { ctx: null, master: null, rev: null, voices: null, key: null, open: false, songs: [], cur: null, audio: null };
const sndPrefs = () => { data.sound = data.sound || { key: 'D', timbre: 'quente', vol: 0.55, mvol: 0.8, loop: 'all' }; return data.sound; };

function sndCtx() {
  if (SND.ctx) return SND.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* iPhone: toca mesmo no modo silencioso */ }
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = sndPrefs().vol * 0.5;
  // Reverb: resposta de sala gerada com ruído que se apaga devagar
  const len = ctx.sampleRate * 5;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const rev = ctx.createConvolver(); rev.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.55;
  const dry = ctx.createGain(); dry.gain.value = 0.6;
  master.connect(dry); master.connect(rev); rev.connect(wet);
  dry.connect(ctx.destination); wet.connect(ctx.destination);
  Object.assign(SND, { ctx, master });
  return ctx;
}

const noteHz = (key, oct) => 440 * Math.pow(2, (KEYS.findIndex(k => k[0] === key) - 9) / 12 + (oct - 4));

function padVoices(key, timbre) {
  const ctx = SND.ctx;
  const out = ctx.createGain(); out.gain.value = 0;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass';
  filter.frequency.value = timbre === 'suave' ? 700 : timbre === 'celestial' ? 2400 : 1100;
  filter.Q.value = 0.6;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.045;
  const lfoAmt = ctx.createGain(); lfoAmt.gain.value = timbre === 'celestial' ? 900 : 380;
  lfo.connect(lfoAmt); lfoAmt.connect(filter.frequency);
  filter.connect(out); out.connect(SND.master);
  const root = noteHz(key, 3);
  // Acorde aberto (1, 5, 8, 9, 10): sem terça marcada, combina com qualquer louvor no tom
  const tones = [[root / 2, 0.55, 'sine'], [root, 0.5], [root * 1.5, 0.38], [root * 2, 0.32], [root * 2 * 1.122, 0.16], [root * 3, 0.12]];
  if (timbre === 'celestial') tones.push([root * 4, 0.1, 'sine'], [root * 6, 0.05, 'sine']);
  const nodes = [lfo];
  tones.forEach(([f, g, type]) => {
    const kinds = type ? [[type, 0]] : timbre === 'suave' ? [['triangle', -4], ['sine', 4]] : [['sawtooth', -7], ['sawtooth', 7], ['triangle', 0]];
    kinds.forEach(([t, cents]) => {
      const o = ctx.createOscillator(); o.type = t; o.frequency.value = f; o.detune.value = cents;
      const gg = ctx.createGain(); gg.gain.value = g / kinds.length * (t === 'sawtooth' ? 0.55 : 1);
      // respiração lenta em cada voz
      const l2 = ctx.createOscillator(); l2.frequency.value = 0.03 + Math.random() * 0.05;
      const l2a = ctx.createGain(); l2a.gain.value = gg.gain.value * 0.35;
      l2.connect(l2a); l2a.connect(gg.gain);
      o.connect(gg); gg.connect(filter);
      o.start(); l2.start();
      nodes.push(o, l2);
    });
  });
  lfo.start();
  out.gain.setTargetAtTime(1, ctx.currentTime, 1.2);
  return { out, nodes };
}

function padPlay(key) {
  const ctx = sndCtx();
  if (!ctx) { alert('Seu navegador não toca som ambiente.'); return; }
  if (ctx.state === 'suspended') ctx.resume();
  const p = sndPrefs();
  p.key = key || p.key; save();
  const old = SND.voices;
  SND.voices = padVoices(p.key, p.timbre);
  SND.key = p.key;
  if (old) { old.out.gain.setTargetAtTime(0, ctx.currentTime, 0.9); setTimeout(() => old.nodes.forEach(n => { try { n.stop(); } catch { /* ok */ } }), 5000); }
  amb.ctx = ctx;
  sndUi();
}
function padStop() {
  if (!SND.voices) return;
  const v = SND.voices; SND.voices = null; SND.key = null;
  v.out.gain.setTargetAtTime(0, SND.ctx.currentTime, 0.8);
  setTimeout(() => v.nodes.forEach(n => { try { n.stop(); } catch { /* ok */ } }), 4500);
  amb.ctx = null;
  sndUi();
}
// O botão antigo "Ambiente" agora usa o PAD
ambientOn = () => padPlay();
ambientOff = () => padStop();

// ---------- Minhas músicas (guardadas no aparelho) ----------
const sndDb = () => new Promise((res, rej) => {
  const r = indexedDB.open('verbum-music', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function sndList() {
  try {
    const db = await sndDb();
    SND.songs = await new Promise(res => { const q = db.transaction('songs').objectStore('songs').getAll(); q.onsuccess = () => res(q.result.map(s => ({ id: s.id, name: s.name, at: s.at })).sort((a, b) => a.at - b.at)); q.onerror = () => res([]); });
  } catch { SND.songs = []; }
  sndUi();
}
async function sndAdd(files) {
  const db = await sndDb();
  for (const f of files) {
    const rec = { id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: f.name.replace(/\.[^.]+$/, ''), blob: f, at: Date.now() };
    await new Promise(res => { const t = db.transaction('songs', 'readwrite'); t.objectStore('songs').put(rec); t.oncomplete = res; t.onerror = res; });
  }
  await sndList();
}
async function sndDel(id) {
  if (SND.cur === id) sndStopSong();
  const db = await sndDb();
  await new Promise(res => { const t = db.transaction('songs', 'readwrite'); t.objectStore('songs').delete(id); t.oncomplete = res; t.onerror = res; });
  await sndList();
}
async function sndPlaySong(id) {
  const db = await sndDb();
  const rec = await new Promise(res => { const q = db.transaction('songs').objectStore('songs').get(id); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
  if (!rec) return;
  if (!SND.audio) {
    SND.audio = new Audio();
    SND.audio.addEventListener('ended', () => {
      const p = sndPrefs();
      if (p.loop === 'one') { SND.audio.currentTime = 0; SND.audio.play(); return; }
      const i = SND.songs.findIndex(s => s.id === SND.cur);
      const next = SND.songs[(i + 1) % SND.songs.length];
      if (next) sndPlaySong(next.id);
    });
  }
  if (SND.audio.src) URL.revokeObjectURL(SND.audio.src);
  SND.audio.src = URL.createObjectURL(rec.blob);
  SND.audio.volume = sndPrefs().mvol;
  SND.audio.loop = false;
  SND.cur = id;
  try { await SND.audio.play(); } catch { /* precisa de toque */ }
  musicState.playing = true; musicState.name = rec.name;
  sndUi();
}
function sndStopSong() { if (SND.audio) SND.audio.pause(); SND.cur = null; musicState.playing = false; sndUi(); }
function sndPauseSong() { if (!SND.audio) return; if (SND.audio.paused) SND.audio.play(); else SND.audio.pause(); sndUi(); }

// ---------- Tela "Som para leitura" e mini player ----------
const sndBox = document.createElement('div'); sndBox.className = 'snd-bg'; sndBox.hidden = true; document.body.appendChild(sndBox);
const sndPill = document.createElement('div'); sndPill.className = 'snd-pill'; sndPill.hidden = true; document.body.appendChild(sndPill);

function sndUi() {
  const p = sndPrefs();
  const playingSong = SND.audio && !SND.audio.paused && SND.cur;
  const songName = (SND.songs.find(s => s.id === SND.cur) || {}).name || '';
  // mini player
  if ((SND.voices || SND.cur) && !SND.open) {
    sndPill.hidden = false;
    sndPill.innerHTML = `<button data-snd="open" class="snd-pinfo"><span class="snd-eq ${SND.voices || playingSong ? 'on' : ''}"><i></i><i></i><i></i></span>
      <span>${SND.voices ? `PAD em ${SND.key}` : ''}${SND.voices && SND.cur ? ' · ' : ''}${SND.cur ? esc(songName).slice(0, 22) : ''}</span></button>
      <button data-snd="stopall" aria-label="Parar som">■</button>`;
  } else { sndPill.hidden = true; sndPill.innerHTML = ''; }
  if (!SND.open) { sndBox.hidden = true; sndBox.innerHTML = ''; return; }
  sndBox.hidden = false;
  sndBox.innerHTML = `
    <section class="snd" role="dialog" aria-label="Som para leitura">
      <header><div><small>Para ler e orar</small><b>Som ambiente</b></div><button data-snd="close" aria-label="Fechar">✕</button></header>
      <div class="snd-card">
        <div class="snd-row"><b>🎹 PAD</b>${SND.voices ? `<button class="snd-stop" data-snd="pad-stop">■ Parar</button>` : `<button class="snd-play" data-snd="pad-play">▶ Tocar em ${p.key}</button>`}</div>
        <div class="snd-keys">${KEYS.map(([k, pt]) => `<button class="${(SND.key || p.key) === k ? 'on' : ''} ${SND.key === k ? 'live' : ''}" data-snd="key" data-k="${k}"><b>${k}</b><small>${pt}</small></button>`).join('')}</div>
        <div class="snd-seg">${TIMBRES.map(([id, l]) => `<button class="${p.timbre === id ? 'on' : ''}" data-snd="timbre" data-t="${id}">${l}</button>`).join('')}</div>
        <label class="snd-vol">🔈<input type="range" id="snd-vol" min="0" max="1" step="0.01" value="${p.vol}">🔊</label>
        <p class="snd-tip">Escolha o tom da música da sua igreja. O PAD é gerado no próprio celular, sem internet.</p>
      </div>
      <div class="snd-card">
        <div class="snd-row"><b>🎼 Instrumentais do Verbum</b></div>
        ${TRACKS.map(t => `
          <div class="snd-track ${YT.cur === t.id ? 'cur' : ''}">
            <img src="https://i.ytimg.com/vi/${t.id}/mqdefault.jpg" alt="" loading="lazy">
            <span><b>${esc(t.title)}</b><small>${esc(t.by)}</small></span>
            <button data-snd="${YT.cur === t.id ? 'yt-stop' : 'yt'}" data-id="${t.id}">${YT.cur === t.id ? '■' : '▶'}</button>
          </div>`).join('')}
        <p class="snd-tip">Toca em loop enquanto você lê. Se não começar sozinho, toque no ▶ do player que aparece embaixo.</p>
      </div>
      <div class="snd-card">
        <div class="snd-row"><b>🎵 Minhas músicas</b>
          <label class="snd-add">＋ Adicionar<input type="file" accept="audio/*" multiple id="snd-file" hidden></label></div>
        ${SND.songs.length ? `<div class="snd-songs">${SND.songs.map(s => `
          <div class="snd-song ${SND.cur === s.id ? 'cur' : ''}">
            <button data-snd="${SND.cur === s.id ? 'song-pause' : 'song'}" data-id="${s.id}">${SND.cur === s.id && playingSong ? '❚❚' : '▶'}</button>
            <span>${esc(s.name)}</span>
            <button class="snd-x" data-snd="song-del" data-id="${s.id}" aria-label="Remover">✕</button>
          </div>`).join('')}</div>` : '<p class="snd-tip">Adicione louvores instrumentais do seu celular (MP3, M4A). Eles ficam guardados no aparelho e tocam em loop enquanto você lê.</p>'}
        <div class="snd-seg">
          <button class="${p.loop === 'one' ? 'on' : ''}" data-snd="loop" data-l="one">🔂 Repetir a mesma</button>
          <button class="${p.loop !== 'one' ? 'on' : ''}" data-snd="loop" data-l="all">🔁 Tocar todas</button>
        </div>
        <label class="snd-vol">🔈<input type="range" id="snd-mvol" min="0" max="1" step="0.01" value="${p.mvol}">🔊</label>
      </div>
      <p class="snd-tip">Dá para tocar o PAD e uma música ao mesmo tempo. No iPhone, deixe o Verbum aberto para o som continuar.</p>
    </section>`;
}

function sndOpen() { SND.open = true; sndList(); sndUi(); }
sndBox.addEventListener('click', e => { if (e.target === sndBox) { SND.open = false; sndUi(); render(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-snd]');
  if (!b || !(sndBox.contains(b) || sndPill.contains(b))) return;
  const a = b.dataset.snd, p = sndPrefs();
  if (a === 'close') { SND.open = false; sndUi(); if (state.tab === 'bible' || state.devoDay !== null) render(); }
  else if (a === 'open') sndOpen();
  else if (a === 'stopall') { padStop(); sndStopSong(); ytStop(); if (typeof render === 'function' && state.readPanel) render(); }
  else if (a === 'yt') ytPlay(b.dataset.id);
  else if (a === 'yt-stop') ytStop();
  else if (a === 'pad-play') padPlay();
  else if (a === 'pad-stop') padStop();
  else if (a === 'key') padPlay(b.dataset.k);
  else if (a === 'timbre') { p.timbre = b.dataset.t; save(); if (SND.voices) padPlay(); else sndUi(); }
  else if (a === 'song') sndPlaySong(b.dataset.id);
  else if (a === 'song-pause') sndPauseSong();
  else if (a === 'song-del') sndDel(b.dataset.id);
  else if (a === 'loop') { p.loop = b.dataset.l; save(); sndUi(); }
});
document.addEventListener('input', e => {
  const p = sndPrefs();
  if (e.target.id === 'snd-vol') { p.vol = +e.target.value; if (SND.master) SND.master.gain.setTargetAtTime(p.vol * 0.5, SND.ctx.currentTime, 0.1); save(); }
  if (e.target.id === 'snd-mvol') { p.mvol = +e.target.value; if (SND.audio) SND.audio.volume = p.mvol; save(); }
});
document.addEventListener('change', e => { if (e.target.id === 'snd-file' && e.target.files.length) sndAdd([...e.target.files]); });

// Entradas: painel "Aa" da Bíblia e leitura dos devocionais
actions['sound-open'] = () => sndOpen();
const _readerViewSnd = readerView;
readerView = function () {
  return _readerViewSnd().replace(/<button class="[^"]*" data-action="amb">[\s\S]*?<\/button>\s*<label class="rd-file">[\s\S]*?<\/label>\s*(<button class="[^"]*" data-action="music-toggle">[\s\S]*?<\/button>)?/,
      `<button class="${SND.voices || SND.cur ? 'on' : ''}" data-action="sound-open">🎧 Som ambiente${SND.voices ? ` · ${SND.key}` : ''}</button>`);
};
const _devoReaderSnd = devoReader;
devoReader = function () {
  return _devoReaderSnd().replace(/(<div class="pv-read-bar">[\s\S]*?<\/span>)/, `$1<button class="pv-snd ${SND.voices || SND.cur ? 'on' : ''}" data-action="sound-open" aria-label="Som ambiente">🎧</button>`);
};
