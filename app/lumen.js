/* Verbum · Lumen, o assistente do app.
   Responde sobre agenda, esboços, conversas, devocionais, Bíblia e uso do app.
   Usa IA gratuita no servidor (Cloudflare Workers AI) e, sem servidor, respostas locais. */
const docText = m => { const d = document.createElement('div'); d.innerHTML = m.doc || ''; return [...d.children].map(x => x.textContent.trim()).filter(Boolean).join(' · ') || d.textContent; };
const LUMEN = { open: false, busy: false, rec: null, chunks: [], recording: false, err: '' };

const LUMEN_GUIDE = `GUIA DO APP Verbum:
- Início: versículo do dia, devocional para continuar, atalhos e próximo compromisso.
- Bíblia: abre no último capítulo; toque em "Livro ▾" para trocar livro/capítulo; a sigla (ex.: ARC1911) troca ou compara versões e baixa outras; o lápis abre anotações na margem; "Aa" muda fundo preto/branco, tamanho da letra e áudio; tocar num versículo abre o estudo do hebraico/grego (Strong).
- Esboços: caderno de mensagens; lápis cria página; barra embaixo tem Desenhar (caneta ou dedo), Título, Tópico, negrito, marcar; "⋯" mostra dados (texto bíblico, duração, pasta, etapa) e papel branco/preto; "Pregar" abre o cronômetro com os tópicos.
- Agenda: criar compromissos com tipo, local, endereço (abre no Maps/Waze) e lembrete; os lembretes viram notificação no celular.
- Comunidade > Devocionais: vitrine com Spurgeon (Manhã e Noite) e séries Verbum; "Ler em grupo" convida um grupo; "Publicar devocional" cadastra devocionais autorizados.
- Comunidade > Conversas: "＋" envia seu link de amizade pelo WhatsApp, pede amizade por e-mail ou cria grupo escolhendo amigos; mensagens chegam em tempo real.
- Comunidade > Mural: publicar frase, foto ou "frase na foto"; curtir e compartilhar.
- Avisos: pedidos de amizade (aceitar/recusar), convites para devocionais, lembretes; "Ativar notificações" liga as notificações no celular (no iPhone, instale pela Tela de Início).
- Lumen: além de responder, marca compromissos na agenda (ex.: "marque reunião pastoral amanhã às 20h no Mevam, assunto Cristo") e mostra "Desfazer".
- Perfil: toque na sua foto no topo para trocar foto, nome, bio, senha ou sair.`;

