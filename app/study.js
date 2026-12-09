/* Verbum · Bíblia de estudo: palavras no hebraico/grego com Strong e significado.
   Dados: STEPBible.org (Tyndale House, Cambridge), CC BY 4.0. Significados em português: Verbum. */
window.Study = (() => {
  let lex = null;
  let lexPromise = null;
  const books = {};
  const pending = {};
  const failed = {};
  let onReady = () => {};

  function getJSON(url) {
    return fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  function loadLex() {
    if (lex) return Promise.resolve(lex);
    if (!lexPromise) {
      lexPromise = getJSON('study/lexico.json')
        .then(d => { lex = d; onReady(); return d; })
        .catch(() => { failed.lex = true; lexPromise = null; onReady(); });
    }
    return lexPromise;
  }

  function loadBook(b) {
    if (books[b]) return Promise.resolve(books[b]);
    if (!pending[b]) {
      pending[b] = getJSON(`study/${b}.json`)
        .then(d => { books[b] = d; onReady(); return d; })
        .catch(() => { failed[b] = true; onReady(); })
        .finally(() => { delete pending[b]; });
    }
    return pending[b];
  }

  return {
    // Palavras de um versículo: [{o, tr, key, e}] ou null enquanto carrega
    verse(b, c, v) {
      if (!lex) { loadLex(); return null; }
      if (!books[b]) { loadBook(b); return null; }
      const ws = (books[b][c - 1] || [])[v - 1] || [];
      return ws.map(([o, tr, key]) => ({ o, tr, key, e: lex[key] || {} }));
    },
    failed: b => !!(failed.lex || failed[b]),
    retry: b => { delete failed.lex; delete failed[b]; loadLex(); loadBook(b); },
    onReady: fn => { onReady = fn; },
  };
})();
