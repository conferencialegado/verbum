// Verbum · servidor de notificações
// Cada aparelho tem um Durable Object com a inscrição de push, a lista de lembretes
// e um alarme marcado para o próximo lembrete.
import { DurableObject } from 'cloudflare:workers';
import { sendPush } from './webpush.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const DEVICE_RE = /^[A-Za-z0-9_-]{20,64}$/;
const MAX_ITEMS = 300;
const LATE_LIMIT = 6 * 3600e3;   // não envia lembretes atrasados mais de 6 h
const SKIP_PAST = 10 * 60e3;     // ao sincronizar, ignora lembretes que passaram há mais de 10 min

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...CORS } });

const str = (v, max) => String(v ?? '').slice(0, max);

function cleanSub(s, env) {
  if (!s || typeof s.endpoint !== 'string') return null;
  const okScheme = s.endpoint.startsWith('https://') || (env.DEV_ALLOW_HTTP === '1' && s.endpoint.startsWith('http://'));
  if (!okScheme) return null;
  if (!s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return null;
  return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
}

function cleanItems(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_ITEMS)
    .map(i => ({
      id: str(i.id, 80),
      fireAt: Number(i.fireAt),
      title: str(i.title, 120),
      body: str(i.body, 300),
      url: str(i.url, 300),
      tag: str(i.tag || i.id, 80),
    }))
    .filter(i => i.id && Number.isFinite(i.fireAt) && i.title);
}

export class Device extends DurableObject {
  async subs() {
    const store = this.ctx.storage;
    let list = await store.get('subs');
    if (!list) { const one = await store.get('sub'); list = one ? [one] : []; }
    return list;
  }

  // Envia para todos os aparelhos da conta; remove os que não existem mais
  async sendAll(msg) {
    const list = await this.subs();
    let best = 0;
    const keep = [];
    for (const sub of list) {
      const status = await sendPush(sub, msg, this.env);
      if (status !== 404 && status !== 410) keep.push(sub);
      if (status >= 200 && status < 300) best = status; else if (!best) best = status;
    }
    if (keep.length !== list.length) await this.ctx.storage.put('subs', keep);
    return best;
  }

  async fetch(req) {
    const { action, payload } = await req.json();
    const store = this.ctx.storage;

    if (action === 'subscribe') {
      const sub = cleanSub(payload.sub, this.env);
      if (!sub) return json({ error: 'inscrição inválida' }, 400);
      const list = (await this.subs()).filter(x => x.endpoint !== sub.endpoint);
      list.push(sub);
      await store.put('subs', list.slice(-6));
      await store.delete('sub');
      if (payload.items) await this.saveItems(cleanItems(payload.items));
      await this.reschedule();
      return json({ ok: true });
    }

    if (action === 'sync') {
      await this.saveItems(cleanItems(payload.items));
      await this.reschedule();
      const items = (await store.get('items')) || [];
      return json({ ok: true, scheduled: items.length, hasSub: (await this.subs()).length > 0 });
    }

    if (action === 'notify') {
      if (!(await this.subs()).length) return json({ ok: false, status: 0 });
      const status = await this.sendAll({
        title: str(payload.title, 120), body: str(payload.body, 300),
        url: str(payload.url, 300) || './index.html#comunidade', tag: str(payload.tag, 80) || undefined,
      });
      return json({ ok: status >= 200 && status < 300, status });
    }

    if (action === 'test') {
      if (!(await this.subs()).length) return json({ error: 'aparelho sem notificações ativas' }, 404);
      const status = await this.sendAll({
        title: str(payload.title, 120) || 'Verbum',
        body: str(payload.body, 300) || 'Notificações ativadas. Você vai receber os lembretes da sua agenda.',
        url: str(payload.url, 300) || './index.html#avisos',
        tag: 'verbum-teste',
      });
      await store.put('last', { at: Date.now(), status, title: 'Teste' });
      return json({ ok: status >= 200 && status < 300, status }, status >= 200 && status < 300 ? 200 : 502);
    }

    if (action === 'status') {
      const items = (await store.get('items')) || [];
      const sent = (await store.get('sent')) || {};
      const pending = items.filter(i => sent[i.id] !== i.fireAt).sort((a, b) => a.fireAt - b.fireAt);
      return json({
        ok: true,
        hasSub: (await this.subs()).length > 0,
        devices: (await this.subs()).length,
        pending: pending.length,
        next: pending[0] ? { at: pending[0].fireAt, title: pending[0].title } : null,
        alarm: await store.getAlarm(),
        last: (await store.get('last')) || null,
      });
    }

    if (action === 'unsubscribe') {
      if (payload.endpoint) {
        const list = (await this.subs()).filter(x => x.endpoint !== payload.endpoint);
        if (list.length) { await store.put('subs', list); await store.delete('sub'); return json({ ok: true, left: list.length }); }
      }
      await store.deleteAll();
      await store.deleteAlarm();
      return json({ ok: true });
    }

    return json({ error: 'ação desconhecida' }, 400);
  }

  async saveItems(items) {
    const store = this.ctx.storage;
    const oldSent = (await store.get('sent')) || {};
    const sent = {};
    const now = Date.now();
    for (const i of items) {
      // Mantém "já enviado" se o horário não mudou; lembretes que já passaram não são enviados
      if (oldSent[i.id] === i.fireAt || i.fireAt < now - SKIP_PAST) sent[i.id] = i.fireAt;
    }
    await store.put({ items, sent });
  }

  async reschedule() {
    const store = this.ctx.storage;
    const items = (await store.get('items')) || [];
    const sent = (await store.get('sent')) || {};
    const next = items
      .filter(i => sent[i.id] !== i.fireAt)
      .reduce((min, i) => Math.min(min, i.fireAt), Infinity);
    if (Number.isFinite(next) && (await this.subs()).length) {
      await store.setAlarm(Math.max(next, Date.now() + 1000));
    } else {
      await store.deleteAlarm();
    }
  }

  async alarm() {
    const store = this.ctx.storage;
    const items = (await store.get('items')) || [];
    const sent = (await store.get('sent')) || {};
    const now = Date.now();
    if ((await this.subs()).length) {
      for (const i of items) {
        if (sent[i.id] === i.fireAt || i.fireAt > now + 5e3) continue;
        sent[i.id] = i.fireAt;
        if (i.fireAt < now - LATE_LIMIT) continue;
        const status = await this.sendAll({ title: i.title, body: i.body, url: i.url, tag: i.tag });
        await store.put('last', { at: Date.now(), status, title: i.title });
        if (!(await this.subs()).length) break;
      }
      await store.put('sent', sent);
    }
    await this.reschedule();
  }
}

// ---------- Grupos ----------
const CODE_RE = /^[a-z0-9]{10}$/;
const MAX_MSGS = 500;

const pubInfo = (info, device) => info && ({ ...info, owner: undefined, isOwner: info.owner === device });

export class Group extends DurableObject {
  async fetch(req) {
    if (req.headers.get('Upgrade') === 'websocket') {
      const device = new URL(req.url).searchParams.get('device') || '';
      const members = (await this.ctx.storage.get('members')) || {};
      if (!members[device]) return new Response('forbidden', { status: 403 });
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1], [device]);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    const { action, payload } = await req.json();
    const st = this.ctx.storage;
    const device = payload.device;
    const me = { name: str(payload.name, 40) || 'Sem nome', color: str(payload.color, 16) || '#3b82f6', photo: str(payload.photo, 80), uid: str(payload.uid, 10) };
    let info = await st.get('info');

    if (action === 'create') {
      if (info) return json({ error: 'grupo já existe' }, 409);
      info = { name: str(payload.groupName, 60) || 'Grupo', created: Date.now(), owner: device, reading: null };
      if (payload.kind === 'church') Object.assign(info, { kind: 'church', city: str(payload.city, 60), about: str(payload.about, 300), events: [] });
      await st.put({ info, members: { [device]: { ...me, joined: Date.now() } }, msgs: [], progress: {} });
      return json({ ok: true, info: pubInfo(info, device) });
    }
    if (action === 'internal-create') {
      if (!info) {
        info = { name: str(payload.groupName, 60) || 'Conversa', kind: payload.kind === 'dm' ? 'dm' : 'group', created: Date.now(), owner: device, reading: null };
        await st.put({ info, members: payload.members || {}, msgs: [], progress: {} });
      }
      return json({ ok: true, info: pubInfo(info, device) });
    }
    if (!info) return json({ error: 'grupo não encontrado' }, 404);
    const members = (await st.get('members')) || {};
    if (action === 'i-lock') { info.locked = payload.lock ? payload.by : null; await st.put('info', info); return json({ ok: true }); }
    if (action === 'internal-add') {
      const added = [];
      for (const [d, m] of Object.entries(payload.members || {})) {
        if (!members[d]) { members[d] = { ...m, joined: Date.now() }; added.push(m.name); }
      }
      await st.put('members', members);
      if (added.length) await this.addMsg({ kind: 'system', text: `${str(payload.by, 40)} adicionou ${added.join(', ')}`, device: payload.byDevice }, members, true, info);
      return json({ ok: true, info: pubInfo(info, device) });
    }

    if (action === 'join') {
      if (info.kind === 'dm' && !members[device]) return json({ error: 'conversa privada' }, 403);
      const isNew = !members[device];
      members[device] = { ...(members[device] || { joined: Date.now() }), ...me };
      await st.put('members', members);
      if (isNew) await this.addMsg({ kind: 'system', text: `${me.name} entrou no grupo`, device }, members, false);
      return json({ ok: true });
    }
    if (!members[device]) return json({ error: 'você não está neste grupo' }, 403);
    if (members[device].name !== me.name || members[device].color !== me.color || members[device].photo !== me.photo || (me.uid && members[device].uid !== me.uid)) {
      members[device] = { ...members[device], ...me };
      await st.put('members', members);
    }