function lumenContext() {
  const now = new Date();
  const fmt = ts => new Date(ts).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const ev = data.events.filter(e => e.at > now - 6 * 3600e3 && e.at < +now + 45 * 864e5).sort((a, b) => a.at - b.at).slice(0, 25)
    .map(e => `- ${fmt(e.at)} · ${typeOf(e.type).label}: ${e.title}${e.place ? ` · local: ${e.place}` : ''}${e.address ? ` (${e.address})` : ''}${e.notes ? ` · obs: ${e.notes}` : ''}`);
  const notes = data.messages.slice().sort((a, b) => b.updated - a.updated).slice(0, 12)
    .map(m => `- "${m.title || 'Sem título'}"${m.verse ? ` · ${m.verse}` : ''} · ${columnOf(statusOf(m)).label} · pasta ${m.folder} · ${m.duration} min · editado ${fmt(m.updated)}\n  Texto: ${docText(m).replace(/\s+/g, ' ').slice(0, 600)}`);
  const devos = allDevos().map(d => `- ${d.title} (${d.author}): ${devoDone(d.id).length}/${d.days.length} dias lidos${nextDay(d) !== null ? `; próximo: dia ${nextDay(d) + 1} "${d.days[nextDay(d)].title}"` : ''}`);
  const chats = (data.groups || []).slice(0, 8).map(g => {
    const c = G.cache[g.code];
    const last = c ? c.msgs.filter(m => m.kind !== 'post').slice(-4).map(m => `${m.mine ? 'Você' : m.name || 'Sistema'}: ${m.text}`).join(' | ') : '';
    return `- ${g.kind === 'dm' ? 'Conversa com' : 'Grupo'} ${chatName(g, c)}${G.unread(g.code) ? ` (${G.unread(g.code)} não lidas)` : ''}${last ? ` · últimas: ${last}` : ''}`;
  });
  const me = (typeof U !== 'undefined' && U.me) || {};
  const reqs = Object.values(me.requests || {}).map(r => `- ${r.name} pediu amizade`);
  const inbox = (me.inbox || []).slice(0, 6).map(n => `- ${n.text}`);
  const vod = verseOfDay();
  const lr = data.lastRead || { b: 42, c: 1 };
  const vn = Object.entries(data.vnotes || {}).slice(-8).map(([k, v]) => { const [b, c, vv] = k.split('|'); return `- ${BOOKS[b][0]} ${c}:${vv}: ${v.slice(0, 160)}`; });
  return [
    `AGORA: ${now.toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`,
    `PESSOA: ${profile().name || 'sem nome'}${profile().bio ? ` · ${profile().bio}` : ''}`,
    `TIPOS DE AGENDA: ${EVENT_TYPES.map(t => `${t.id}=${t.label}`).join(', ')}`,
    `AGENDA (próximos 45 dias):\n${ev.join('\n') || '- nada marcado'}`,
    `ESBOÇOS (mais recentes):\n${notes.join('\n') || '- nenhum'}`,
    `DEVOCIONAIS:\n${devos.join('\n')}`,
    `CONVERSAS:\n${chats.join('\n') || '- nenhuma'}`,
    `PEDIDOS E AVISOS:\n${[...reqs, ...inbox].join('\n') || '- nenhum'}`,
    `BÍBLIA: última leitura ${BOOKS[lr.b][0]} ${lr.c}; versículo do dia ${vod.ref}${vod.text ? `: "${vod.text}"` : ''}`,
    `ANOTAÇÕES NA BÍBLIA:\n${vn.join('\n') || '- nenhuma'}`,
    `CADERNO DA BÍBLIA (por capítulo):\n${Object.entries(data.cnotes || {}).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 6).map(([k, r]) => { const [b, c] = k.split('|'); const d = document.createElement('div'); d.innerHTML = r.html || ''; return `- ${BOOKS[b][0]} ${c}: ${d.textContent.replace(/\s+/g, ' ').slice(0, 300)}`; }).join('\n') || '- vazio'}`,
    LUMEN_GUIDE,
  ].join('\n\n');
}


// ---------- Marcar na agenda ----------
const LM_WEEK = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const lmPad = n => String(n).padStart(2, '0');
const lmISO = d => `${d.getFullYear()}-${lmPad(d.getMonth() + 1)}-${lmPad(d.getDate())}`;
const lmCap = x => x ? x.charAt(0).toLocaleUpperCase('pt-BR') + x.slice(1) : x;
const lmType = t => { const x = norm(t || ''); return /prega|culto|ministra|santa ceia|batismo/.test(x) ? 'pregacao' : /viage|miss/.test(x) ? 'missao' : /reuni|pastor|lider|conselho|encontro/.test(x) ? 'pastoral' : 'externa'; };

