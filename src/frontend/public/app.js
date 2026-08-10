(() => {
  const refresh = document.querySelector('#refresh-interval');
  if (refresh) {
    const key = 'panel-vpn:refresh-minutes';
    const saved = localStorage.getItem(key) || '3';
    refresh.value = saved;
    let timer;
    const schedule = () => {
      clearTimeout(timer);
      localStorage.setItem(key, refresh.value);
      timer = setTimeout(() => window.location.reload(), Number(refresh.value) * 60_000);
    };
    refresh.addEventListener('change', schedule);
    schedule();
  }

  const expiresAt = Number(document.body.dataset.sessionExpiresAt || 0);
  const modalElement = document.querySelector('#session-dialog');
  if (expiresAt && modalElement && window.bootstrap) {
    const delay = Math.max(0, expiresAt - Date.now() - 5 * 60_000);
    setTimeout(() => bootstrap.Modal.getOrCreateInstance(modalElement).show(), delay);
  }

  document.querySelectorAll('[data-bs-toggle="modal"][role="button"]').forEach((card) => {
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); card.click(); }
    });
  });
})();