    if (action === 'info') {
      const msgs = (await st.get('msgs')) || [];
      const since = Number(payload.since) || 0;
      return json({
        ok: true, info: pubInfo(info, device),
        members: Object.entries(members).map(([d, m]) => ({ id: d.slice(0, 8), name: m.name, color: m.color, photo: m.photo || '', uid: m.uid || '', me: d === device })),
        progress: (await st.get('progress')) || {},
        msgs: msgs.filter(m => m.at > since).map(m => ({ ...m, mine: m.device === device, device: undefined })),
      });
    }
    const isOwner = info.owner === device;
    if (action === 'church-edit' || action === 'event-add' || action === 'event-del' || action === 'aviso') {
      if (info.kind !== 'church' || !isOwner) return json({ error: 'Só o pastor responsável pela igreja pode fazer isso.' }, 403);
      if (action === 'church-edit') { info.name = str(payload.groupName, 60) || info.name; info.city = str(payload.city, 60); info.about = str(payload.about, 300); }
      if (action === 'event-add') {
        const at = Number(payload.at);
        if (!Number.isFinite(at)) return json({ error: 'data inválida' }, 400);
        const ev = { id: randStr(8), title: str(payload.title, 80) || 'Evento', at, place: str(payload.place, 80), notes: str(payload.notes, 200) };
        info.events = [...(info.events || []).filter(e => e.at > Date.now() - 864e5), ev].sort((a, b) => a.at - b.at).slice(-60);
        await st.put('info', info);
        await this.addMsg({ kind: 'aviso', text: `📅 Novo na agenda da igreja: ${ev.title} · ${new Date(at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${ev.place ? ` · ${ev.place}` : ''}`, device, name: me.name, color: me.color }, members, true, info);
        return json({ ok: true, info: pubInfo(info, device) });
      }
      if (action === 'event-del') info.events = (info.events || []).filter(e => e.id !== payload.id);
      if (action === 'aviso') {
        const text = str(payload.text, 1500).trim();
        if (!text) return json({ error: 'aviso vazio' }, 400);
        await this.addMsg({ kind: 'aviso', text, device, name: me.name, color: me.color }, members, true, info);
      }
      await st.put('info', info);
      return json({ ok: true, info: pubInfo(info, device) });
    }
    if (info.locked && action === 'post') return json({ error: 'Esta conversa está bloqueada.' }, 403);
    if (action === 'post') {
      if (info.kind === 'church' && !isOwner && payload.kind === 'post') return json({ error: 'Só o pastor publica no mural da igreja.' }, 403);
      const kind = payload.kind === 'post' ? 'post' : 'chat';
      const text = str(payload.text, kind === 'post' ? 2000 : 1000).trim();
      if (!text) return json({ error: 'mensagem vazia' }, 400);
      await this.addMsg({ kind, text, device, name: me.name, color: me.color, ref: str(payload.ref, 120) }, members, true, info);
      return json({ ok: true });
    }
    if (action === 'reading') {
      info.reading = payload.series ? {
        series: str(payload.series, 60), title: str(payload.title, 80), author: str(payload.author, 60),
        day: Number(payload.day) || 0, by: me.name, at: Date.now(),
        content: payload.content ? str(payload.content, 60000) : undefined,
      } : null;
      await st.put('info', info);
      if (info.reading) {
        await this.addMsg({ kind: 'system', text: `${me.name} começou a leitura em grupo: ${info.reading.title}`, device }, members, true, info);
        const code = str(payload.code, 10);
        this.ctx.waitUntil(Promise.all(Object.entries(members).filter(([d, m]) => d !== device && m.uid).map(([, m]) =>
          this.env.USER.get(this.env.USER.idFromName(m.uid)).fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'i-inbox', payload: {
            type: 'devo', text: `${me.name} convidou você para ler “${info.reading.title}” no grupo ${info.name}`, from: { name: me.name, color: me.color, photo: me.photo }, code, series: info.reading.series, day: info.reading.day,
          } }) }).catch(() => {}))));
      }
      return json({ ok: true, info: pubInfo(info, device) });
    }
    if (action === 'done') {
      const progress = (await st.get('progress')) || {};
      const key = `${str(payload.series, 60)}:${Number(payload.day) || 0}`;
      progress[key] = Array.from(new Set([...(progress[key] || []), device.slice(0, 8)]));
      await st.put('progress', progress);
      return json({ ok: true, progress });
    }
    if (action === 'leave') {
      delete members[device];
      await st.put('members', members);
      await this.addMsg({ kind: 'system', text: `${me.name} saiu do grupo`, device }, members, false);
      return json({ ok: true });
    }
    return json({ error: 'ação desconhecida' }, 400);
  }

  async addMsg(m, members, notify, info) {
    const st = this.ctx.storage;
    const msgs = (await st.get('msgs')) || [];
    const msg = { id: crypto.randomUUID().slice(0, 12), at: Date.now(), ...m };
    msgs.push(msg);
    await st.put('msgs', msgs.slice(-MAX_MSGS));
    for (const ws of this.ctx.getWebSockets()) {
      const [dev] = this.ctx.getTags(ws);
      try { ws.send(JSON.stringify({ type: 'msg', msg: { ...msg, mine: dev === msg.device, device: undefined } })); } catch { /* conexão fechada */ }
    }
    if (!notify) return;
    info = info || (await st.get('info'));
    const title = msg.kind === 'aviso' ? `⛪ ${info.name}` : info.kind === 'dm' ? (msg.name || 'Verbum') : msg.kind === 'post' ? `${msg.name || 'Alguém'} publicou no mural · ${info.name}` : msg.kind === 'system' ? info.name : `${msg.name} · ${info.name}`;
    const body = msg.text.replace(/\[\[LER:\w+\]\]\s*/, "").slice(0, 140);
    const others = Object.keys(members).filter(d => d !== m.device);
    this.ctx.waitUntil(Promise.all(others.map(d =>
      this.env.DEVICE.get(this.env.DEVICE.idFromName(d))
        .fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'notify', payload: { title, body, tag: `chat-${this.ctx.id.toString().slice(0, 16)}` } }) })
        .catch(() => {}))));
  }

  async webSocketMessage(ws, message) {
    if (message === 'ping') ws.send('pong');
  }
  async webSocketClose(ws, code) {
    try { ws.close(code, 'bye'); } catch { /* já fechado */ }
  }
}

// ---------- Usuários: perfil, amigos, conversas e timeline ----------
const UID_RE = /^[a-z0-9]{10}$/;
const IMG_RE = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/;

async function pairCode(a, b) {
  const [x, y] = [a, b].sort();
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`dm:${x}:${y}`)));
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(h.slice(0, 10), v => abc[v % abc.length]).join('');
}