// Entende pedidos como “marque reunião pastoral amanhã às 20h no Mevam, assunto Cristo”
function lumenParseEvent(q) {
  const t = norm(q);
  if (!/\b(marc|marq|agend|coloc|adicion|anot|lembr|cri[ae]r?\b|bot[ae]\b)/.test(t) || /\b(como|onde)\b/.test(t)) return null;
  if (!/(hoje|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|\bdia \d|\d{1,2}\/\d{1,2}|\d{1,2}\s*(h|:|horas?)\b|meio.dia)/.test(t)) return null;
  let rest = ` ${q.replace(/\s+/g, ' ').trim()} `;
  const cut = re => { const m = rest.match(re); if (m) rest = rest.replace(m[0], ' '); return m; };
  // assunto
  let notes = '';
  const mn = cut(/[,.;]?\s*(?:com o |com a )?(?:assunto|tema|pauta)\s*(?:[:é-]|ser[áa])?\s*(.+)$/i) || cut(/[,.;]?\s*(?:para |pra )?(?:tratar|falar|conversar)\s+(.+)$/i) || cut(/[,.;]?\s+sobre\s+(.+)$/i);
  if (mn) notes = mn[0].trim().replace(/^[,.;]\s*/, '').replace(/^(com o |com a )/i, '').replace(/^(assunto|tema|pauta)\s*(:|é|-)?\s*/i, '').replace(/^(para|pra)\s+/i, '').replace(/^sobre\s+/i, '').replace(/[.!]+$/, '').trim();
  // hora
  let hh = null, mm = 0;
  const mt = cut(/\s(?:às|as|a partir das|das)?\s*(\d{1,2})(?:\s*(?::|h)\s*(\d{2})|\s*h(?:oras?)?\b|\s*horas?\b)(?:\s*(da manhã|da manha|da tarde|da noite))?/i);
  const mnoon = !mt && cut(/\s(?:ao |às |as )?(meio[- ]dia|meia[- ]noite)(?=[\s,.;!?]|$)/i);
  if (mnoon) { hh = /meio/i.test(mnoon[1]) ? 12 : 0; }
  if (mt) { hh = +mt[1]; mm = +(mt[2] || 0); if (mt[3] && /tarde|noite/i.test(mt[3]) && hh < 12) hh += 12; }
  // data
  const now = new Date();
  let day = null;
  const md = cut(/\s(?:depois de amanhã|depois de amanha)(?=[\s,.;!?]|$)/i) ? 2 : null;
  if (md !== null) day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
  else if (cut(/\s(?:amanhã|amanha)(?=[\s,.;!?]|$)/i)) day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  else if (cut(/\s(?:hoje)(?=[\s,.;!?]|$)/i)) day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  else {
    const mdm = cut(/\s(?:dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/i);
    const mdd = !mdm && cut(/\s(?:no\s+)?dia\s+(\d{1,2})\b/i);
    const mw = !mdm && !mdd && cut(/\s(?:na|no|nesta|neste|próxima|proxima|próximo|proximo)?\s*(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)(?:-feira)?(?=[\s,.;!?]|$)/i);
    if (mdm) { const y = mdm[3] ? (+mdm[3] < 100 ? 2000 + +mdm[3] : +mdm[3]) : now.getFullYear(); day = new Date(y, +mdm[2] - 1, +mdm[1]); if (!mdm[3] && day < new Date(now.getFullYear(), now.getMonth(), now.getDate())) day.setFullYear(y + 1); }
    else if (mdd) { day = new Date(now.getFullYear(), now.getMonth(), +mdd[1]); if (day < new Date(now.getFullYear(), now.getMonth(), now.getDate())) day.setMonth(day.getMonth() + 1); }
    else if (mw) { const w = LM_WEEK.indexOf(norm(mw[1])); day = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let k = (w - day.getDay() + 7) % 7; day.setDate(day.getDate() + k); }
  }
  if (hh === null) return { ask: true };
  if (!day) { day = new Date(now.getFullYear(), now.getMonth(), now.getDate()); if (day.getTime() + (hh * 60 + mm) * 60000 < +now) day.setDate(day.getDate() + 1); }
  // comando, local e título
  rest = rest.replace(/^\s*(?:lumen[,]?\s*)?(?:por favor[,]?\s*)?(?:me\s+)?(?:marque|marca|marcar|agende|agenda|agendar|coloque|coloca|colocar|adicione|adiciona|adicionar|anote|anota|crie|cria|bota|bote)\s+(?:pra mim\s+|para mim\s+)?(?:na (?:minha )?agenda\s*)?(?:(?:uma|um|o|a)\s+)?/i, ' ')
    .replace(/\s(?:na (?:minha )?agenda)\b/i, ' ').replace(/\s(?:pra mim|para mim)\b/i, ' ').replace(/\s+/g, ' ').trim().replace(/^[,.;-]+|[,.;-]+$/g, '').trim();
  let title = rest, place = '';
  const mp = rest.match(/^(.*?)\s+(?:no|na|em)\s+(.+)$/i);
  if (mp && mp[1].trim()) { title = mp[1].trim(); place = mp[2].trim(); }
  title = title.replace(/[,.;]+$/, '').trim();
  const type = lmType(title);
  if (!title) title = typeOf(type).label;
  return { titulo: lmCap(title), data: lmISO(day), hora: `${lmPad(hh)}:${lmPad(mm)}`, local: place.replace(/[,.;]+$/, ''), assunto: lmCap(notes), tipo: type, lembrete: 60 };
}

// Cria o compromisso a partir do pedido (do Lumen na IA ou do leitor local)
function lumenAddEvent(o) {
  if (!o || !/^\d{4}-\d{2}-\d{2}$/.test(o.data || '') || !/^\d{1,2}:\d{2}$/.test(o.hora || '')) return null;
  const at = new Date(`${o.data}T${o.hora.padStart(5, '0')}`).getTime();
  if (!Number.isFinite(at)) return null;
  const type = EVENT_TYPES.some(t => t.id === o.tipo) ? o.tipo : lmType(o.titulo);
  const remind = [0, 15, 30, 60, 120, 1440].includes(Number(o.lembrete)) ? Number(o.lembrete) : 60;
  const ev = {
    id: uid(), type, title: String(o.titulo || typeOf(type).label).trim().slice(0, 120), at,
    place: String(o.local || '').trim().slice(0, 120), address: String(o.endereco || '').trim().slice(0, 200),
    notes: String(o.assunto || '').trim().slice(0, 400), remind,
  };
  data.events.push(ev);
  save();
  try { checkReminders(); } catch { /* ok */ }
  try { window.VerbumPush && window.VerbumPush.sync && window.VerbumPush.sync(); } catch { /* ok */ }
  return ev.id;
}

const lmWhen = at => { const d = new Date(at); const h = d.getMinutes() ? `${d.getHours()}h${lmPad(d.getMinutes())}` : `${d.getHours()}h`; const today = new Date(); const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5); return `${diff === 0 ? 'hoje' : diff === 1 ? 'amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} às ${h}`; };
function lumenEvCard(m) {
  const e = data.events.find(x => x.id === m.ev);
  if (!e) return `<div class="lm-ev off">Compromisso removido da agenda.</div>`;
  const head = (e.place && !norm(e.title).includes(norm(e.place)) ? `${e.title} - ${e.place}` : e.title).toLocaleUpperCase('pt-BR');
  return `<div class="lm-ev" style="--c:${typeOf(e.type).color}">
    <span class="lm-ev-ok">✓ Na sua agenda</span>
    <b>${esc(head)}</b><small>${esc(lmWhen(e.at))}${e.notes ? ` · ${esc(e.notes)}` : ''}</small>
    <div class="lm-ev-act"><button data-lm="ev-open">Ver na agenda</button><button data-lm="ev-undo" data-id="${e.id}">Desfazer</button></div>
  </div>`;
}

