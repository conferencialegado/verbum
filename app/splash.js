/* Verbum · animação de abertura (ao abrir o app e ao voltar depois de um tempo em segundo plano). */
(() => {
  const el = document.getElementById('splash');
  if (!el) return;
  let hiddenAt = 0, timer = null;
  function play() {
    clearTimeout(timer);
    el.hidden = false;
    el.classList.remove('play', 'done');
    void el.offsetWidth; // reinicia as animações
    el.classList.add('play');
    timer = setTimeout(finish, 3200);
  }
  function finish() {
    clearTimeout(timer);
    el.classList.add('done');
    timer = setTimeout(() => { el.hidden = true; el.classList.remove('play', 'done'); }, 520);
  }
  el.addEventListener('click', finish); // toque para pular
  play();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    const away = hiddenAt ? Date.now() - hiddenAt : 0;
    const busy = (typeof state !== 'undefined' && state.preach) || document.body.classList.contains('writing');
    // Voltou depois de 1 minuto ou mais: abre com a animação (exceto pregando ou escrevendo)
    if (away >= 60000 && !busy) play();
  });
})();