export class User extends DurableObject {
  async fetch(req) {
    const { action, payload } = await req.json();
    const st = this.ctx.storage;
    const owner = await st.get('owner');
    const profile = (await st.get('profile')) || null;

    // ---- chamadas internas (entre servidores)
    if (action === 'i-whois') return json({ owner, profile, banned: !!(await st.get('banned')) });
    if (action === 'i-blocked') return json({ blocked: (await st.get('blocked')) || {} });
    if (action === 'i-ban') { await st.put('banned', !!payload.ban); return json({ ok: true }); }
    if (action === 'i-delpost') {
      const posts = ((await st.get('posts')) || []).filter(x => x.id !== payload.post);
      await st.put('posts', posts);
      return json({ ok: true });
    }
    if (action === 'i-hasreq') return json({ has: !!((await st.get('requests')) || {})[payload.from] });
    if (action === 'i-acct') {
      const o = {};
      for (const f of ['email', 'username', 'phone', 'city', 'state', 'church', 'role', 'address']) o[f] = (await st.get(f)) || '';
      return json(o);
    }
    if (action === 'i-aicount') {
      const day = new Date().toISOString().slice(0, 10);
      const k = `ai:${day}`;
      const n = ((await st.get(k)) || 0) + 1;
      await st.put(k, n);
      return json({ n });
    }
    if (action === 'i-inbox') {
      const inbox = (await st.get('inbox')) || [];
      inbox.push({ id: crypto.randomUUID().slice(0, 10), at: Date.now(), read: false, ...payload });
      await st.put('inbox', inbox.slice(-150));
      return json({ ok: true });
    }
    if (action === 'i-request') {
      const reqs = (await st.get('requests')) || {};
      const friends = (await st.get('friends')) || {};
      if (friends[payload.from.uid]) return json({ ok: true, already: true });
      reqs[payload.from.uid] = { ...payload.from, at: Date.now() };
      await st.put('requests', reqs);
      return json({ ok: true });
    }
    if (action === 'i-unrequest') {
      const reqs = (await st.get('requests')) || {};
      delete reqs[payload.uid];
      await st.put('requests', reqs);
      return json({ ok: true });
    }
    if (action === 'i-posts') return json({ profile, posts: ((await st.get('posts')) || []).slice(-60) });
    if (action === 'i-like') {
      const posts = (await st.get('posts')) || [];
      const p = posts.find(x => x.id === payload.post);
      if (!p) return json({ error: 'post não encontrado' }, 404);
      p.likes = p.likes || [];
      const i = p.likes.indexOf(payload.liker);
      if (i === -1) p.likes.push(payload.liker); else p.likes.splice(i, 1);
      await st.put('posts', posts);
      return json({ ok: true, likes: p.likes.length, liked: i === -1 });
    }
    if (action === 'i-friend') {
      const friends = (await st.get('friends')) || {};
      friends[payload.friend.uid] = { ...payload.friend, since: Date.now() };
      const chats = (await st.get('chats')) || {};
      chats[payload.code] = { kind: 'dm', uid: payload.friend.uid };
      await st.put({ friends, chats });
      return json({ ok: true });
    }
    if (action === 'i-addchat') {
      const chats = (await st.get('chats')) || {};
      chats[payload.code] = { kind: payload.kind || 'group' };
      await st.put('chats', chats);
      return json({ ok: true });
    }
    if (action === 'img') {
      const data = await st.get(`img:${payload.img}`);
      if (!data) return new Response('não encontrado', { status: 404, headers: CORS });
      const [, mime, b64] = data.match(/^data:(image\/\w+);base64,(.+)$/);
      const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      return new Response(bin, { headers: { 'Content-Type': mime, 'Cache-Control': 'public, max-age=31536000, immutable', ...CORS } });
    }
    if (action === 'profile') return json({ ok: true, profile });
    if (action === 'i-wipe') { await st.deleteAll(); return json({ ok: true }); }
    if (action === 'i-friends') {
      const fr = (await st.get('friends')) || {};
      return json({ friends: Object.fromEntries(Object.entries(fr).map(([k, v]) => [k, { name: v.name, color: v.color, photo: v.photo || '' }])), discover: (await st.get('discover')) !== false, profile });
    }
    if (action === 'i-findcount') {
      const hits = ((await st.get('findHits')) || []).filter(t => t > Date.now() - 3600e3);
      hits.push(Date.now());
      await st.put('findHits', hits);
      return json({ n: hits.length });
    }

    // ---- chamadas do dono da conta
    if (action === 'register') {
      if (owner && owner !== payload.device) return json({ error: 'conta já existe' }, 409);
      const p = { name: str(payload.name, 40) || 'Sem nome', color: str(payload.color, 16) || '#3b82f6', bio: str(payload.bio, 160), photo: profile ? profile.photo || '' : '' };
      await st.put({ owner: payload.device, profile: p });
      return json({ ok: true, profile: p });
    }
    if (!owner || owner !== payload.device) return json({ error: 'sem permissão' }, 403);

    if (action === 'block' || action === 'unblock') {
      const b = (await st.get('blocked')) || {};
      if (action === 'block') b[payload.to] = Date.now(); else delete b[payload.to];
      await st.put('blocked', b);
      return json({ ok: true, blocked: b });
    }
    if (action === 'acct-set') {
      for (const f of ['email', 'username', 'phone', 'city', 'state', 'church', 'role', 'address']) if (payload[f] !== undefined) await st.put(f, payload[f]);
      return json({ ok: true });
    }
    if (action === 'me') {
      return json({ ok: true, profile, account: Object.fromEntries(await Promise.all(['email', 'username', 'phone', 'city', 'state', 'church', 'role', 'address'].map(async f => [f, (await st.get(f)) || '']))), friends: (await st.get('friends')) || {}, chats: (await st.get('chats')) || {}, requests: (await st.get('requests')) || {}, inbox: ((await st.get('inbox')) || []).slice(-60).reverse() });
    }
    // Cofre: cópia na nuvem da agenda, esboços, anotações e progresso (em partes de 500 KB)
    if (action === 'vault-meta') return json({ ok: true, at: ((await st.get('vaultMeta')) || {}).at || 0 });
    if (action === 'vault-get') {
      const meta = await st.get('vaultMeta');
      if (!meta) return json({ ok: true, at: 0, data: null });
      const keys = Array.from({ length: meta.n }, (_, i) => `vault:${i}`);
      const parts = await st.get(keys);
      return json({ ok: true, at: meta.at, data: keys.map(k => parts.get(k) || '').join('') });
    }
    if (action === 'vault-put') {
      const text = typeof payload.data === 'string' ? payload.data : '';
      if (!text || text.length > 6e6) return json({ error: 'Backup grande demais (limite de 6 MB). Apague desenhos antigos dos esboços.' }, 413);
      const old = (await st.get('vaultMeta')) || { n: 0 };
      const size = 500000;
      const n = Math.ceil(text.length / size);
      const put = { vaultMeta: { at: Date.now(), n, size: text.length } };
      for (let i = 0; i < n; i++) put[`vault:${i}`] = text.slice(i * size, (i + 1) * size);
      await st.put(put);
      for (let i = n; i < old.n; i++) await st.delete(`vault:${i}`);
      return json({ ok: true, at: put.vaultMeta.at });
    }
    if (action === 'phone') {
      const discover = payload.discover !== false;
      await st.put('discover', discover);
      return json({ ok: true, old: (await st.get('phone')) || '', discover });
    }
    if (action === 'phone-set') { await st.put('phone', payload.phone || ''); return json({ ok: true }); }
    if (action === 'inbox-read') {
      const inbox = ((await st.get('inbox')) || []).map(n => ({ ...n, read: true }));
      await st.put('inbox', inbox);
      return json({ ok: true });
    }
    if (action === 'photo') {
      const img = typeof payload.img === 'string' && IMG_RE.test(payload.img) && payload.img.length < 400000 ? payload.img : null;
      const old = profile && profile.photo ? profile.photo.split('/').pop() : null;
      if (old) await st.delete(`img:${old}`);
      const p = { ...(profile || {}) };
      if (img) {
        const key = `av-${crypto.randomUUID().slice(0, 8)}`;
        await st.put(`img:${key}`, img);
        p.photo = `/u/img/${payload.uid}/${key}`;
      } else p.photo = '';
      await st.put('profile', p);
      return json({ ok: true, profile: p });
    }
    if (action === 'addchat') {
      const chats = (await st.get('chats')) || {};
      chats[str(payload.code, 10)] = { kind: 'group' };
      await st.put('chats', chats);
      return json({ ok: true });
    }
    if (action === 'delchat') {
      const chats = (await st.get('chats')) || {};
      delete chats[payload.code];
      await st.put('chats', chats);
      return json({ ok: true });
    }
    if (action === 'post') {
      const text = str(payload.text, 600).trim();
      const img = typeof payload.img === 'string' && IMG_RE.test(payload.img) && payload.img.length < 1500000 ? payload.img : null;
      if (!text && !img) return json({ error: 'post vazio' }, 400);
      const posts = (await st.get('posts')) || [];
      const post = { id: crypto.randomUUID().slice(0, 12), at: Date.now(), text, likes: [] };
      if (img) { post.img = post.id; await st.put(`img:${post.id}`, img); }
      posts.push(post);
      const old = posts.length > 300 ? posts.splice(0, posts.length - 300) : [];
      await st.put('posts', posts);
      for (const o of old) if (o.img) await st.delete(`img:${o.img}`);
      return json({ ok: true, post });
    }
    if (action === 'delpost') {
      const posts = ((await st.get('posts')) || []).filter(p => p.id !== payload.post);
      await st.put('posts', posts);
      await st.delete(`img:${payload.post}`);
      return json({ ok: true });
    }
    return json({ error: 'ação desconhecida' }, 400);
  }
}

const userStub = (env, uid) => env.USER.get(env.USER.idFromName(uid));
const callDO = async (stub, action, payload) => {
  const r = await stub.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action, payload }) });
  return r.json();
};

// ---------- Login com e-mail e senha ----------
const LOGIN_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
async function hashPass(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
const randStr = (n, abc = 'abcdefghijkmnpqrstuvwxyz23456789') => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => abc[b % abc.length]).join('');