// Respostas locais (demonstração, sem internet ou sem limite de IA)
function lumenLocal(q) {
  const t = norm(q);
  let pe = lumenParseEvent(q);
  if (!pe && LUMEN.pending && /\d{1,2}\s*(h|:|horas?)|meio.dia/.test(t)) pe = lumenParseEvent(`${LUMEN.pending} ${q}`);
  LUMEN.pending = pe && pe.ask ? q : '';
  if (pe && pe.ask) return 'Claro! Para que horas eu marco? Ex.: “amanhã às 20h”.';
  if (pe) return { text: `Pronto! Marquei **${pe.titulo}**${pe.local ? ` no ${pe.local}` : ''} e vou te lembrar 1 hora antes.`, ev: pe };
  const now = new Date();
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const evs = data.events.slice().sort((a, b) => a.at - b.at);
  const list = arr => arr.map(e => `• **${fmtHour(e.at)}** ${e.title}${e.place ? ` — ${e.place}` : ''}`).join('\n');
  if (/agenda|compromisso|hoje|amanha|semana|reuni|culto|evento/.test(t)) {
    let from = day(now), to = from + 864e5, label = 'hoje';
    if (/amanha/.test(t)) { from += 864e5; to += 864e5; label = 'amanhã'; }
    if (/semana/.test(t)) { to = from + 7 * 864e5; label = 'nos próximos 7 dias'; }
    const found = evs.filter(e => e.at >= from && e.at < to);
    if (found.length) return `Sua agenda ${label}:\n${/semana/.test(t) ? found.map(e => `• **${new Date(e.at).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit' })} ${fmtHour(e.at)}** ${e.title}${e.place ? ` — ${e.place}` : ''}`).join('\n') : list(found)}`;
    const next = evs.find(e => e.at > Date.now());
    return `Não há nada marcado ${label}.${next ? ` O próximo compromisso é **${next.title}** em ${new Date(next.at).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })} às ${fmtHour(next.at)}.` : ''}`;
  }
  if (/esboc|sermao|mensagem que|pregac/.test(t)) {
    const ms = data.messages.slice().sort((a, b) => b.updated - a.updated);
    if (!ms.length) return 'Você ainda não tem esboços. Em **Esboços**, toque no lápis para começar uma página em branco ou escolha um modelo.';
    const m = ms[0];
    return `Você tem **${ms.length}** ${ms.length === 1 ? 'esboço' : 'esboços'}. O mais recente é **“${m.title || 'Sem título'}”**${m.verse ? ` (${m.verse})` : ''}, na etapa ${columnOf(statusOf(m)).label}.\n\n${docText(m).replace(/\s+/g, ' ').slice(0, 280)}…`;
  }
  if (/mensage|convers|chat|quem me|amig/.test(t)) {
    const un = (data.groups || []).filter(g => G.unread(g.code));
    if (un.length) return `Você tem mensagens não lidas em:\n${un.map(g => `• **${chatName(g, G.cache[g.code])}** (${G.unread(g.code)})`).join('\n')}`;
    return 'Nenhuma mensagem nova por enquanto. Suas conversas ficam em **Comunidade → Conversas**.';
  }
  if (/devocional|leitura|spurgeon/.test(t)) {
    const d = allDevos().find(x => devoDone(x.id).length && nextDay(x) !== null) || DEVOS[0];
    const n = nextDay(d);
    return n === null ? `Você concluiu **${d.title}**! 🎉` : `Seu próximo devocional é **${d.title}**, de ${d.author}: dia ${n + 1}, “${d.days[n].title}” (${d.days[n].ref}). Abra em **Comunidade → Devocionais**.`;
  }
  if (/versicul|palavra do dia/.test(t)) { const v = verseOfDay(); return v.text ? `O versículo do dia é **${v.ref}**:\n“${v.text}”` : 'O versículo do dia aparece no Início assim que a Bíblia termina de baixar.'; }
  if (/como|onde|ajuda|fazer|criar|ativar|instalar/.test(t)) {
    const topics = [
      [/grupo/, 'Para criar um grupo: **Comunidade → Conversas → ＋ → Novo grupo**, dê um nome e marque os amigos.'],
      [/amig/, 'Para adicionar um amigo: **Comunidade → Conversas → ＋** e envie seu link pelo WhatsApp, ou digite o e-mail da pessoa em “Pedir amizade”.'],
      [/notific/, 'Em **Avisos → Ativar notificações**. No iPhone, instale o Verbum pelo Safari (Compartilhar → Adicionar à Tela de Início) e abra pelo ícone.'],
      [/desenh/, 'No esboço, toque em **Desenhar** na barra de baixo. Use o dedo ou o Apple Pencil e toque em **Inserir**.'],
      [/versao|versoes|biblia/, 'Na Bíblia, toque na **sigla da versão** no topo para trocar, comparar ou baixar outras versões.'],
      [/anota/, 'Na Bíblia, toque no **lápis** do topo: a margem de anotações abre ao lado de cada versículo.'],
      [/agenda|compromisso/, 'Em **Agenda**, escolha o dia, o tipo, o local e o lembrete e toque em **Adicionar à agenda**.'],
      [/mural|post/, 'No **Mural**, escreva sua frase ou toque em 📷 para foto; ative “Frase na foto” para uma arte com a frase por cima.'],
    ];
    const hit = topics.find(([re]) => re.test(t));
    if (hit) return hit[1];
  }
  return 'Posso te ajudar com sua **agenda**, seus **esboços**, **conversas**, **devocionais**, o **versículo do dia** e com dúvidas de como usar o Verbum. Pergunte, por exemplo: “O que tenho hoje?” ou “Como crio um grupo?”.';
}

