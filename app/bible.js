/* Verbum · versões da Bíblia baixadas para o aparelho (IndexedDB) */
window.BibleStore = (() => {
  const DB_NAME = 'verbum-bible';
  const STORE = 'versions';
  const mem = {};          // id -> livros carregados na memória
  const loading = {};      // id -> Promise de carregamento
  const progress = {};     // id -> 0..1 durante o download
  const errors = {};       // id -> mensagem de erro
  let installed = null;    // Set com as versões baixadas
  let listeners = [];

  const notify = () => listeners.forEach(fn => { try { fn(); } catch { /* ignora */ } });

  let dbPromise = null;
  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) { reject(new Error('sem IndexedDB')); return; }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }

  function tx(mode, fn) {
    return db().then(d => new Promise((resolve, reject) => {
      const t = d.transaction(STORE, mode);
      const out = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    }));
  }

  async function init() {
    try {
      const keys = await tx('readonly', s => s.getAllKeys());
      installed = new Set(keys);
    } catch {
      installed = new Set();
    }
    notify();
    return installed;
  }
  const ready = init();

  async function load(id) {
    if (mem[id]) return mem[id];
    if (!loading[id]) {
      loading[id] = tx('readonly', s => s.get(id))
        .then(rec => {
          if (rec && rec.books) mem[id] = rec.books;
          return mem[id] || null;
        })
        .finally(() => { delete loading[id]; notify(); });
    }
    return loading[id];
  }

  async function download(id, rawSize) {
    if (progress[id] !== undefined) return;
    progress[id] = 0;
    delete errors[id];
    notify();
    try {
      const res = await fetch(`bible/${id}.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let text;
      if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        const chunks = [];
        let got = 0;
        let last = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          got += value.length;
          progress[id] = Math.min(0.98, got / (rawSize || 4e6));
          if (Date.now() - last > 150) { last = Date.now(); notify(); }
        }
        const all = new Uint8Array(got);
        let o = 0;
        for (const c of chunks) { all.set(c, o); o += c.length; }
        text = new TextDecoder().decode(all);
      } else {
        text = await res.text();
      }
      const json = JSON.parse(text);
      mem[id] = json.books;
      // Guarda no aparelho; se o navegador não deixar (ex.: modo restrito), a versão vale só nesta sessão
      try { await tx('readwrite', s => s.put({ id, credit: json.credit, books: json.books, at: Date.now() }, id)); } catch { /* ignora */ }
      (installed || (installed = new Set())).add(id);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } catch (err) {
      errors[id] = 'Não consegui baixar. Confira a internet e tente de novo.';
    } finally {
      delete progress[id];
      notify();
    }
  }

  async function remove(id) {
    try { await tx('readwrite', s => s.delete(id)); } catch { /* ignora */ }
    delete mem[id];
    if (installed) installed.delete(id);
    notify();
  }

  return {
    ready,
    has: id => !!(installed && installed.has(id)),
    isLoaded: id => !!mem[id],
    isLoading: id => !!loading[id],
    progress: id => progress[id],
    error: id => errors[id],
    // Versículos de um capítulo (array de textos, índice = versículo - 1) ou null se não estiver na memória
    chapter: (id, book, ch) => (mem[id] && mem[id][book] && mem[id][book][ch - 1]) || null,
    load,
    download,
    remove,
    onChange: fn => { listeners.push(fn); },
  };
})();