export class Auth extends DurableObject {
  async fetch(req) {
    const { action, payload } = await req.json();
    const st = this.ctx.storage;
    const acc = await st.get('acc');
    if (action === 'lookup') return json({ uid: acc ? acc.uid : null });
    if (action === 'ban-set') { if (acc) { acc.banned = !!payload.ban; await st.put('acc', acc); } return json({ ok: true }); }
    if (action === 'rtok-set') {
      if (!acc) return json({ ok: false });
      acc.rtok = await hashPass(payload.token, acc.salt); acc.rexp = Date.now() + 45 * 60e3;
      await st.put('acc', acc);
      return json({ ok: true });
    }
    if (action === 'rtok-use') {
      if (!acc || !acc.rtok || Date.now() > (acc.rexp || 0)) return json({ error: 'Este link expirou. Peça um novo em “Esqueci minha senha”.' }, 401);
      if ((await hashPass(String(payload.token || ''), acc.salt)) !== acc.rtok) return json({ error: 'Link inválido. Peça um novo em “Esqueci minha senha”.' }, 401);
      acc.salt = randStr(16); acc.hash = await hashPass(payload.password, acc.salt); delete acc.rtok; delete acc.rexp;
      await st.put('acc', acc); await st.delete('fails');
      return json({ ok: true, uid: acc.uid, key: acc.key });
    }
    if (action === 'cm-get') return json({ text: (await st.get('cm')) || '' });
    if (action === 'cm-set') { await st.put('cm', String(payload.text || '').slice(0, 6000)); return json({ ok: true }); }
    if (action === 'idx-get') return json((await st.get('idx')) || {});
    if (action === 'idx-set') {
      const cur = await st.get('idx');
      if (cur && cur.uid && cur.uid !== payload.uid) return json({ error: 'em uso' }, 409);
      await st.put('idx', { uid: payload.uid, login: payload.login || '' });
      return json({ ok: true });
    }
    if (action === 'idx-del') { const cur = await st.get('idx'); if (cur && cur.uid === payload.uid) await st.delete('idx'); return json({ ok: true }); }
    // Cadastro geral (para o responsável pelo Verbum)
    if (action === 'reg-put') {
      const k = `acc:${payload.uid}`;
      const cur = (await st.get(k)) || { created: Date.now() };
      const rec = { ...cur };
      for (const f of ['email', 'username', 'name', 'phone', 'discover', 'city', 'state', 'church', 'role', 'address']) if (payload[f] !== undefined) rec[f] = payload[f];
      rec.uid = payload.uid; rec.seen = Date.now();
      if (payload.created) rec.created = Math.min(rec.created, payload.created);
      await st.put(k, rec);
      return json({ ok: true });
    }
    if (action === 'admins-get') return json({ admins: (await st.get('admins')) || [] });
    if (action === 'admin-add') { const a = new Set((await st.get('admins')) || []); a.add(payload.uid); await st.put('admins', [...a].slice(0, 10)); return json({ ok: true }); }
    if (action === 'rep-add') {
      const id = `rep:${Date.now()}:${randStr(4)}`;
      await st.put(id, { ...payload.rep, id, at: Date.now(), status: 'aberta' });
      return json({ ok: true });
    }
    if (action === 'rep-list') {
      const all = [...(await st.list({ prefix: 'rep:', reverse: true, limit: 300 })).values()];
      return json({ reports: all });
    }
    if (action === 'rep-set') {
      const r = await st.get(String(payload.id || ''));
      if (r) { r.status = str(payload.status, 20); r.by = payload.by; r.done = Date.now(); await st.put(r.id, r); }
      return json({ ok: true });
    }
    if (action === 'err-add') {
      await st.put(`err:${Date.now()}:${randStr(4)}`, payload.e);
      const old = await st.list({ prefix: 'err:', limit: 50 });
      const n = (await st.list({ prefix: 'err:' })).size;
      if (n > 400) await st.delete([...old.keys()]);
      return json({ ok: true });
    }
    if (action === 'err-list') return json({ errors: [...(await st.list({ prefix: 'err:', reverse: true, limit: 200 })).entries()].map(([k, v]) => ({ at: +k.split(':')[1], ...v })) });
    if (action === 'reg-ban') {
      const k = `acc:${payload.uid}`;
      const r = await st.get(k);
      if (r) { r.banned = !!payload.ban; await st.put(k, r); }
      return json({ ok: true, email: r ? r.email : '' });
    }
    if (action === 'reg-search') {
      const q = String(payload.q || '').toLowerCase().replace(/^@/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (q.length < 2) return json({ users: [] });
      const all = await st.list({ prefix: 'acc:' });
      const hits = [];
      for (const r of all.values()) {
        if (r.discover === false || r.uid === payload.me) continue;
        const u = (r.username || ''), n = (r.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const rank = u === q ? 0 : u.startsWith(q) ? 1 : n.split(/\s+/).some(w => w.startsWith(q)) ? 2 : u.includes(q) || n.includes(q) ? 3 : -1;
        if (rank >= 0) hits.push([rank, r]);
      }
      return json({ users: hits.sort((a, b) => a[0] - b[0]).slice(0, 15).map(([, r]) => ({ uid: r.uid, username: r.username || '', name: r.name || '' })) });
    }
    if (action === 'reg-del') { await st.delete(`acc:${payload.uid}`); return json({ ok: true }); }
    if (action === 'reg-list') {
      const all = await st.list({ prefix: 'acc:' });
      return json({ ok: true, users: [...all.values()].sort((a, b) => (a.created || 0) - (b.created || 0)) });
    }
    if (action === 'tel-get') return json({ uid: ((await st.get('tel')) || {}).uid || null });
    if (action === 'tel-set') { await st.put('tel', { uid: payload.uid }); return json({ ok: true }); }
    if (action === 'tel-del') { const t = await st.get('tel'); if (t && t.uid === payload.uid) await st.delete('tel'); return json({ ok: true }); }
    if (action === 'rate-peek') return json({ n: ((await st.get('hits')) || []).filter(t => t > Date.now() - 3600e3).length });
    if (action === 'rate') {
      // Limite simples por IP (criação de contas e recuperação)
      const hits = ((await st.get('hits')) || []).filter(t => t > Date.now() - 3600e3);
      hits.push(Date.now());
      await st.put('hits', hits);
      return json({ n: hits.length });
    }
    const failsNow = async () => ((await st.get('fails')) || []).filter(t => t > Date.now() - 15 * 60e3);
    const fail = async () => { const f = await failsNow(); f.push(Date.now()); await st.put('fails', f); };
    if (action === 'reset') {
      if (!acc || !acc.rhash) return json({ error: 'E-mail ou código de recuperação incorretos.' }, 401);
      if ((await failsNow()).length >= 8) return json({ error: 'Muitas tentativas. Espere 15 minutos.' }, 429);
      const code = String(payload.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if ((await hashPass(code, acc.rsalt)) !== acc.rhash) { await fail(); return json({ error: 'E-mail ou código de recuperação incorretos.' }, 401); }
      acc.salt = randStr(16);
      acc.hash = await hashPass(payload.password, acc.salt);
      const rc = randStr(12, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
      acc.rsalt = randStr(16); acc.rhash = await hashPass(rc, acc.rsalt);
      await st.put('acc', acc);
      await st.delete('fails');
      return json({ ok: true, uid: acc.uid, key: acc.key, recovery: rc });
    }
    if (action === 'signup') {
      if (acc) return json({ error: 'Já existe uma conta com este e-mail. Toque em Entrar.' }, 409);
      const salt = randStr(16);
      const rc = randStr(12, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
      const rsalt = randStr(16);
      const rec = { uid: payload.uid, key: payload.key, salt, hash: await hashPass(payload.password, salt), rsalt, rhash: await hashPass(rc, rsalt), created: Date.now() };
      await st.put('acc', rec);
      return json({ ok: true, uid: rec.uid, key: rec.key, recovery: rc });
    }
    if (action === 'login') {
      if (!acc) return json({ error: 'E-mail ou senha incorretos.' }, 401);
      if (acc.banned) return json({ error: 'Esta conta foi suspensa pela equipe do Verbum.' }, 403);
      const fails = ((await st.get('fails')) || []).filter(t => t > Date.now() - 15 * 60e3);
      if (fails.length >= 8) return json({ error: 'Muitas tentativas. Espere 15 minutos.' }, 429);
      if ((await hashPass(payload.password, acc.salt)) !== acc.hash) {
        fails.push(Date.now());
        await st.put('fails', fails);
        return json({ error: 'E-mail ou senha incorretos.' }, 401);
      }
      await st.delete('fails');
      return json({ ok: true, uid: acc.uid, key: acc.key });
    }
    if (action === 'recovery' || action === 'delete') {
      if (!acc) return json({ error: 'E-mail ou senha incorretos.' }, 401);
      if ((await failsNow()).length >= 8) return json({ error: 'Muitas tentativas. Espere 15 minutos.' }, 429);
      if ((await hashPass(payload.password, acc.salt)) !== acc.hash) { await fail(); return json({ error: 'Senha incorreta.' }, 401); }
      if (action === 'delete') { await st.deleteAll(); return json({ ok: true, uid: acc.uid, key: acc.key }); }
      const rc = randStr(12, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
      acc.rsalt = randStr(16); acc.rhash = await hashPass(rc, acc.rsalt);
      await st.put('acc', acc);
      return json({ ok: true, recovery: rc });
    }
    if (action === 'password') {
      if (!acc || (await hashPass(payload.old, acc.salt)) !== acc.hash) return json({ error: 'Senha atual incorreta.' }, 401);
      acc.salt = randStr(16);
      acc.hash = await hashPass(payload.password, acc.salt);
      await st.put('acc', acc);
      return json({ ok: true });
    }
    return json({ error: 'ação desconhecida' }, 400);
  }
}

async function authRoute(req, env, url) {
  let payload;
  try { payload = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
  const action = url.pathname.slice(3);
  if (action === 'check') {
    const username = String(payload.username || '').trim().toLowerCase().replace(/^@/, '');
    if (!USER_RE.test(username)) return json({ ok: true, valid: false, free: false });
    return json({ ok: true, valid: true, free: !(await callDO(env.AUTH.get(env.AUTH.idFromName(`user:${username}`)), 'idx-get', {})).uid });
  }
  let login = String(payload.login || '').trim().toLowerCase().replace(/^@/, '');
  if (action !== 'signup' && !login.includes('@')) {
    if (!USER_RE.test(login)) return json({ error: 'E-mail ou nome de usuário incorretos.' }, 401);
    const ix = await callDO(env.AUTH.get(env.AUTH.idFromName(`user:${login}`)), 'idx-get', {});
    if (!ix.login) return json({ error: action === 'reset' ? 'Nome de usuário não encontrado.' : 'E-mail ou senha incorretos.' }, 401);
    login = ix.login;
  }
  if (!LOGIN_RE.test(login)) return json({ error: 'Digite um e-mail válido.' }, 400);
  if (action === 'forgot') {
    // Sempre a mesma resposta, para não revelar quem tem conta
    if (!env.BREVO_API_KEY || !env.MAIL_FROM) return json({ ok: true, email: false });
    const ip = env.AUTH.get(env.AUTH.idFromName(`mail:${req.headers.get('CF-Connecting-IP') || 'local'}`));
    if ((await callDO(ip, 'rate', {})).n > 10) return json({ ok: true, email: true });
    const auth = env.AUTH.get(env.AUTH.idFromName(login));
    const token = randStr(32);
    const set = await callDO(auth, 'rtok-set', { token });
    if (set.ok) {
      const link = `${env.APP_URL || 'https://conferencialegado.github.io/verbum/'}#nova-senha=${token}&e=${encodeURIComponent(login)}`;
      const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#111">
        <h2 style="font-family:Georgia,serif;font-weight:400">Criar nova senha do Verbum</h2>
        <p>Recebemos um pedido para criar uma nova senha para a sua conta.</p>
        <p><a href="${link}" style="display:inline-block;background:#f97316;color:#fff;padding:14px 22px;border-radius:10px;text-decoration:none;font-weight:bold">Criar nova senha</a></p>
        <p style="color:#666;font-size:13px">O link vale por 45 minutos. Se não foi você, ignore este e-mail: sua senha continua a mesma.</p></div>`;
      try {
        await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ sender: { name: 'Verbum', email: env.MAIL_FROM }, to: [{ email: login }], subject: 'Criar nova senha do Verbum', htmlContent: html }) });
      } catch { /* ok */ }
    }
    return json({ ok: true, email: true });
  }
  const password = String(payload.password || '');
  if (password.length < 6 || password.length > 200) return json({ error: 'A senha precisa ter pelo menos 6 caracteres.' }, 400);
  const auth = env.AUTH.get(env.AUTH.idFromName(login));
  // Limite por internet (operadoras de celular dividem o mesmo IP entre muita gente: limite folgado)
  const ipStub = env.AUTH.get(env.AUTH.idFromName(`ip:${req.headers.get('CF-Connecting-IP') || 'local'}`));
  if (action === 'signup' || action === 'reset') {
    const r = await callDO(ipStub, 'rate-peek', {});
    if (r.n >= 40) return json({ error: 'Muitas contas criadas a partir desta internet agora. Tente de novo em alguns minutos.' }, 429);
  }
  if (action === 'reset-link') {
    const out = await callDO(auth, 'rtok-use', { token: payload.token, password });
    return json(out, out.error ? 401 : 200);
  }
  if (action === 'reset') {
    const out = await callDO(auth, 'reset', { code: payload.code, password });
    return json(out, out.error ? (/Muitas/.test(out.error) ? 429 : 401) : 200);
  }
  if (action === 'recovery') return auth.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'recovery', payload: { password } }) });
  if (action === 'delete') {
    const out = await callDO(auth, 'delete', { password });
    if (out.error) return json(out, 401);
    const acct = await callDO(userStub(env, out.uid), 'i-acct', {});
    if (acct.username) await callDO(env.AUTH.get(env.AUTH.idFromName(`user:${acct.username}`)), 'idx-del', { uid: out.uid });
    if (acct.phone) await callDO(env.AUTH.get(env.AUTH.idFromName(`tel:${acct.phone}`)), 'tel-del', { uid: out.uid });
    await callDO(regStub(env), 'reg-del', { uid: out.uid });
    await callDO(userStub(env, out.uid), 'i-wipe', {});
    try { await env.DEVICE.get(env.DEVICE.idFromName(out.key)).fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'unsubscribe', payload: {} }) }); } catch { /* ok */ }
    return json({ ok: true });
  }
  if (action === 'login') return auth.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'login', payload: { password } }) });
  if (action === 'password') {
    if (String(payload.newPassword || '').length < 6) return json({ error: 'A nova senha precisa ter pelo menos 6 caracteres.' }, 400);
    return auth.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'password', payload: { old: password, password: payload.newPassword } }) });
  }
  if (action === 'signup') {
    // Quem já usa o app pode transformar a conta deste aparelho em conta com login
    let uid = String(payload.uid || ''), key = String(payload.device || '');
    let adopt = false;
    if (UID_RE.test(uid) && DEVICE_RE.test(key)) {
      const who = await callDO(userStub(env, uid), 'i-whois', {});
      adopt = who.owner === key;
    }
    if (!adopt) { uid = randStr(10); key = randStr(32, 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'); }
    // Criar conta: só e-mail, nome de usuário e senha. O resto vem em "Complete seu cadastro".
    const username = String(payload.username || '').trim().toLowerCase().replace(/^@/, '');
    if (!USER_RE.test(username)) return json({ error: 'O nome de usuário precisa ter de 3 a 20 letras ou números, sem espaços nem acentos (pode usar . e _).' }, 400);
    const exists = await callDO(auth, 'lookup', {});
    if (exists.uid) {
      // Tentou de novo depois de uma falha: se a senha confere, só entra
      const again = await callDO(auth, 'login', { password });
      if (again.ok) return json({ ok: true, uid: again.uid, key: again.key, existed: true });
      return json({ error: 'Já existe uma conta com este e-mail. Toque em Voltar e depois em Entrar.' }, 409);
    }
    const uIdx = env.AUTH.get(env.AUTH.idFromName(`user:${username}`));
    if ((await callDO(uIdx, 'idx-get', {})).uid) return json({ error: `O nome de usuário @${username} já existe. Escolha outro.` }, 409);
    const out = await callDO(auth, 'signup', { uid, key, password });
    if (out.error) return json(out, 409);
    await callDO(ipStub, 'rate', {});
    // Passos seguintes não podem impedir a conta de existir; o app completa depois
    try { await callDO(uIdx, 'idx-set', { uid, login }); } catch { /* ok */ }
    const name = str(payload.name, 40) || username;
    try {
      if (!adopt) await callDO(userStub(env, uid), 'register', { device: key, name, color: str(payload.color, 16) || '#f97316' });
      await callDO(userStub(env, uid), 'acct-set', { device: key, email: login, username });
      await callDO(regStub(env), 'reg-put', { uid, email: login, username, name, created: Date.now() });
    } catch { /* ok */ }
    return json({ ok: true, uid, key, adopted: adopt, recovery: out.recovery, username });
  }
  if (action === 'check') {
    const username = String(payload.username || '').trim().toLowerCase().replace(/^@/, '');
    if (!USER_RE.test(username)) return json({ ok: true, valid: false, free: false });
    return json({ ok: true, valid: true, free: !(await callDO(env.AUTH.get(env.AUTH.idFromName(`user:${username}`)), 'idx-get', {})).uid });
  }
  return json({ error: 'não encontrado' }, 404);
}

const USER_RE = /^[a-z0-9](?:[a-z0-9._]{1,18})[a-z0-9]$/;
const regStub = env => env.AUTH.get(env.AUTH.idFromName('__registry__'));
async function adminToken(env) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`verbum-admin:${env.VAPID_PRIVATE_KEY || ''}`));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Celular do Brasil: só números, com DDD (últimos 11 dígitos; fixos com 10)
function telKey(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length < 10 || d.length > 11) return '';
  return d;
}

async function pushTo(env, device, title, body, url = './index.html#avisos') {
  if (!device) return;
  try { await env.DEVICE.get(env.DEVICE.idFromName(device)).fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'notify', payload: { title, body, url } }) }); } catch { /* ignora */ }
}

async function makeFriends(env, a, b) {
  // a e b: { uid, owner, profile }
  const code = await pairCode(a.uid, b.uid);
  const g = env.GROUP.get(env.GROUP.idFromName(code));
  await callDO(g, 'internal-create', {
    kind: 'dm', groupName: 'Conversa', device: a.owner,
    members: { [a.owner]: { ...a.profile, uid: a.uid, joined: Date.now() }, [b.owner]: { ...b.profile, uid: b.uid, joined: Date.now() } },
  });
  await callDO(userStub(env, a.uid), 'i-friend', { code, friend: { uid: b.uid, ...b.profile } });
  await callDO(userStub(env, b.uid), 'i-friend', { code, friend: { uid: a.uid, ...a.profile } });
  await callDO(userStub(env, a.uid), 'i-unrequest', { uid: b.uid });
  await callDO(userStub(env, b.uid), 'i-unrequest', { uid: a.uid });
  await callDO(g, 'post', { device: a.owner, name: a.profile.name, color: a.profile.color, kind: 'chat', text: `${a.profile.name} e ${b.profile.name} agora são amigos 🙌` });
  return code;
}

// ---------- Lumen: assistente com IA gratuita (Cloudflare Workers AI) ----------
const AI_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const AI_DAILY = 80;
const LUMEN_SYSTEM = `Você é o Lumen, o assistente do Verbum, um app para pastores e líderes cristãos.
Responda sempre em português do Brasil, com clareza, carinho pastoral e precisão.
Use APENAS os dados do CONTEXTO para falar da agenda, dos esboços, das conversas, dos devocionais e do perfil da pessoa. Se algo não estiver no contexto, diga com honestidade que não encontrou, sem inventar.
Para dúvidas sobre como usar o app, use o GUIA DO APP do contexto.
Para perguntas bíblicas e teológicas, responda com fidelidade às Escrituras, cite referências (livro capítulo:versículo) e, quando houver diferentes posições entre tradições cristãs, apresente-as com respeito.
Seja breve: no máximo uns 6 parágrafos curtos ou uma lista. Use **negrito** só para destacar o essencial. Nunca invente versículos, datas, nomes ou mensagens.

MARCAR NA AGENDA: você PODE marcar compromissos. Quando a pessoa pedir para marcar, agendar, anotar ou colocar algo na agenda, responda com UMA frase curta confirmando (ex.: "Pronto! Marquei a reunião pastoral amanhã às 20h no Mevam.") e, na ÚLTIMA linha, escreva exatamente o marcador [[AGENDA]] seguido de um JSON numa linha só, assim:
[[AGENDA]]{"titulo":"Reunião pastoral","data":"2026-12-10","hora":"20:00","local":"Mevam","endereco":"","assunto":"Tratar assunto sobre Cristo","tipo":"pastoral","lembrete":60}
Regras: calcule "data" (AAAA-MM-DD) a partir de AGORA no contexto ("amanhã", "sexta", "dia 15"); "hora" em HH:MM 24h; "tipo" é um dos TIPOS DE AGENDA do contexto; "lembrete" em minutos antes (0, 15, 30, 60, 120 ou 1440; padrão 60); "titulo" curto, sem data nem local; "assunto" é o tema/pauta, se a pessoa disser. Se a pessoa não disser a hora, pergunte a hora e NÃO escreva o marcador. Para vários compromissos, marque um por vez. Nunca escreva o marcador se a pessoa não pediu para marcar.`;

async function aiAuth(env, uid, device) {
  if (!UID_RE.test(uid || '') || !DEVICE_RE.test(device || '')) return { error: 'Entre na sua conta para usar o Lumen.', status: 401 };
  const who = await callDO(userStub(env, uid), 'i-whois', {});
  if (who.owner !== device) return { error: 'Entre na sua conta para usar o Lumen.', status: 401 };
  const c = await callDO(userStub(env, uid), 'i-aicount', {});
  if (c.n > AI_DAILY) return { error: 'Você chegou ao limite de perguntas de hoje. Amanhã o Lumen volta com tudo!', status: 429 };
  return { ok: true };
}

async function aiRoute(req, env, url) {
  if (!env.AI) return json({ error: 'IA indisponível no servidor.' }, 503);
  if (url.pathname === '/ai/ask' && req.method === 'POST') {
    let p;
    try { p = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
    const auth = await aiAuth(env, p.uid, p.device);
    if (auth.error) return json({ error: auth.error }, auth.status);
    const history = (Array.isArray(p.messages) ? p.messages : []).slice(-10)
      .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }));
    if (!history.length || history[history.length - 1].role !== 'user') return json({ error: 'pergunta vazia' }, 400);
    const messages = [{ role: 'system', content: `${LUMEN_SYSTEM}\n\nCONTEXTO:\n${str(p.context, 14000)}` }, ...history];
    try {
      const out = await env.AI.run(AI_MODEL, { messages, max_tokens: 700, temperature: 0.4 });
      const text = (out && (out.response || (out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content))) || '';
      return json({ ok: true, text: String(text).trim() });
    } catch (err) {
      return json({ error: /limit|quota|429|neuron/i.test(String(err)) ? 'O limite gratuito de IA de hoje acabou. Amanhã o Lumen volta com tudo!' : 'O Lumen não conseguiu responder agora.' }, 503);
    }
  }
  if (url.pathname === '/ai/verse' && req.method === 'POST') {
    // Comentário do versículo (guardado e reaproveitado para todos os usuários)
    let p;
    try { p = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
    const ref = str(p.ref, 60).trim();
    if (!/^[\p{L}\d ]+ \d+:\d+$/u.test(ref)) return json({ error: 'referência inválida' }, 400);
    const cache = env.AUTH.get(env.AUTH.idFromName(`cm:${ref}`));
    const hit = await callDO(cache, 'cm-get', {});
    if (hit.text) return json({ ok: true, text: hit.text, cached: true });
    const auth = await aiAuth(env, p.uid, p.device);
    if (auth.error) return json({ error: auth.error }, auth.status);
    const prompt = `Escreva um comentário bíblico curto, em português do Brasil, sobre ${ref}: "${str(p.text, 800)}".
Use exatamente estas seções, cada uma com 1 a 3 frases:
**Contexto** — quem fala, para quem, em que momento do livro e da história.
**O que significa** — explicação do versículo, sem inventar.
**Palavras importantes** — 1 ou 2 palavras do versículo e o sentido no hebraico ou grego, se for relevante.
**Ligação com o resto da Bíblia** — 1 ou 2 referências relacionadas (livro capítulo:versículo).
**Para a vida** — uma aplicação prática.
Seja fiel ao texto e à interpretação cristã histórica; quando houver interpretações diferentes entre tradições, diga isso brevemente. Não invente fatos nem citações.`;
    try {
      const out = await env.AI.run(AI_MODEL, { messages: [{ role: 'system', content: 'Você é um professor de Bíblia evangélico, cuidadoso e fiel às Escrituras. Responde sempre em português do Brasil.' }, { role: 'user', content: prompt }], max_tokens: 650, temperature: 0.3 });
      const text = String((out && (out.response || (out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content))) || '').trim();
      if (!text) return json({ error: 'Não consegui gerar o comentário agora.' }, 503);
      await callDO(cache, 'cm-set', { text });
      return json({ ok: true, text });
    } catch (err) {
      return json({ error: /limit|quota|429|neuron/i.test(String(err)) ? 'O limite gratuito de IA de hoje acabou. Amanhã os comentários voltam.' : 'Não consegui gerar o comentário agora.' }, 503);
    }
  }
  if (url.pathname === '/ai/outline' && req.method === 'POST') {
    // Lumen sugere o roteiro de um esboço (pregação, estudo ou devocional)
    let p;
    try { p = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
    const auth = await aiAuth(env, p.uid, p.device);
    if (auth.error) return json({ error: auth.error }, auth.status);
    const kind = ['Pregação', 'Estudo Bíblico', 'Devocional'].includes(p.kind) ? p.kind : 'Pregação';
    const shape = kind === 'Pregação'
      ? 'Introdução, três pontos de desenvolvimento, aplicação e conclusão com apelo. Nas linhas de título use as partes "Introdução", "Desenvolvimento", "Aplicação" e "Conclusão".'
      : kind === 'Estudo Bíblico' ? 'Contexto, Observação, Interpretação, Aplicação e 3 Perguntas para o grupo.' : 'Leitura, O que o texto diz, O que Deus está falando comigo, Oração e Para viver hoje.';
    const prompt = `Monte o roteiro de um(a) ${kind} em português do Brasil.
Título: ${str(p.title, 120) || '(sugira um)'}
Texto bíblico: ${str(p.refs, 200) || '(sugira um texto adequado ao título)'}
${p.notes ? `Ideia do pastor: ${str(p.notes, 400)}` : ''}
Estrutura: ${shape}
Formato OBRIGATÓRIO, sem nada antes ou depois:
TITULO: <título curto>
SUBTITULO: <uma frase>
REFERENCIAS: <referências bíblicas separadas por ;>
## <Parte> · <título da seção>
<2 a 4 frases com a ideia, citando versículos (livro cap:vers) quando ajudar>
(repita ## para cada seção)
Seja fiel ao texto bíblico, pastoral e prático. Não invente citações de autores.`;
    try {
      const out = await env.AI.run(AI_MODEL, { messages: [{ role: 'system', content: 'Você é um pastor e professor de homilética experiente. Responde sempre em português do Brasil, seguindo exatamente o formato pedido.' }, { role: 'user', content: prompt }], max_tokens: 1100, temperature: 0.5 });
      const text = String((out && (out.response || (out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content))) || '').trim();
      if (!text) return json({ error: 'Não consegui montar o esboço agora.' }, 503);
      return json({ ok: true, text });
    } catch (err) {
      return json({ error: /limit|quota|429|neuron/i.test(String(err)) ? 'O limite gratuito de IA de hoje acabou. Amanhã o Lumen volta.' : 'Não consegui montar o esboço agora.' }, 503);
    }
  }
  if (url.pathname === '/ai/listen' && req.method === 'POST') {
    const auth = await aiAuth(env, url.searchParams.get('uid'), url.searchParams.get('device'));
    if (auth.error) return json({ error: auth.error }, auth.status);
    const buf = new Uint8Array(await req.arrayBuffer());
    if (!buf.length || buf.length > 6e6) return json({ error: 'áudio inválido' }, 400);
    let b64 = '';
    for (let i = 0; i < buf.length; i += 0x8000) b64 += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    b64 = btoa(b64);
    try {
      const out = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: b64, language: 'pt' });
      return json({ ok: true, text: String((out && out.text) || '').trim() });
    } catch {
      try {
        const out = await env.AI.run('@cf/openai/whisper', { audio: [...buf] });
        return json({ ok: true, text: String((out && out.text) || '').trim() });
      } catch { return json({ error: 'Não consegui entender o áudio.' }, 503); }
    }
  }
  return json({ error: 'não encontrado' }, 404);
}

async function userRoute(req, env, url) {
  if (req.method === 'GET' && url.pathname.startsWith('/u/img/')) {
    const [, , , uid, img] = url.pathname.split('/');
    if (!UID_RE.test(uid || '') || !/^[\w-]{6,40}$/.test(img || '')) return json({ error: 'inválido' }, 400);
    return userStub(env, uid).fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'img', payload: { img } }) });
  }
  let payload;
  try { payload = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
  const action = url.pathname.slice(3);
  if (action.startsWith('i-')) return json({ error: 'não encontrado' }, 404);
  const uid = String(payload.uid || '');
  if (!UID_RE.test(uid)) return json({ error: 'usuário inválido' }, 400);
  const me = userStub(env, uid);

  if (action === 'profile') return me.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: 'profile', payload: {} }) });
  if (!DEVICE_RE.test(String(payload.device || ''))) return json({ error: 'aparelho inválido' }, 400);
  const mine = await callDO(me, 'i-whois', {});
  const isOwner = mine.owner === payload.device;
  if (isOwner && mine.banned) return json({ error: 'Esta conta foi suspensa pela equipe do Verbum.' }, 403);
  const ADMIN_ACTIONS = ['admin-stats', 'admin-users', 'admin-reports', 'admin-report-set', 'admin-delpost', 'admin-ban', 'admin-errors'];
  if (['report', 'block', 'unblock', 'admin-claim', ...ADMIN_ACTIONS].includes(action)) {
    if (!isOwner) return json({ error: 'sem permissão' }, 403);
    if (action === 'report') {
      const rep = { by: uid, byName: mine.profile ? mine.profile.name : '', type: str(payload.type, 10), target: str(payload.target, 10), targetName: str(payload.targetName, 40),
        post: str(payload.post, 40), code: str(payload.code, 10), excerpt: str(payload.excerpt, 300), reason: str(payload.reason, 300) };
      await callDO(regStub(env), 'rep-add', { rep });
      return json({ ok: true });
    }
    if (action === 'block' || action === 'unblock') {
      const to = String(payload.to || '');
      if (!UID_RE.test(to) || to === uid) return json({ error: 'inválido' }, 400);
      const out = await callDO(me, action, { device: payload.device, to });
      const meData = await callDO(me, 'me', { device: payload.device });
      const dm = Object.entries(meData.chats || {}).find(([, c]) => c.kind === 'dm' && c.uid === to);
      if (dm) await callDO(env.GROUP.get(env.GROUP.idFromName(dm[0])), 'i-lock', { lock: action === 'block', by: uid });
      return json(out);
    }
    if (action === 'admin-claim') {
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.VAPID_PRIVATE_KEY || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('verbum-admin-claim')));
      const code = [...sig.slice(0, 6)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      if (!env.VAPID_PRIVATE_KEY || String(payload.code || '').toUpperCase().replace(/[^0-9A-F]/g, '') !== code) return json({ error: 'Código incorreto.' }, 403);
      await callDO(regStub(env), 'admin-add', { uid });
      return json({ ok: true, admin: true });
    }
    const admins = (await callDO(regStub(env), 'admins-get', {})).admins || [];
    if (!admins.includes(uid)) return json({ error: 'Somente o responsável pelo Verbum.' }, 403);
    const reg = regStub(env);
    if (action === 'admin-stats' || action === 'admin-users') {
      const users = (await callDO(reg, 'reg-list', {})).users || [];
      if (action === 'admin-users') return json({ ok: true, users });
      const now = Date.now(), d7 = now - 7 * 864e5, d1 = now - 864e5;
      const reps = (await callDO(reg, 'rep-list', {})).reports || [];
      const errs = (await callDO(reg, 'err-list', {})).errors || [];
      const byState = {};
      users.forEach(u => { if (u.state) byState[u.state] = (byState[u.state] || 0) + 1; });
      return json({ ok: true, total: users.length, new7: users.filter(u => (u.created || 0) > d7).length, active1: users.filter(u => (u.seen || 0) > d1).length,
        active7: users.filter(u => (u.seen || 0) > d7).length, incomplete: users.filter(u => !u.phone || !u.city).length, banned: users.filter(u => u.banned).length,
        reportsOpen: reps.filter(r => r.status === 'aberta').length, errors24: errs.filter(e => e.at > d1).length, byState,
        days: Array.from({ length: 14 }, (_, i) => { const a = now - (13 - i) * 864e5; const st0 = new Date(a); st0.setHours(0, 0, 0, 0); const s0 = +st0, s1 = s0 + 864e5; return { day: s0, n: users.filter(u => u.created >= s0 && u.created < s1).length }; }) });
    }
    if (action === 'admin-reports') return json({ ok: true, reports: (await callDO(reg, 'rep-list', {})).reports || [] });
    if (action === 'admin-report-set') return json(await callDO(reg, 'rep-set', { id: payload.id, status: payload.status, by: uid }));
    if (action === 'admin-delpost') {
      if (!UID_RE.test(String(payload.owner || ''))) return json({ error: 'inválido' }, 400);
      return json(await callDO(userStub(env, payload.owner), 'i-delpost', { post: String(payload.post || '') }));
    }
    if (action === 'admin-ban') {
      const t = String(payload.to || '');
      if (!UID_RE.test(t) || admins.includes(t)) return json({ error: 'inválido' }, 400);
      const r = await callDO(reg, 'reg-ban', { uid: t, ban: !!payload.ban });
      await callDO(userStub(env, t), 'i-ban', { ban: !!payload.ban });
      if (r.email) await callDO(env.AUTH.get(env.AUTH.idFromName(r.email)), 'ban-set', { ban: !!payload.ban });
      return json({ ok: true });
    }
    if (action === 'admin-errors') return json({ ok: true, errors: (await callDO(reg, 'err-list', {})).errors || [] });
  }

  if (['befriend', 'timeline', 'like', 'friends-add-to-group', 'request', 'accept', 'decline', 'suggest', 'find', 'phone', 'reg-sync', 'username', 'search', 'user', 'complete'].includes(action)) {
    if (!isOwner) return json({ error: 'sem permissão' }, 403);
  }
  if (action === 'befriend') {
    // Pelo link de amizade: o dono do link já convidou, então a amizade é criada na hora
    const fid = String(payload.friend || '');
    if (!UID_RE.test(fid) || fid === uid) return json({ error: 'amigo inválido' }, 400);
    const fr = await callDO(userStub(env, fid), 'i-whois', {});
    if (!fr.owner) return json({ error: 'este link de amizade não existe' }, 404);
    const code = await makeFriends(env, { uid, owner: payload.device, profile: mine.profile }, { uid: fid, owner: fr.owner, profile: fr.profile });
    await callDO(userStub(env, fid), 'i-inbox', { type: 'friend', text: `${mine.profile.name} aceitou seu convite e agora é seu amigo`, from: mine.profile, code });
    await pushTo(env, fr.owner, 'Novo amigo no Verbum', `${mine.profile.name} agora é seu amigo`);
    return json({ ok: true, code, friend: { uid: fid, ...fr.profile } });
  }
  if (action === 'complete') {
    // "Complete seu cadastro": nome, celular, cidade, estado, igreja, função e endereço
    const name = str(payload.name, 40).trim();
    if (name.length < 2) return json({ error: 'Escreva seu nome.' }, 400);
    const tel = telKey(payload.phone);
    if (!tel) return json({ error: 'Digite seu celular com DDD, ex.: (51) 99999-8888.' }, 400);
    const city = str(payload.city, 60).trim(), state = str(payload.state, 2).trim().toUpperCase();
    if (city.length < 2) return json({ error: 'Escreva sua cidade.' }, 400);
    if (!/^[A-Z]{2}$/.test(state)) return json({ error: 'Escolha seu estado.' }, 400);
    const acct = await callDO(me, 'i-acct', {});
    if (acct.phone !== tel) {
      const tIdx = env.AUTH.get(env.AUTH.idFromName(`tel:${tel}`));
      const cur = await callDO(tIdx, 'tel-get', {});
      if (cur.uid && cur.uid !== uid) return json({ error: 'Este celular já está em outra conta do Verbum.' }, 409);
      if (acct.phone) await callDO(env.AUTH.get(env.AUTH.idFromName(`tel:${acct.phone}`)), 'tel-del', { uid });
      await callDO(tIdx, 'tel-set', { uid });
    }
    const extra = { church: str(payload.church, 80).trim(), role: str(payload.role, 40).trim(), address: str(payload.address, 160).trim() };
    await callDO(me, 'acct-set', { device: payload.device, phone: tel, city, state, ...extra });
    const prof = mine.profile || {};
    await callDO(me, 'register', { device: payload.device, name, color: prof.color || '#f97316', bio: prof.bio || '', photo: prof.photo || '' });
    await callDO(regStub(env), 'reg-put', { uid, name, phone: tel, city, state, ...extra, email: acct.email || undefined, username: acct.username || undefined });
    return json({ ok: true, account: { ...acct, phone: tel, city, state, ...extra }, name });
  }
  if (action === 'search') {
    const out = await callDO(regStub(env), 'reg-search', { q: payload.q, me: uid });
    const blocked = (await callDO(me, 'i-blocked', {})).blocked || {};
    out.users = (out.users || []).filter(u => !blocked[u.uid]);
    const users = await Promise.all((out.users || []).map(async u => {
      const d = await callDO(userStub(env, u.uid), 'i-friends', {});
      return d.profile && d.discover ? { ...u, name: d.profile.name, color: d.profile.color, photo: d.profile.photo || '' } : null;
    }));
    return json({ ok: true, users: users.filter(Boolean) });
  }
  if (action === 'user') {
    // Perfil estilo Instagram: aberto para quem é amigo
    let tid = String(payload.to || '');
    const uname = String(payload.username || '').toLowerCase().replace(/^@/, '');
    if (!UID_RE.test(tid)) {
      if (!USER_RE.test(uname)) return json({ error: 'Usuário não encontrado.' }, 404);
      const ix = await callDO(env.AUTH.get(env.AUTH.idFromName(`user:${uname}`)), 'idx-get', {});
      if (!ix.uid) return json({ error: 'Usuário não encontrado.' }, 404);
      tid = ix.uid;
    }
    const t = userStub(env, tid);
    const [info, acct, posts, meData, sent] = await Promise.all([
      callDO(t, 'i-friends', {}), callDO(t, 'i-acct', {}), callDO(t, 'i-posts', {}), callDO(me, 'me', { device: payload.device }), callDO(t, 'i-hasreq', { from: uid }),
    ]);
    if (!info.profile) return json({ error: 'Usuário não encontrado.' }, 404);
    const friend = !!(meData.friends || {})[tid];
    const iBlocked = !!(((await callDO(me, 'i-blocked', {})).blocked || {})[tid]);
    const incoming = !!(meData.requests || {})[tid];
    const dm = Object.entries(meData.chats || {}).find(([, c]) => c.kind === 'dm' && c.uid === tid);
    const mutual = Object.keys(info.friends || {}).filter(f => (meData.friends || {})[f]).map(f => info.friends[f].name);
    return json({
      ok: true, me: tid === uid, blocked: iBlocked,
      user: { uid: tid, username: acct.username, name: info.profile.name, color: info.profile.color, photo: info.profile.photo || '', bio: info.profile.bio || '' },
      stats: { friends: Object.keys(info.friends || {}).length, posts: (posts.posts || []).length },
      relation: tid === uid ? 'me' : friend ? 'friend' : incoming ? 'incoming' : sent.has ? 'sent' : 'none',
      dm: dm ? dm[0] : null, mutual: mutual.slice(0, 3), mutualCount: mutual.length,
      posts: friend || tid === uid ? (posts.posts || []).slice().reverse().slice(0, 30).map(p => ({
        id: p.id, at: p.at, text: p.text, img: p.img ? `/u/img/${tid}/${p.img}` : null, likes: (p.likes || []).length, liked: (p.likes || []).includes(uid),
        author: { uid: tid, name: info.profile.name, color: info.profile.color, photo: info.profile.photo || '' }, mine: tid === uid,
      })) : [],
    });
  }
  if (action === 'reg-sync') {
    // Contas antigas entram no cadastro geral quando abrem o app
    const acct = await callDO(me, 'i-acct', {});
    let email = acct.email;
    const login = String(payload.login || '').trim().toLowerCase();
    if (!email && LOGIN_RE.test(login)) {
      const look = await callDO(env.AUTH.get(env.AUTH.idFromName(login)), 'lookup', {});
      if (look.uid === uid) { email = login; await callDO(me, 'acct-set', { device: payload.device, email }); }
    }
    await callDO(regStub(env), 'reg-put', { uid, email, username: acct.username, phone: acct.phone, name: mine.profile ? mine.profile.name : '' });
    const admins = (await callDO(regStub(env), 'admins-get', {})).admins || [];
    return json({ ok: true, account: { ...acct, email }, admin: admins.includes(uid) });
  }
  if (action === 'username') {
    const username = String(payload.username || '').trim().toLowerCase().replace(/^@/, '');
    if (!USER_RE.test(username)) return json({ error: 'Use de 3 a 20 letras ou números (pode usar . e _).' }, 400);
    const acct = await callDO(me, 'i-acct', {});
    if (!acct.email) return json({ error: 'Abra o app de novo e tente outra vez.' }, 409);
    if (acct.username === username) return json({ ok: true, username });
    const set = await callDO(env.AUTH.get(env.AUTH.idFromName(`user:${username}`)), 'idx-set', { uid, login: acct.email });
    if (set.error) return json({ error: 'Este nome de usuário já existe. Escolha outro.' }, 409);
    if (acct.username) await callDO(env.AUTH.get(env.AUTH.idFromName(`user:${acct.username}`)), 'idx-del', { uid });
    await callDO(me, 'acct-set', { device: payload.device, username });
    await callDO(regStub(env), 'reg-put', { uid, username });
    return json({ ok: true, username });
  }
  if (action === 'phone') {
    const tel = telKey(payload.phone);
    if (payload.phone && !tel) return json({ error: 'Digite o celular com DDD, ex.: (51) 99999-8888.' }, 400);
    const out = await callDO(me, 'phone', { device: payload.device, discover: payload.discover });
    if (out.old && out.old !== tel) await callDO(env.AUTH.get(env.AUTH.idFromName(`tel:${out.old}`)), 'tel-del', { uid });
    if (tel) {
      const cur = await callDO(env.AUTH.get(env.AUTH.idFromName(`tel:${tel}`)), 'tel-get', {});
      if (cur.uid && cur.uid !== uid) return json({ error: 'Este celular já está em outra conta do Verbum.' }, 409);
      await callDO(env.AUTH.get(env.AUTH.idFromName(`tel:${tel}`)), 'tel-set', { uid });
    }
    await callDO(me, 'phone-set', { device: payload.device, phone: tel });
    await callDO(regStub(env), 'reg-put', { uid, phone: tel, discover: out.discover });
    return json({ ok: true, phone: tel, discover: out.discover });
  }
  if (action === 'suggest') {
    // Amigos de amigos, com quantos amigos em comum
    const meData = await callDO(me, 'me', { device: payload.device });
    const mine = meData.friends || {};
    const reqs = meData.requests || {};
    const score = {};
    const ids = Object.keys(mine).slice(0, 30);
    const lists = await Promise.all(ids.map(id => callDO(userStub(env, id), 'i-friends', {}).catch(() => ({ friends: {} }))));
    lists.forEach((l, i) => Object.entries(l.friends || {}).forEach(([fid, f]) => {
      if (fid === uid || mine[fid] || reqs[fid]) return;
      score[fid] = score[fid] || { uid: fid, name: f.name, color: f.color, photo: f.photo, mutual: [] };
      score[fid].mutual.push(mine[ids[i]].name);
    }));
    const top = Object.values(score).sort((a, b) => b.mutual.length - a.mutual.length).slice(0, 25);
    const checked = await Promise.all(top.map(async x => { const d = await callDO(userStub(env, x.uid), 'i-friends', {}); return d.discover && d.profile ? { ...x, ...d.profile, uid: x.uid, mutualCount: x.mutual.length, mutual: x.mutual.slice(0, 2) } : null; }));
    return json({ ok: true, people: checked.filter(Boolean).slice(0, 20) });
  }
  if (action === 'find') {
    // Procura quem já usa o Verbum entre os e-mails e celulares dos contatos
    const c = await callDO(me, 'i-findcount', {});
    if (c.n > 8) return json({ error: 'Muitas buscas seguidas. Tente de novo daqui a pouco.' }, 429);
    const meData = await callDO(me, 'me', { device: payload.device });
    const emails = [...new Set((payload.emails || []).map(e => String(e).trim().toLowerCase()).filter(e => LOGIN_RE.test(e)))].slice(0, 300);
    const tels = [...new Set((payload.phones || []).map(telKey).filter(Boolean))].slice(0, 300);
    const found = new Set();
    await Promise.all([
      ...emails.map(async e => { const r = await callDO(env.AUTH.get(env.AUTH.idFromName(e)), 'lookup', {}); if (r.uid) found.add(r.uid); }),
      ...tels.map(async t => { const r = await callDO(env.AUTH.get(env.AUTH.idFromName(`tel:${t}`)), 'tel-get', {}); if (r.uid) found.add(r.uid); }),
    ]);
    found.delete(uid);
    const people = (await Promise.all([...found].slice(0, 60).map(async id => {
      const d = await callDO(userStub(env, id), 'i-friends', {});
      if (!d.profile || !d.discover) return null;
      return { uid: id, ...d.profile, friend: !!(meData.friends || {})[id] };
    }))).filter(Boolean);
    return json({ ok: true, people, searched: emails.length + tels.length });
  }
  if (action === 'request') {
    const login = String(payload.login || '').trim().toLowerCase();
    let look;
    if (UID_RE.test(String(payload.to || ''))) look = { uid: String(payload.to) };
    else if (USER_RE.test(login.replace(/^@/, ''))) {
      const ix = await callDO(env.AUTH.get(env.AUTH.idFromName(`user:${login.replace(/^@/, '')}`)), 'idx-get', {});
      if (!ix.uid) return json({ error: 'Ninguém usa o Verbum com este nome de usuário.' }, 404);
      look = { uid: ix.uid };
    } else {
      if (!LOGIN_RE.test(login)) return json({ error: 'Digite o e-mail ou o @usuário da pessoa.' }, 400);
      look = await callDO(env.AUTH.get(env.AUTH.idFromName(login)), 'lookup', {});
    }
    if (!look.uid) return json({ error: 'Ninguém usa o Verbum com este e-mail ainda.' }, 404);
    if (look.uid === uid) return json({ error: 'Este é o seu e-mail.' }, 400);
    const fr = await callDO(userStub(env, look.uid), 'i-whois', {});
    if (!fr.owner) return json({ error: 'Esta pessoa não usa mais o Verbum.' }, 404);
    if (((await callDO(userStub(env, look.uid), 'i-blocked', {})).blocked || {})[uid]) return json({ ok: true, name: fr.profile.name });
    const out = await callDO(userStub(env, look.uid), 'i-request', { from: { uid, ...mine.profile } });
    if (!out.already) {
      await callDO(userStub(env, look.uid), 'i-inbox', { type: 'request', text: `${mine.profile.name} quer ser seu amigo`, from: { uid, ...mine.profile } });
      await pushTo(env, fr.owner, 'Pedido de amizade', `${mine.profile.name} quer ser seu amigo no Verbum`);
    }
    return json({ ok: true, name: fr.profile.name, already: !!out.already });
  }
  if (action === 'accept' || action === 'decline') {
    const fid = String(payload.from || '');
    const me2 = await callDO(me, 'me', { device: payload.device });
    if (!me2.requests || !me2.requests[fid]) return json({ error: 'pedido não encontrado' }, 404);
    if (action === 'decline') { await callDO(me, 'i-unrequest', { uid: fid }); return json({ ok: true }); }
    const fr = await callDO(userStub(env, fid), 'i-whois', {});
    const code = await makeFriends(env, { uid, owner: payload.device, profile: mine.profile }, { uid: fid, owner: fr.owner, profile: fr.profile });
    await callDO(userStub(env, fid), 'i-inbox', { type: 'friend', text: `${mine.profile.name} aceitou seu pedido de amizade`, from: mine.profile, code });
    await pushTo(env, fr.owner, 'Pedido aceito', `${mine.profile.name} aceitou seu pedido de amizade`);
    return json({ ok: true, code });
  }
  if (action === 'timeline') {
    const meData = await callDO(me, 'me', { device: payload.device });
    const blocked = (await callDO(me, 'i-blocked', {})).blocked || {};
    const ids = [uid, ...Object.keys(meData.friends || {}).filter(f => !blocked[f])].slice(0, 45);
    const lists = await Promise.all(ids.map(async id => {
      const d = await callDO(userStub(env, id), 'i-posts', {});
      return (d.posts || []).map(p => ({
        id: p.id, at: p.at, text: p.text, img: p.img ? `/u/img/${id}/${p.img}` : null,
        likes: (p.likes || []).length, liked: (p.likes || []).includes(uid),
        author: { uid: id, name: d.profile ? d.profile.name : '?', color: d.profile ? d.profile.color : '#64748b', photo: d.profile ? d.profile.photo || '' : '' }, mine: id === uid,
      }));
    }));
    return json({ ok: true, posts: lists.flat().sort((a, b) => b.at - a.at).slice(0, 120) });
  }
  if (action === 'like') {
    const ownerUid = String(payload.owner || '');
    if (!UID_RE.test(ownerUid)) return json({ error: 'inválido' }, 400);
    return json(await callDO(userStub(env, ownerUid), 'i-like', { post: String(payload.post || ''), liker: uid }));
  }
  if (action === 'friends-add-to-group') {
    const code = String(payload.code || '');
    if (!CODE_RE.test(code)) return json({ error: 'grupo inválido' }, 400);
    const meData = await callDO(me, 'me', { device: payload.device });
    const g = env.GROUP.get(env.GROUP.idFromName(code));
    const members = {};
    for (const fid of (payload.friends || []).slice(0, 50)) {
      if (!meData.friends || !meData.friends[fid]) continue;
      const fr = await callDO(userStub(env, fid), 'i-whois', {});
      if (!fr.owner) continue;
      members[fr.owner] = { ...fr.profile, uid: fid };
      await callDO(userStub(env, fid), 'i-addchat', { code, kind: 'group' });
      await callDO(userStub(env, fid), 'i-inbox', { type: 'group', text: `${mine.profile.name} adicionou você a um grupo`, from: mine.profile, code });
    }
    const out = await callDO(g, 'internal-add', { members, by: mine.profile.name, byDevice: payload.device });
    return json(out);
  }
  return me.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action, payload }) });
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    if (req.method === 'GET' && url.pathname === '/') {
      return json({ ok: true, app: 'verbum-push', publicKey: env.VAPID_PUBLIC_KEY });
    }
    if (url.pathname === '/admin/users') {
      const auth = req.headers.get('Authorization') || '';
      if (!env.VAPID_PRIVATE_KEY || auth !== `Bearer ${await adminToken(env)}`) return json({ error: 'sem permissão' }, 403);
      return json(await callDO(regStub(env), 'reg-list', {}));
    }
    if (url.pathname === '/log' && req.method === 'POST') {
      const ip = env.AUTH.get(env.AUTH.idFromName(`log:${req.headers.get('CF-Connecting-IP') || 'local'}`));
      if ((await callDO(ip, 'rate', {})).n > 30) return json({ ok: true });
      let e; try { e = await req.json(); } catch { return json({ ok: true }); }
      await callDO(regStub(env), 'err-add', { e: { msg: str(e.msg, 300), where: str(e.where, 200), ua: str(req.headers.get('User-Agent'), 160), uid: str(e.uid, 10), v: str(e.v, 20) } });
      return json({ ok: true });
    }
    if (url.pathname.startsWith('/u/')) return userRoute(req, env, url);
    if (url.pathname.startsWith('/ai/')) return aiRoute(req, env, url);
    if (req.method === 'POST' && url.pathname.startsWith('/a/')) return authRoute(req, env, url);
    if (req.method === 'GET' && url.pathname === '/g/ws') {
      const code = url.searchParams.get('code') || '';
      if (!CODE_RE.test(code) || !DEVICE_RE.test(url.searchParams.get('device') || '')) return new Response('inválido', { status: 400 });
      return env.GROUP.get(env.GROUP.idFromName(code)).fetch(req);
    }
    if (req.method === 'POST' && url.pathname.startsWith('/g/')) {
      let payload;
      try { payload = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
      const gAction = url.pathname.slice(3);
      if (!payload || !DEVICE_RE.test(String(payload.device || ''))) return json({ error: 'aparelho inválido' }, 400);
      let code = String(payload.code || '');
      if (gAction === 'create') {
        const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
        code = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => abc[b % abc.length]).join('');
      }
      if (!CODE_RE.test(code)) return json({ error: 'convite inválido' }, 400);
      if (!['create', 'join', 'info', 'post', 'reading', 'done', 'leave', 'church-edit', 'event-add', 'event-del', 'aviso'].includes(gAction)) return json({ error: 'não encontrado' }, 404);
      const stub = env.GROUP.get(env.GROUP.idFromName(code));
      const res = await stub.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action: gAction, payload }) });
      if (gAction === 'create' && res.ok) {
        const out = await res.json();
        return json({ ...out, code });
      }
      return res;
    }
    const action = url.pathname.replace(/^\/+/, '');
    if (req.method !== 'POST' || !['subscribe', 'sync', 'test', 'status', 'unsubscribe'].includes(action)) {
      return json({ error: 'não encontrado' }, 404);
    }
    let payload;
    try { payload = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400); }
    if (!payload || !DEVICE_RE.test(String(payload.device || ''))) return json({ error: 'aparelho inválido' }, 400);
    const stub = env.DEVICE.get(env.DEVICE.idFromName(payload.device));
    return stub.fetch('https://do/', { method: 'POST', body: JSON.stringify({ action, payload }) });
  },
};