const lumenOnline = () => G.base() && G.base() !== 'demo:' && data.account && data.account.login;

async function lumenAsk(q) {
  q = (q || '').trim();
  if (!q || LUMEN.busy) return;
  data.lumen = data.lumen || [];
  data.lumen.push({ role: 'user', content: q, at: Date.now() });
  LUMEN.busy = true; LUMEN.err = ''; lumenRender();
  let answer = '';
  if (lumenOnline()) {
    try {
      const res = await fetch(`${G.base()}/ai/ask`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: data.account.uid, device: G.device(), context: lumenContext(), messages: data.lumen.slice(-10).map(m => ({ role: m.role, content: m.content })) }),
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.text) answer = out.text;
      else LUMEN.err = out.error || '';
    } catch { LUMEN.err = 'Sem conexão: respondi com o que está no aparelho.'; }
  } else {
    await new Promise(r => setTimeout(r, 700));
  }
  let evReq = null;
  if (answer) {
    const mb = answer.match(/\[\[AGENDA\]\]\s*(\{[\s\S]*?\})/);
    if (mb) { try { evReq = JSON.parse(mb[1]); } catch { evReq = null; } }
    answer = answer.replace(/\[\[AGENDA\]\][\s\S]*$/, '').trim();
    if (!answer && evReq) answer = 'Pronto! Marquei na sua agenda.';
  }
  if (!answer) { const loc = lumenLocal(q); if (typeof loc === 'string') answer = loc; else { answer = loc.text; evReq = loc.ev; } }
  const msg = { role: 'assistant', content: answer, at: Date.now() };
  if (evReq) { const id = lumenAddEvent(evReq); if (id) msg.ev = id; else msg.content += '\n\n(Não consegui entender a data e a hora. Pode repetir, por exemplo: “amanhã às 20h”?)'; }
  data.lumen.push(msg);
  data.lumen = data.lumen.slice(-40);
  save();
  LUMEN.busy = false;
  lumenRender();
}

// Microfone: grava, transcreve no servidor (Whisper) e pergunta
async function lumenMic() {
  if (LUMEN.recording) { LUMEN.rec && LUMEN.rec.stop(); return; }
  if (!lumenOnline()) { LUMEN.err = 'O áudio funciona no Verbum instalado, com sua conta. Aqui na demonstração, digite a pergunta.'; lumenRender(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    LUMEN.chunks = [];
    rec.ondataavailable = e => e.data.size && LUMEN.chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      LUMEN.recording = false; LUMEN.busy = true; LUMEN.err = ''; lumenRender();
      try {
        const blob = new Blob(LUMEN.chunks, { type: rec.mimeType || 'audio/webm' });
        const res = await fetch(`${G.base()}/ai/listen?uid=${data.account.uid}&device=${encodeURIComponent(G.device())}`, { method: 'POST', body: blob });
        const out = await res.json().catch(() => ({}));
        LUMEN.busy = false;
        if (out.text) lumenAsk(out.text);
        else { LUMEN.err = out.error || 'Não entendi o áudio. Tente de novo.'; lumenRender(); }
      } catch { LUMEN.busy = false; LUMEN.err = 'Sem conexão para ouvir o áudio.'; lumenRender(); }
    };
    rec.start();
    LUMEN.rec = rec; LUMEN.recording = true; LUMEN.err = ''; lumenRender();
    setTimeout(() => { if (LUMEN.recording && LUMEN.rec === rec) rec.stop(); }, 60000);
  } catch { LUMEN.err = 'Não consegui acessar o microfone. Libere o microfone para o Verbum nos ajustes do celular.'; lumenRender(); }
}

function lumenSpeak(i) {
  const m = (data.lumen || [])[i];
  if (!m || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(m.content.replace(/\*\*/g, '').replace(/[•#]/g, ''));
  u.lang = 'pt-BR';
  const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.startsWith('pt'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

// Formatação simples: **negrito**, listas e quebras de linha
const lumenMd = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^[-•]\s?/gm, '• ').replace(/\n/g, '<br>');

const lumenBox = document.createElement('div');
lumenBox.className = 'lm-bg';
lumenBox.hidden = true;
document.body.appendChild(lumenBox);

const LUMEN_SUGGEST = ['O que tenho hoje na agenda?', 'Marque reunião pastoral amanhã às 20h no Mevam, assunto Cristo', 'Resuma meu esboço mais recente', 'Tenho mensagens não lidas?', 'Qual meu próximo devocional?', 'Como crio um grupo?', 'Explique Romanos 8:28'];

function lumenRender() {
  if (!LUMEN.open) { lumenBox.hidden = true; lumenBox.innerHTML = ''; document.body.classList.remove('lm-on'); return; }
  const msgs = data.lumen || [];
  const p = profile();
  const focused = document.activeElement && document.activeElement.id === 'lm-input';
  const draft = (document.getElementById('lm-input') || {}).value || '';
  lumenBox.hidden = false;
  document.body.classList.add('lm-on');
  lumenBox.innerHTML = `
    <section class="lm" role="dialog" aria-label="Lumen, assistente do Verbum">
      <header class="lm-head">
        <span class="lm-orb ${LUMEN.busy || LUMEN.recording ? 'live' : ''}"></span>
        <div style="flex:1"><b>Lumen</b><small>${LUMEN.recording ? 'Ouvindo… toque no microfone para enviar' : LUMEN.busy ? 'Pensando…' : lumenOnline() ? 'Seu assistente no Verbum' : 'Demonstração · respostas com os dados do aparelho'}</small></div>
        ${msgs.length ? '<button class="lm-x" data-lm="clear" title="Nova conversa">↺</button>' : ''}
        <button class="lm-x" data-lm="close" aria-label="Fechar">✕</button>
      </header>
      <div class="lm-body" id="lm-body">
        ${msgs.length ? msgs.map((m, i) => m.role === 'user'
          ? `<div class="lm-q">${esc(m.content)}</div>`
          : `<div class="lm-a"><span class="lm-orb sm"></span><div><div class="lm-text">${lumenMd(m.content)}</div>${m.ev ? lumenEvCard(m) : ''}
              <button class="lm-speak" data-lm="speak" data-i="${i}">🔊 Ouvir</button></div></div>`).join('')
          : `<div class="lm-hello">
              <span class="lm-orb big"></span>
              <h2>Olá${p.name ? `, ${esc(p.name.split(' ')[0])}` : ''}! Eu sou o Lumen.</h2>
              <p>Pergunte sobre sua agenda, seus esboços, conversas, devocionais, a Bíblia ou como usar o Verbum. Você também pode falar comigo pelo microfone.</p>
              <div class="lm-sug">${LUMEN_SUGGEST.map(s => `<button data-lm="ask" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>
            </div>`}
        ${LUMEN.busy ? '<div class="lm-a"><span class="lm-orb sm live"></span><div class="lm-dots"><i></i><i></i><i></i></div></div>' : ''}
        ${LUMEN.err ? `<p class="lm-err">${esc(LUMEN.err)}</p>` : ''}
      </div>
      <form class="lm-input" id="lm-form">
        <button type="button" class="lm-mic ${LUMEN.recording ? 'rec' : ''}" data-lm="mic" aria-label="${LUMEN.recording ? 'Parar e enviar áudio' : 'Falar com o Lumen'}">
          <svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
        <input id="lm-input" placeholder="Pergunte ao Lumen" autocomplete="off" value="${esc(draft)}" enterkeyhint="send">
        <button type="submit" class="lm-send" aria-label="Enviar" ${LUMEN.busy ? 'disabled' : ''}>➤</button>
      </form>
    </section>`;
  const body = document.getElementById('lm-body');
  if (body) body.scrollTop = body.scrollHeight;
  if (focused) document.getElementById('lm-input').focus();
}

lumenBox.addEventListener('click', e => {
  if (e.target === lumenBox) { LUMEN.open = false; lumenRender(); return; }
  const b = e.target.closest('[data-lm]');
  if (!b) return;
  const a = b.dataset.lm;
  if (a === 'close') { LUMEN.open = false; if ('speechSynthesis' in window) speechSynthesis.cancel(); lumenRender(); }
  else if (a === 'clear') { data.lumen = []; save(); LUMEN.err = ''; lumenRender(); }
  else if (a === 'ask') lumenAsk(b.dataset.q);
  else if (a === 'mic') lumenMic();
  else if (a === 'speak') lumenSpeak(+b.dataset.i);
  else if (a === 'ev-undo') { data.events = data.events.filter(x => x.id !== b.dataset.id); save(); try { window.VerbumPush && window.VerbumPush.sync && window.VerbumPush.sync(); } catch { /* ok */ } lumenRender(); if (state.tab === 'agenda') render(); }
  else if (a === 'ev-open') { LUMEN.open = false; lumenRender(); state.tab = 'agenda'; state.note = null; render(); window.scrollTo(0, 0); }
});
lumenBox.addEventListener('submit', e => {
  e.preventDefault();
  const i = document.getElementById('lm-input');
  const q = i.value;
  i.value = '';
  lumenAsk(q);
});

function openLumen() { LUMEN.open = true; lumenRender(); setTimeout(() => { const i = document.getElementById('lm-input'); if (i && window.innerWidth > 700) i.focus(); }, 50); }
actions['lumen-open'] = () => openLumen();

// Botão do Lumen no topo e cartão no Início
function lumenTop() {
  const box = document.querySelector('.top-actions');
  if (!box || document.getElementById('lm-top')) return;
  const b = document.createElement('button');
  b.id = 'lm-top';
  b.className = 'lm-topbtn';
  b.setAttribute('aria-label', 'Abrir o Lumen');
  b.innerHTML = '<span class="lm-orb sm"></span><span>Lumen</span>';
  b.addEventListener('click', openLumen);
  box.prepend(b);
}
const _homeLumen = homeView;
homeView = function () {
  const html = _homeLumen();
  const card = `
    <button class="lm-card" data-action="lumen-open">
      <span class="lm-orb"></span>
      <span style="flex:1;text-align:left"><b>Pergunte ao Lumen</b><small>“O que tenho hoje?” · “Marque uma reunião amanhã às 20h” · fale pelo microfone</small></span>
      <span class="lm-chev">›</span>
    </button>`;
  return html.replace('<article class="pv-vod">', `${card}<article class="pv-vod">`);
};
const _renderLumen = render;
render = function () { _renderLumen(); lumenTop(); };
render();
